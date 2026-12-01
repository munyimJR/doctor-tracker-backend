/**
 * Shows how MongoDB runs the API's main queries: which index it uses and how many
 * index keys and records it reads. Run after `npm run seed`: `npm run db:explain`.
 */
import type { PipelineStage } from "mongoose";
import { env } from "../config/env.js";
import { connectDatabase, disconnectDatabase } from "../db/connect.js";
import { addDays, createdBetween, today } from "../lib/dates.js";
import { NEWEST_FIRST } from "../lib/pagination.js";
import {
  ageGroupsPipeline,
  patientsBySpecializationPipeline,
  patientsPerPeriodPipeline,
} from "../modules/dashboard/dashboard.queries.js";
import { DoctorModel } from "../modules/doctors/doctor.model.js";
import {
  buildDoctorFilter,
  patientCountPipeline,
  topDoctorsPipeline,
} from "../modules/doctors/doctor.queries.js";
import { listDoctorsSchema } from "../modules/doctors/doctor.schema.js";
import { PatientModel } from "../modules/patients/patient.model.js";
import { buildPatientFilter } from "../modules/patients/patient.queries.js";
import { listPatientsSchema } from "../modules/patients/patient.schema.js";

type Plan = Record<string, unknown>;

/** Walks the explain output, whose shape differs between queries and pipelines. */
function visit(value: unknown, onObject: (object: Plan) => void) {
  if (!value || typeof value !== "object") return;
  if (!Array.isArray(value)) onObject(value as Plan);
  Object.values(value).forEach((child) => visit(child, onObject));
}

function summarize(explanation: unknown) {
  const indexes = new Set<string>();
  let scansCollection = false;
  let stats: Plan | undefined;

  visit(explanation, (object) => {
    // Only the chosen plan counts; alternatives MongoDB rejected are skipped.
    if (object.winningPlan) {
      visit(object.winningPlan, (stage) => {
        if (typeof stage.indexName === "string") indexes.add(stage.indexName);
        if (stage.stage === "COLLSCAN") scansCollection = true;
      });
    }
    if (!stats && typeof object.totalDocsExamined === "number") stats = object;
  });

  return {
    index: scansCollection ? "COLLECTION SCAN" : [...indexes].join(", ") || "none",
    keys: stats?.totalKeysExamined,
    docs: stats?.totalDocsExamined,
    returned: stats?.nReturned,
  };
}

async function explain() {
  await connectDatabase();
  const timeZone = env.APP_TIMEZONE;
  const to = today(timeZone);
  const from = addDays(to, -29);
  const doctors = await DoctorModel.find().sort(NEWEST_FIRST).limit(10).lean();
  const doctorId = doctors[0]?._id.toString();
  if (!doctorId) throw new Error("No data to explain. Run `npm run seed` first.");

  const doctorList = (query: object) =>
    DoctorModel.find(buildDoctorFilter(listDoctorsSchema.parse(query), timeZone))
      .sort(NEWEST_FIRST)
      .limit(10)
      .explain("executionStats");
  const patientList = (query: object) =>
    PatientModel.find(buildPatientFilter(listPatientsSchema.parse(query), timeZone))
      .sort(NEWEST_FIRST)
      .limit(10)
      .explain("executionStats");
  const pipeline = (stages: PipelineStage[]) =>
    PatientModel.aggregate(stages).explain("executionStats");

  const range = { createdAt: createdBetween(from, to, timeZone)! };
  const queries: [string, () => Promise<unknown>][] = [
    ["Doctors: first page", () => doctorList({})],
    ["Doctors: by specialization", () => doctorList({ specialization: "Cardiology" })],
    ["Doctors: search", () => doctorList({ search: "rahman" })],
    ["Patients: first page", () => patientList({})],
    ["Patients: by status", () => patientList({ status: "stable" })],
    [
      "Patients: by condition and date",
      () => patientList({ condition: "Fever", from, to }),
    ],
    ["Patients: of one doctor", () => patientList({ doctorId })],
    ["Patients: search", () => patientList({ search: "farh" })],
    [
      "Patient counts for a page",
      () => pipeline(patientCountPipeline(doctors.map((d) => d._id))),
    ],
    [
      "Dashboard: patients per day",
      () => pipeline(patientsPerPeriodPipeline(range, "day", timeZone)),
    ],
    ["Dashboard: top doctors", () => pipeline(topDoctorsPipeline(5))],
    ["Dashboard: patients by age", () => pipeline(ageGroupsPipeline(range))],
    [
      "Dashboard: patients by specialization",
      () => pipeline(patientsBySpecializationPipeline(range)),
    ],
  ];

  const results = [];
  for (const [query, run] of queries) {
    results.push({ query, ...summarize(await run()) });
  }
  console.log(
    `${await DoctorModel.countDocuments()} doctors, ${await PatientModel.countDocuments()} patients`,
  );
  console.table(results);
}

explain()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => disconnectDatabase());
