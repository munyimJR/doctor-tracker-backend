import { env } from "../../config/env.js";
import { AppError, notFound } from "../../lib/app-error.js";
import { countMatching, toPage } from "../../lib/pagination.js";
import { toSort } from "../../lib/sorting.js";
import { isObjectId } from "../../lib/validation.js";
import { nextCode } from "../counters/counter.model.js";
import { buildDoctorFilter, countPatientsByDoctor } from "./doctor.queries.js";
import type { CreateDoctorInput, ListDoctorsQuery } from "./doctor.schema.js";
import { DoctorModel, type Doctor } from "./doctor.model.js";

const toDoctorDto = (doctor: Doctor, patientCount: number) => ({
  id: doctor._id.toString(),
  code: doctor.code,
  name: doctor.name,
  specialization: doctor.specialization,
  hospital: doctor.hospital,
  phone: doctor.phone,
  email: doctor.email,
  patientCount,
  createdAt: doctor.createdAt,
});

export async function listDoctors(query: ListDoctorsQuery) {
  const { page, limit } = query;
  const filter = buildDoctorFilter(query, env.APP_TIMEZONE);

  // The page and the total do not depend on each other, so they run together.
  const [doctors, total] = await Promise.all([
    DoctorModel.find(filter)
      .sort(toSort(query.sort, query.order))
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    countMatching(DoctorModel, filter),
  ]);
  const counts = await countPatientsByDoctor(doctors.map((doctor) => doctor._id));

  return toPage(
    doctors.map((doctor) => toDoctorDto(doctor, counts.get(doctor._id.toString()) ?? 0)),
    page,
    limit,
    total,
  );
}

/** Throws "not found" for an unknown id, including a badly formed one. */
export async function findDoctorOrFail(id: string) {
  const doctor = isObjectId(id) ? await DoctorModel.findById(id).lean() : null;
  if (!doctor) throw notFound("Doctor");
  return doctor;
}

export async function getDoctor(id: string) {
  const doctor = await findDoctorOrFail(id);
  const counts = await countPatientsByDoctor([doctor._id]);
  return toDoctorDto(doctor, counts.get(id) ?? 0);
}

export async function createDoctor(input: CreateDoctorInput) {
  const duplicate = () => {
    const message = "A doctor with this email already exists.";
    return new AppError(409, "DUPLICATE_EMAIL", message, [{ field: "email", message }]);
  };
  // Checked first so that a rejected form does not use up a record code.
  if (await DoctorModel.exists({ email: input.email })) throw duplicate();

  try {
    const doctor = await DoctorModel.create({ ...input, code: await nextCode("doctor") });
    return toDoctorDto(doctor.toObject(), 0);
  } catch (error) {
    // The unique index settles two requests that pass the check at the same moment.
    const { code, keyPattern } = error as { code?: number; keyPattern?: object };
    if (code === 11000 && keyPattern && "email" in keyPattern) throw duplicate();
    throw error;
  }
}

/** Every doctor's name and field, for dropdowns, in the order of the name index. */
export async function listDoctorOptions() {
  const doctors = await DoctorModel.find({}, { name: 1, specialization: 1 })
    .sort({ name: 1 })
    .lean();

  return doctors.map(({ _id, name, specialization }) => ({
    id: _id.toString(),
    name,
    specialization,
  }));
}
