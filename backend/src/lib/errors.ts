export abstract class DomainError extends Error {
  abstract readonly status: number;
  abstract readonly title: string;
}

export class NotFoundError extends DomainError {
  override readonly name = "NotFoundError";
  readonly status = 404;
  readonly title = "Not Found";
}

export class UnauthorizedError extends DomainError {
  override readonly name = "UnauthorizedError";
  readonly status = 401;
  readonly title = "Unauthorized";
}

export class ForbiddenError extends DomainError {
  override readonly name = "ForbiddenError";
  readonly status = 403;
  readonly title = "Forbidden";
}

export class ConflictError extends DomainError {
  override readonly name = "ConflictError";
  readonly status = 409;
  readonly title = "Conflict";
}
