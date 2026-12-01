import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { AppError } from "../lib/app-error.js";

const WINDOW_MINUTES = 15;
export const MAX_FAILED_LOGINS = 10;

/**
 * Slows down password guessing. Only failed attempts count, and they are counted per
 * visitor address and email, so one person's mistakes do not lock out others.
 * The counters live in memory; several servers would need a shared store.
 */
export const createLoginLimiter = () =>
  rateLimit({
    windowMs: WINDOW_MINUTES * 60_000,
    limit: MAX_FAILED_LOGINS,
    skipSuccessfulRequests: true,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (req) => {
      const email = String(req.body?.email ?? "")
        .trim()
        .toLowerCase();
      return `${ipKeyGenerator(req.ip ?? "")}|${email}`;
    },
    handler: () => {
      throw new AppError(
        429,
        "TOO_MANY_ATTEMPTS",
        `Too many sign-in attempts. Try again in ${WINDOW_MINUTES} minutes.`,
      );
    },
  });
