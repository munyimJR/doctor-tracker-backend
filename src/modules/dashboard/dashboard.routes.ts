import { Router } from "express";
import { dashboardSchema } from "./dashboard.schema.js";
import { getDashboardStats } from "./dashboard.service.js";

export const dashboardRouter = Router();

dashboardRouter.get("/stats", async (req, res) => {
  res.json({ data: await getDashboardStats(dashboardSchema.parse(req.query)) });
});
