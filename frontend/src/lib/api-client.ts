import { problemSchema, type Problem } from "./contracts";
import type { z } from "zod";

const NETWORK_FAILURE = "We couldn't reach your application. Check that it is running.";
const UNEXPECTED_RESPONSE = "Your application returned an unexpected response.";

export class ApiError extends Error {
  override readonly name = "ApiError";
  readonly status: number;
  readonly problem: Problem | undefined;

  constructor(status: number, message: string, problem?: Problem) {
    super(message);
    this.status = status;
    this.problem = problem;
  }
}

async function readProblem(response: Response): Promise<Problem | undefined> {
  try {
    const result = problemSchema.safeParse(await response.json());
    return result.success ? result.data : undefined;
  } catch {
    return undefined;
  }
}

async function send(path: string, init?: RequestInit): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, init);
  } catch {
    throw new ApiError(0, NETWORK_FAILURE);
  }
  if (response.ok) return response;
  const problem = await readProblem(response);
  throw new ApiError(
    response.status,
    problem?.detail ?? problem?.title ?? NETWORK_FAILURE,
    problem,
  );
}

export async function apiRequest<Schema extends z.ZodType>(
  path: string,
  schema: Schema,
  init?: RequestInit,
): Promise<z.output<Schema>> {
  const response = await send(path, init);
  const result = schema.safeParse(await response.json().catch(() => undefined));
  if (!result.success) throw new ApiError(response.status, UNEXPECTED_RESPONSE);
  return result.data;
}

export async function apiDelete(path: string): Promise<void> {
  await send(path, { method: "DELETE" });
}

export function jsonBody(method: "POST" | "PUT" | "PATCH", body: unknown): RequestInit {
  return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : NETWORK_FAILURE;
}
