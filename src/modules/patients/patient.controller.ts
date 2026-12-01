import type { Request, Response } from "express";
import { listPatientsSchema, updatePatientSchema } from "./patient.schema.js";
import * as patientService from "./patient.service.js";

type IdParams = { id: string };

export async function list(req: Request, res: Response) {
  res.json(await patientService.listPatients(listPatientsSchema.parse(req.query)));
}

export async function update(req: Request<IdParams>, res: Response) {
  const changes = updatePatientSchema.parse(req.body ?? {});
  res.json({ data: await patientService.updatePatient(req.params.id, changes) });
}

export async function remove(req: Request<IdParams>, res: Response) {
  await patientService.deletePatient(req.params.id);
  res.status(204).end();
}
