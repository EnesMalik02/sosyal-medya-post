import type { ErrorRequestHandler, RequestHandler, Response } from "express";
import { PROBLEM_CONTENT_TYPE, type Problem } from "@app/contracts";
import { DatabaseUnavailableError } from "../db/database.ts";
import { DomainError, NotFoundError } from "../lib/errors.ts";
import type { Logger } from "../lib/logger.ts";

type ProblemBody = Omit<Problem, "type" | "instance">;

export class HttpProblem extends Error {
  override readonly name = "HttpProblem";
  readonly status: number;
  readonly title: string;
  readonly errors: Problem["errors"];

  constructor(status: number, title: string, detail: string, errors?: Problem["errors"]) {
    super(detail);
    this.status = status;
    this.title = title;
    this.errors = errors;
  }
}

export function badRequest(detail: string, errors?: Problem["errors"]): HttpProblem {
  return new HttpProblem(400, "Bad Request", detail, errors);
}

export function tooManyRequests(detail: string): HttpProblem {
  return new HttpProblem(429, "Too Many Requests", detail);
}

const CLIENT_ERROR_TITLES: Record<number, string> = {
  413: "Content Too Large",
  415: "Unsupported Media Type",
};

function requestBodyProblem(error: unknown): ProblemBody | undefined {
  const { status, expose, type } = (error ?? {}) as {
    status?: unknown;
    expose?: unknown;
    type?: unknown;
  };
  if (typeof status !== "number" || status < 400 || status >= 500 || expose !== true)
    return undefined;
  if (typeof type !== "string") return undefined;
  const title = CLIENT_ERROR_TITLES[status] ?? "Bad Request";
  const detail = status === 413 ? "Request body is too large." : "Invalid request body.";
  return { status, title, detail };
}

function toProblem(error: unknown): ProblemBody {
  if (error instanceof HttpProblem) {
    return {
      status: error.status,
      title: error.title,
      detail: error.message,
      errors: error.errors,
    };
  }
  if (error instanceof DomainError) {
    return { status: error.status, title: error.title, detail: error.message };
  }
  const bodyProblem = requestBodyProblem(error);
  if (bodyProblem) return bodyProblem;
  if (error instanceof DatabaseUnavailableError) {
    return { status: 503, title: "Service Unavailable", detail: error.message };
  }
  return { status: 500, title: "Internal Server Error", detail: "The request could not complete." };
}

function sendProblem(response: Response, problem: Problem): void {
  response.status(problem.status).type(PROBLEM_CONTENT_TYPE).json(problem);
}

export const routeNotFound: RequestHandler = (request) => {
  throw new NotFoundError(`No route matches ${request.method} ${request.path}.`);
};

export function problemHandler(logger: Logger): ErrorRequestHandler {
  return (error: unknown, request, response, _next) => {
    const problem = toProblem(error);
    if (problem.status >= 500) {
      logger.error(problem.title, {
        requestId: response.locals.requestId,
        error: error instanceof Error ? error.name : typeof error,
      });
    }
    sendProblem(response, { type: "about:blank", instance: request.originalUrl, ...problem });
  };
}
