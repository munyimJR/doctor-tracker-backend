import type { CookieOptions } from "express";
import jwt from "jsonwebtoken";
import { env, isProduction } from "../../config/env.js";
import { isObjectId } from "../../lib/validation.js";

export const SESSION_COOKIE = "dt_session";

export type Session = {
  userId: string;
  role: "admin";
};

export const cookieOptions: CookieOptions = {
  httpOnly: true, // not readable by scripts on the page
  secure: isProduction, // sent over HTTPS only
  sameSite: "lax",
  path: "/",
};

export const sessionMaxAge = env.SESSION_HOURS * 60 * 60 * 1000;

export function signSession({ userId, role }: Session) {
  return jwt.sign({ role }, env.JWT_SECRET, {
    subject: userId,
    algorithm: "HS256",
    expiresIn: env.SESSION_HOURS * 60 * 60,
  });
}

/** Returns null for a missing, altered or expired token. */
export function verifySession(token: unknown): Session | null {
  if (typeof token !== "string") return null;

  try {
    // Naming the algorithm stops a token from choosing a weaker one.
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] });
    if (typeof payload === "string" || !isObjectId(payload.sub)) return null;
    if (payload.role !== "admin") return null;
    return { userId: payload.sub, role: payload.role };
  } catch {
    return null;
  }
}
