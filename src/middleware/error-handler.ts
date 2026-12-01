import type { ErrorRequestHandler, RequestHandler } from "express";
import { z } from "zod";
import { AppError, notFound } from "../lib/app-error.js";

export const notFoundHandler: RequestHandler = () => {
  throw notFound("Endpoint");
};

/** Turns any thrown value into one of the API's known errors. */
function toAppError(error: unknown): AppError | null {
  if (error instanceof AppError) return error;

  if (error instanceof z.ZodError) {
    const details = error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    }));
    // A single problem explains itself; several are listed in the details.
    const message =
      details.length === 1 ? details[0]!.message : "Check the submitted values.";
    return new AppError(400, "VALIDATION_ERROR", message, details);
  }

  // Errors raised by the JSON body parser.
  const type = (error as { type?: string } | null)?.type;
  if (type === "entity.parse.failed") {
    return new AppError(400, "INVALID_JSON", "The request body is not valid JSON.");
  }
  if (type === "entity.too.large") {
    return new AppError(413, "PAYLOAD_TOO_LARGE", "The request is too large.");
  }

  return null;
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);

  const appError = toAppError(error);
  // Unexpected errors are logged in full, but their details stay on the server.
  if (!appError) console.error(error);

  const { status, code, message, details } =
    appError ?? new AppError(500, "SERVER_ERROR", "Unexpected server error.");
  res.status(status).json({ error: { code, message, details } });
};
