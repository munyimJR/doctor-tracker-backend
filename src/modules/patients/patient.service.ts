import type { Types } from "mongoose";
import { env } from "../../config/env.js";
import { notFound } from "../../lib/app-error.js";
import { countMatching, toPage } from "../../lib/pagination.js";
import { toSort } from "../../lib/sorting.js";
import { isObjectId } from "../../lib/validation.js";
import { nextCode } from "../counters/counter.model.js";
import { findDoctorOrFail } from "../doctors/doctor.service.js";
import { buildPatientFilter } from "./patient.queries.js";
import type {
  CreatePatientInput,
  ListPatientsQuery,
  UpdatePatientInput,
} from "./patient.schema.js";
import { PatientModel, type Patient } from "./patient.model.js";

type DoctorName = { _id: Types.ObjectId; name: string };
type PatientWithDoctor = Omit<Patient, "doctor"> & { doctor: DoctorName | null };

/** Loads only the doctor's name, with one extra query for the whole page. */
export const WITH_DOCTOR = { path: "doctor", select: "name" } as const;

export const toPatientDto = (patient: PatientWithDoctor) => ({
  id: patient._id.toString(),
  code: patient.code,
  name: patient.name,
  age: patient.age,
  gender: patient.gender,
  phone: patient.phone,
  condition: patient.condition,
  status: patient.status,
  doctor: {
    id: patient.doctor?._id.toString() ?? "",
    name: patient.doctor?.name ?? "Unknown doctor",
  },
  createdAt: patient.createdAt,
});

export async function listPatients(query: ListPatientsQuery) {
  const { page, limit } = query;
  const filter = buildPatientFilter(query, env.APP_TIMEZONE);

  const [patients, total] = await Promise.all([
    PatientModel.find(filter)
      .sort(toSort(query.sort, query.order))
      .skip((page - 1) * limit)
      .limit(limit)
      .populate<{ doctor: DoctorName | null }>(WITH_DOCTOR)
      .lean(),
    countMatching(PatientModel, filter),
  ]);

  return toPage(patients.map(toPatientDto), page, limit, total);
}

export async function listDoctorPatients(doctorId: string, query: ListPatientsQuery) {
  await findDoctorOrFail(doctorId);
  // The doctor in the address wins over any `doctorId` in the query string.
  return listPatients({ ...query, doctorId });
}

export async function createPatient(doctorId: string, input: CreatePatientInput) {
  const doctor = await findDoctorOrFail(doctorId);
  const patient = await PatientModel.create({
    ...input,
    doctor: doctor._id,
    code: await nextCode("patient"),
  });

  return toPatientDto({ ...patient.toObject(), doctor });
}

export async function updatePatient(id: string, changes: UpdatePatientInput) {
  const patient = isObjectId(id) ? await PatientModel.findById(id) : null;
  if (!patient) throw notFound("Patient");

  const { doctorId, ...fields } = changes;
  // Also rejects a reassignment to a doctor who does not exist.
  const doctor = await findDoctorOrFail(doctorId ?? patient.doctor.toString());
  patient.set({ ...fields, doctor: doctor._id });
  // `save` also refreshes the searchable words when the name changes.
  await patient.save();

  return toPatientDto({ ...patient.toObject(), doctor });
}

export async function deletePatient(id: string) {
  const deleted = isObjectId(id) ? await PatientModel.findByIdAndDelete(id) : null;
  if (!deleted) throw notFound("Patient");
}
