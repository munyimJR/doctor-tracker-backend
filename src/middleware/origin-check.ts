import type { RequestHandler } from "express";
import { env } from "../config/env.js";
import { AppError } from "../lib/app-error.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Protection against cross-site request forgery, in addition to the SameSite cookie.
 * Browsers always send `Origin` with a cross-site change, so an unknown origin is
 * refused. Tools such as curl send none and still need a valid session.
 */
export const originCheck: RequestHandler = (req, _res, next) => {
  const { origin } = req.headers;
  if (!SAFE_METHODS.has(req.method) && origin && !env.APP_ORIGINS.includes(origin)) {
    throw new AppError(
      403,
      "FORBIDDEN_ORIGIN",
      "Requests from this site are not allowed.",
    );
  }
  next();
};
