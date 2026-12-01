import { PATIENT_STATUSES } from "../../config/medical.js";
import { env } from "../../config/env.js";
import { createdBetween, listPeriods } from "../../lib/dates.js";
import { NEWEST_FIRST } from "../../lib/pagination.js";
import { DoctorModel } from "../doctors/doctor.model.js";
import { topDoctorsPipeline } from "../doctors/doctor.queries.js";
import { PatientModel } from "../patients/patient.model.js";
import { toPatientDto, WITH_DOCTOR } from "../patients/patient.service.js";
import {
  AGE_BANDS,
  ageGroupsPipeline,
  countByPipeline,
  patientsBySpecializationPipeline,
  patientsPerPeriodPipeline,
} from "./dashboard.queries.js";
import type { DashboardQuery } from "./dashboard.schema.js";

const TOP_DOCTORS = 5;
const RECENT_PATIENTS = 5;

type NamedCount = { name: string; count: number };
type TopDoctor = {
  id: string;
  name: string;
  specialization: string;
  patientCount: number;
};

export async function getDashboardStats({ from, to, interval }: DashboardQuery) {
  const range = { createdAt: createdBetween(from, to, env.APP_TIMEZONE)! };

  /*
   * Every figure is calculated inside the database, and the queries are independent,
   * so they run in parallel. Separate queries are used instead of one `$facet`,
   * because stages inside a facet cannot use indexes.
   */
  const [
    doctors,
    patients,
    newDoctors,
    periods,
    statuses,
    conditions,
    topDoctors,
    ageGroups,
    patientsBySpecialization,
    recentPatients,
  ] = await Promise.all([
    DoctorModel.estimatedDocumentCount(),
    PatientModel.estimatedDocumentCount(),
    DoctorModel.countDocuments(range),
    PatientModel.aggregate<{ period: string; count: number }>(
      patientsPerPeriodPipeline(range, interval, env.APP_TIMEZONE),
    ),
    PatientModel.aggregate<NamedCount>(countByPipeline("status", range)),
    PatientModel.aggregate<NamedCount>(countByPipeline("condition", range)),
    PatientModel.aggregate<TopDoctor>(topDoctorsPipeline(TOP_DOCTORS)),
    PatientModel.aggregate<{ _id: number | "other"; count: number }>(
      ageGroupsPipeline(range),
    ),
    PatientModel.aggregate<NamedCount>(patientsBySpecializationPipeline(range)),
    PatientModel.find()
      .sort(NEWEST_FIRST)
      .limit(RECENT_PATIENTS)
      .populate<Parameters<typeof toPatientDto>[0]>(WITH_DOCTOR)
      .lean(),
  ]);

  const countByPeriod = new Map(periods.map((item) => [item.period, item.count]));
  const countByStatus = new Map(statuses.map((item) => [item.name, item.count]));
  const countByAgeBand = new Map(ageGroups.map((item) => [item._id, item.count]));

  return {
    totals: {
      doctors,
      patients,
      averagePatientsPerDoctor: doctors ? Math.round((patients / doctors) * 10) / 10 : 0,
      newDoctors,
      newPatients: periods.reduce((sum, item) => sum + item.count, 0),
    },
    // The database returns only periods with patients; the chart needs all of them.
    patientsOverTime: listPeriods(from, to, interval).map((period) => ({
      period,
      count: countByPeriod.get(period) ?? 0,
    })),
    statuses: PATIENT_STATUSES.map((status) => ({
      status,
      count: countByStatus.get(status) ?? 0,
    })),
    conditions,
    topDoctors,
    // Every band is listed, in age order, even when it has no patients.
    ageGroups: AGE_BANDS.map(({ name, range, from }) => ({
      name,
      range,
      count: countByAgeBand.get(from) ?? 0,
    })),
    patientsBySpecialization,
    recentPatients: recentPatients.map(toPatientDto),
  };
}
