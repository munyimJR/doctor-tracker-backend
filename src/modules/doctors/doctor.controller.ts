import type { Request, Response } from "express";
import { createPatientSchema, listPatientsSchema } from "../patients/patient.schema.js";
import * as patientService from "../patients/patient.service.js";
import { createDoctorSchema, listDoctorsSchema } from "./doctor.schema.js";
import * as doctorService from "./doctor.service.js";

type IdParams = { id: string };

export async function list(req: Request, res: Response) {
  res.json(await doctorService.listDoctors(listDoctorsSchema.parse(req.query)));
}

export async function create(req: Request, res: Response) {
  const input = createDoctorSchema.parse(req.body ?? {});
  res.status(201).json({ data: await doctorService.createDoctor(input) });
}

export async function options(_req: Request, res: Response) {
  res.json({ data: await doctorService.listDoctorOptions() });
}

export async function get(req: Request<IdParams>, res: Response) {
  res.json({ data: await doctorService.getDoctor(req.params.id) });
}

export async function listPatients(req: Request<IdParams>, res: Response) {
  const query = listPatientsSchema.parse(req.query);
  res.json(await patientService.listDoctorPatients(req.params.id, query));
}

export async function createPatient(req: Request<IdParams>, res: Response) {
  const input = createPatientSchema.parse(req.body ?? {});
  res
    .status(201)
    .json({ data: await patientService.createPatient(req.params.id, input) });
}
