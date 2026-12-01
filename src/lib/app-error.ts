export type FieldError = {
  field: string;
  message: string;
};

/** An expected failure. Its message is safe to show to the user. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: FieldError[],
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const notFound = (resource: string) =>
  new AppError(404, "NOT_FOUND", `${resource} was not found.`);

export const unauthenticated = () =>
  new AppError(401, "UNAUTHENTICATED", "Please sign in to continue.");
