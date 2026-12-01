import { Router } from "express";
import mongoose from "mongoose";
import { requireAdmin } from "./middleware/authenticate.js";
import { createAuthRouter } from "./modules/auth/auth.routes.js";
import { dashboardRouter } from "./modules/dashboard/dashboard.routes.js";
import { doctorRouter } from "./modules/doctors/doctor.routes.js";
import { optionsRouter } from "./modules/options/options.routes.js";
import { patientRouter } from "./modules/patients/patient.routes.js";

export function createApiRouter() {
  const router = Router();

  // Public, for the hosting platform's health check.
  router.get("/health", (_req, res) => {
    const isUp = mongoose.connection.readyState === mongoose.ConnectionStates.connected;
    res.status(isUp ? 200 : 503).json({ data: { status: isUp ? "ok" : "unavailable" } });
  });

  router.use("/auth", createAuthRouter());
  // Everything below holds practice data, so it requires a signed-in administrator.
  router.use("/doctors", requireAdmin, doctorRouter);
  router.use("/patients", requireAdmin, patientRouter);
  router.use("/dashboard", requireAdmin, dashboardRouter);
  router.use("/meta", requireAdmin, optionsRouter);

  return router;
}
