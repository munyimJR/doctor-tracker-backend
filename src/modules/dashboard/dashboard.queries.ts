import type { PipelineStage, QueryFilter } from "mongoose";
import type { Interval } from "../../lib/dates.js";
import { DoctorModel } from "../doctors/doctor.model.js";
import type { Patient } from "../patients/patient.model.js";

type MatchRange = QueryFilter<Patient>;

/** New patients per day, week or month, using calendar days in the time zone. */
export const patientsPerPeriodPipeline = (
  match: MatchRange,
  unit: Interval,
  timeZone: string,
): PipelineStage[] => [
  { $match: match },
  {
    $group: {
      _id: {
        $dateTrunc: {
          date: "$createdAt",
          unit,
          timezone: timeZone,
          startOfWeek: "monday",
        },
      },
      count: { $sum: 1 },
    },
  },
  {
    $project: {
      _id: 0,
      period: {
        $dateToString: { date: "$_id", format: "%Y-%m-%d", timezone: timeZone },
      },
      count: 1,
    },
  },
];

/** Age bands for the dashboard. Each starts at `from` and ends before the next. */
export const AGE_BANDS = [
  { name: "Children", range: "0–12", from: 0 },
  { name: "Teens", range: "13–19", from: 13 },
  { name: "Adults", range: "20–64", from: 20 },
  { name: "Seniors", range: "65+", from: 65 },
] as const;

/** The oldest possible age is 130, so 131 closes the last band. */
const AGE_LIMIT = 131;

/** Patients per age band. Needs only `createdAt` and `age`, both in an index. */
export const ageGroupsPipeline = (match: MatchRange): PipelineStage[] => [
  { $match: match },
  {
    $bucket: {
      groupBy: "$age",
      boundaries: [...AGE_BANDS.map((band) => band.from), AGE_LIMIT],
      default: "other",
      output: { count: { $sum: 1 } },
    },
  },
];

/**
 * Patients per specialization. Patients are counted per doctor first, so only one
 * row per doctor is joined, instead of one lookup for every patient.
 */
export const patientsBySpecializationPipeline = (match: MatchRange): PipelineStage[] => [
  { $match: match },
  { $group: { _id: "$doctor", count: { $sum: 1 } } },
  {
    $lookup: {
      from: DoctorModel.collection.name,
      localField: "_id",
      foreignField: "_id",
      pipeline: [{ $project: { specialization: 1 } }],
      as: "doctor",
    },
  },
  { $unwind: "$doctor" },
  { $group: { _id: "$doctor.specialization", count: { $sum: "$count" } } },
  { $sort: { count: -1, _id: 1 } },
  { $project: { _id: 0, name: "$_id", count: 1 } },
];

/** Record counts grouped by one field, largest first. */
export const countByPipeline = (
  field: "condition" | "status" | "specialization",
  match: QueryFilter<unknown> = {},
): PipelineStage[] => [
  { $match: match },
  { $group: { _id: `$${field}`, count: { $sum: 1 } } },
  { $sort: { count: -1, _id: 1 } },
  { $project: { _id: 0, name: "$_id", count: 1 } },
];
