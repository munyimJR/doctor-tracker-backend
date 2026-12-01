import cookieParser from "cookie-parser";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import { env, isProduction } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { originCheck } from "./middleware/origin-check.js";
import { createApiRouter } from "./routes.js";

/** Builds the app without opening a port, so tests can use it directly. */
export function createApp() {
  const app = express();
  app.set("trust proxy", env.TRUST_PROXY);

  app.use(helmet());
  if (env.NODE_ENV !== "test") app.use(morgan(isProduction ? "combined" : "dev"));
  // Medical records must not be kept in browser or proxy caches.
  app.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  app.use(express.json({ limit: "10kb" }));
  app.use(cookieParser());
  app.use(originCheck);

  app.use("/api/v1", createApiRouter());

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
