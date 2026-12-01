/**
 * Database queries about doctors, kept apart from the request handling so that the
 * query-plan script can explain exactly what the API runs.
 */
import type { PipelineStage, QueryFilter, Types } from "mongoose";
import { createdBetween } from "../../lib/dates.js";
import { searchConditions } from "../../lib/search.js";
import { PatientModel } from "../patients/patient.model.js";
import type { ListDoctorsQuery } from "./doctor.schema.js";
import { DoctorModel, type Doctor } from "./doctor.model.js";

export function buildDoctorFilter(
  { search, specialization, hospital, from, to }: ListDoctorsQuery,
  timeZone: string,
): QueryFilter<Doctor> {
  const createdAt = createdBetween(from, to, timeZone);
  const words = searchConditions(search);

  return {
    ...(specialization && { specialization }),
    ...(hospital && { hospital }),
    ...(createdAt && { createdAt }),
    ...(words.length > 0 && { $and: words }),
  };
}

/** Patient totals for the given doctors only, in one query instead of one per row. */
export const patientCountPipeline = (doctorIds: Types.ObjectId[]): PipelineStage[] => [
  { $match: { doctor: { $in: doctorIds } } },
  { $group: { _id: "$doctor", count: { $sum: 1 } } },
];

export async function countPatientsByDoctor(doctorIds: Types.ObjectId[]) {
  const groups = await PatientModel.aggregate<{ _id: Types.ObjectId; count: number }>(
    patientCountPipeline(doctorIds),
  );
  return new Map(groups.map((group) => [group._id.toString(), group.count]));
}

/**
 * The largest caseloads. Sorting on `doctor` first lets the database group from the
 * index without reading patient records, and only the top rows are joined.
 */
export const topDoctorsPipeline = (size: number): PipelineStage[] => [
  { $sort: { doctor: 1 } },
  { $group: { _id: "$doctor", patientCount: { $sum: 1 } } },
  { $sort: { patientCount: -1, _id: 1 } },
  { $limit: size },
  {
    $lookup: {
      from: DoctorModel.collection.name,
      localField: "_id",
      foreignField: "_id",
      pipeline: [{ $project: { name: 1, specialization: 1 } }],
      as: "doctor",
    },
  },
  { $unwind: "$doctor" },
  {
    $project: {
      _id: 0,
      id: { $toString: "$_id" },
      name: "$doctor.name",
      specialization: "$doctor.specialization",
      patientCount: 1,
    },
  },
];
