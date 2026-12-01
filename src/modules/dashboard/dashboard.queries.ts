import type { PipelineStage, QueryFilter } from "mongoose";
import type { Interval } from "../../lib/dates.js";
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
