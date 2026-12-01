import { Router } from "express";
import { requireAdmin } from "../../middleware/authenticate.js";
import { createLoginLimiter } from "../../middleware/login-limiter.js";
import * as controller from "./auth.controller.js";

export function createAuthRouter() {
  const router = Router();

  router.post("/login", createLoginLimiter(), controller.login);
  // Signing out works even when the session has already expired.
  router.post("/logout", controller.logout);
  router.get("/me", requireAdmin, controller.me);

  return router;
}
