import { Router } from "express";
import mongoose from "mongoose";
import { createAuthRouter } from "./modules/auth/auth.routes.js";

export function createApiRouter() {
  const router = Router();

  // Public, for the hosting platform's health check.
  router.get("/health", (_req, res) => {
    const isUp = mongoose.connection.readyState === mongoose.ConnectionStates.connected;
    res.status(isUp ? 200 : 503).json({ data: { status: isUp ? "ok" : "unavailable" } });
  });

  router.use("/auth", createAuthRouter());

  return router;
}
