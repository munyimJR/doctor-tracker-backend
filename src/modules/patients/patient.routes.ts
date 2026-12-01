import { Router } from "express";
import * as controller from "./patient.controller.js";

export const patientRouter = Router();

patientRouter.get("/", controller.list);
patientRouter.route("/:id").patch(controller.update).delete(controller.remove);
