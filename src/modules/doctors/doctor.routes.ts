import { Router } from "express";
import * as controller from "./doctor.controller.js";

export const doctorRouter = Router();

doctorRouter.route("/").get(controller.list).post(controller.create);
// Declared before "/:id", which would otherwise treat "options" as an id.
doctorRouter.get("/options", controller.options);
doctorRouter.get("/:id", controller.get);
doctorRouter
  .route("/:id/patients")
  .get(controller.listPatients)
  .post(controller.createPatient);
