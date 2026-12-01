import { Types } from "mongoose";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DoctorModel } from "../src/modules/doctors/doctor.model.js";
import { PatientModel } from "../src/modules/patients/patient.model.js";
import {
  closeDatabase,
  doctorInput,
  patientInput,
  resetDatabase,
  signedInAgent,
} from "./helpers.js";

let agent: Awaited<ReturnType<typeof signedInAgent>>;
const busy = new Types.ObjectId();
const quiet = new Types.ObjectId();

beforeAll(async () => {
  await resetDatabase();
  agent = await signedInAgent();

  const createdAt = new Date("2026-01-01T06:00:00Z");
  await DoctorModel.insertMany(
    [
      { ...doctorInput(), _id: busy, code: "DR-0001", createdAt },
      {
        ...doctorInput({ email: "b@example.com", specialization: "Neurology" }),
        _id: quiet,
        code: "DR-0002",
        createdAt,
      },
    ],
    { timestamps: false },
  );

  // 20:00 UTC on 9 March is already 10 March in Dhaka (UTC+6).
  const visits = [
    ["2026-03-09T20:00:00Z", busy, "stable", "Fever", 8],
    ["2026-03-10T05:00:00Z", busy, "stable", "Fever", 16],
    ["2026-03-12T05:00:00Z", quiet, "follow_up", "Asthma", 40],
    ["2026-04-02T05:00:00Z", busy, "under_treatment", "Fever", 70],
  ] as const;
  await PatientModel.insertMany(
    visits.map(([date, doctor, status, condition, age], index) => ({
      ...patientInput({ status, condition, age }),
      doctor,
      code: `PT-000${index + 1}`,
      createdAt: new Date(date),
    })),
    { timestamps: false },
  );
});
afterAll(closeDatabase);

const stats = async (query: string) =>
  (await agent.get(`/api/v1/dashboard/stats?${query}`).expect(200)).body.data;

describe("dashboard", () => {
  it("counts totals and the records inside the range", async () => {
    const data = await stats("from=2026-03-10&to=2026-03-12");

    expect(data.totals).toEqual({
      doctors: 2,
      patients: 4,
      averagePatientsPerDoctor: 2,
      newDoctors: 0,
      newPatients: 3,
    });
  });

  it("groups by local calendar day and includes empty days", async () => {
    const data = await stats("from=2026-03-09&to=2026-03-12&interval=day");

    expect(data.patientsOverTime).toEqual([
      { period: "2026-03-09", count: 0 },
      { period: "2026-03-10", count: 2 },
      { period: "2026-03-11", count: 0 },
      { period: "2026-03-12", count: 1 },
    ]);
  });

  it("groups by week starting Monday, and by month", async () => {
    const weekly = await stats("from=2026-03-09&to=2026-03-22&interval=week");
    expect(weekly.patientsOverTime).toEqual([
      { period: "2026-03-09", count: 3 },
      { period: "2026-03-16", count: 0 },
    ]);

    const monthly = await stats("from=2026-03-01&to=2026-04-30&interval=month");
    expect(monthly.patientsOverTime).toEqual([
      { period: "2026-03-01", count: 3 },
      { period: "2026-04-01", count: 1 },
    ]);
  });

  it("breaks down statuses, conditions, caseloads and fields", async () => {
    const data = await stats("from=2026-03-01&to=2026-03-31");

    expect(data.statuses).toEqual([
      { status: "under_treatment", count: 0 },
      { status: "stable", count: 2 },
      { status: "follow_up", count: 1 },
    ]);
    expect(data.conditions).toEqual([
      { name: "Fever", count: 2 },
      { name: "Asthma", count: 1 },
    ]);
    expect(data.topDoctors[0]).toMatchObject({ id: busy.toString(), patientCount: 3 });
    // Two March patients belong to the cardiologist and one to the neurologist.
    expect(data.patientsBySpecialization).toEqual([
      { name: "Cardiology", count: 2 },
      { name: "Neurology", count: 1 },
    ]);
    expect(data.recentPatients[0]).toMatchObject({ code: "PT-0004" });
    expect(data.recentPatients[0].doctor.id).toBe(busy.toString());
  });

  it("groups patients into age bands, keeping empty bands", async () => {
    const march = await stats("from=2026-03-01&to=2026-03-31");
    expect(march.ageGroups).toEqual([
      { name: "Children", range: "0–12", count: 1 },
      { name: "Teens", range: "13–19", count: 1 },
      { name: "Adults", range: "20–64", count: 1 },
      { name: "Seniors", range: "65+", count: 0 },
    ]);

    const april = await stats("from=2026-04-01&to=2026-04-30");
    expect(april.ageGroups.map((band: { count: number }) => band.count)).toEqual([
      0, 0, 0, 1,
    ]);
  });

  it("uses the last 30 days by default and rejects bad ranges", async () => {
    expect((await stats("")).patientsOverTime).toHaveLength(30);
    await agent.get("/api/v1/dashboard/stats?from=2026-03-02&to=2026-03-01").expect(400);
    await agent.get("/api/v1/dashboard/stats?from=2000-01-01").expect(400);
    await agent.get("/api/v1/dashboard/stats?interval=year").expect(400);
  });

  it("offers dropdown values including hand-entered ones", async () => {
    const { body } = await agent.get("/api/v1/meta/options").expect(200);
    expect(body.data.hospitals).toEqual(["Dhaka Central Hospital"]);
    expect(body.data.specializations).toContain("Cardiology");
    expect(body.data.conditions).toContain("Asthma");
  });
});
