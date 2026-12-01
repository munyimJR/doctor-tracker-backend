import type { RequestHandler } from "express";
import { AppError, unauthenticated } from "../lib/app-error.js";
import { SESSION_COOKIE, verifySession, type Session } from "../modules/auth/session.js";

/** Authentication: who is making the request? */
export const requireAuth: RequestHandler = (req, _res, next) => {
  const session = verifySession(req.cookies?.[SESSION_COOKIE]);
  if (!session) throw unauthenticated();

  req.session = session;
  next();
};

/** Authorization: may this user do it? */
export const requireRole =
  (...roles: Session["role"][]): RequestHandler =>
  (req, _res, next) => {
    if (!req.session || !roles.includes(req.session.role)) {
      throw new AppError(403, "FORBIDDEN", "You do not have access to this action.");
    }
    next();
  };

export const requireAdmin = [requireAuth, requireRole("admin")];
