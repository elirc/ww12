/**
 * What this file does: Defines the typed application errors that service and middleware layers throw.
 * What calls it: Route middleware, request parsers, and every service that wants stable HTTP-level failures.
 * What it calls: Nothing external; it is intentionally tiny so error semantics stay obvious.
 * Junior pitfall: Throwing plain Error objects everywhere makes permission and validation failures impossible to map consistently at the API boundary.
 */
export class AppError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function unauthorized(message = "You must be signed in to do that.") {
  return new AppError(401, "UNAUTHORIZED", message);
}

export function forbidden(message = "You do not have permission to do that.") {
  return new AppError(403, "FORBIDDEN", message);
}

export function notFound(message = "The requested record was not found.") {
  return new AppError(404, "NOT_FOUND", message);
}

export function badRequest(message = "The request body was invalid.", details?: unknown) {
  return new AppError(400, "BAD_REQUEST", message, details);
}
