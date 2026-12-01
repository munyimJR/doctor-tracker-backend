import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { today } from "../src/lib/dates.js";
import {
  closeDatabase,
  doctorInput,
  patientInput,
  resetDatabase,
  signedInAgent,
} from "./helpers.js";

let agent: Awaited<ReturnType<typeof signedInAgent>>;
let cardiologist: { id: string; code: string };
let neurologist: { id: string };

beforeAll(async () => {
  await resetDatabase();
  agent = await signedInAgent();
});
afterAll(closeDatabase);

const get = async (path: string) => (await agent.get(`/api/v1${path}`).expect(200)).body;

describe("doctors", () => {
  it("creates doctors with readable codes", async () => {
    const first = await agent.post("/api/v1/doctors").send(doctorInput()).expect(201);
    const second = await agent
      .post("/api/v1/doctors")
      .send(
        doctorInput({
          name: "Dr. Tanvir Ahmed",
          specialization: "Neurology",
          email: "tanvir@example.com",
        }),
      )
      .expect(201);

    cardiologist = first.body.data;
    neurologist = second.body.data;
    expect(first.body.data).toMatchObject({ code: "DR-0001", patientCount: 0 });
    expect(second.body.data.code).toBe("DR-0002");
    expect(first.body.data.searchTokens).toBeUndefined();
  });

  it("explains which fields are invalid", async () => {
    const response = await agent
      .post("/api/v1/doctors")
      .send({ name: "A", email: "not-an-email" })
      .expect(400);

    const fields = response.body.error.details.map((d: { field: string }) => d.field);
    expect(fields).toEqual(
      expect.arrayContaining(["name", "specialization", "hospital", "phone", "email"]),
    );
  });

  it("refuses a second doctor with the same email", async () => {
    const response = await agent
      .post("/api/v1/doctors")
      .send(doctorInput({ email: "FARHANA@example.com" }))
      .expect(409);
    expect(response.body.error.details[0].field).toBe("email");
  });

  it.each(["rahman", "Dr. Farh", "farhana@example", "dr-0001", "rah far"])(
    "finds a doctor by %s",
    async (search) => {
      const body = await get(`/doctors?search=${encodeURIComponent(search)}`);
      expect(body.data.map((d: { id: string }) => d.id)).toEqual([cardiologist.id]);
    },
  );

  it("treats search characters as text, not as a pattern", async () => {
    expect((await get("/doctors?search=.*")).data).toEqual([]);
  });

  it("filters by field and date, and paginates", async () => {
    expect((await get("/doctors?specialization=Neurology")).meta.total).toBe(1);
    expect((await get(`/doctors?from=${today("Asia/Dhaka")}`)).meta.total).toBe(2);
    expect((await get("/doctors?to=2020-01-01")).meta.total).toBe(0);

    const page = await get("/doctors?limit=1&page=2");
    expect(page.meta).toEqual({ page: 2, limit: 1, total: 2, totalPages: 2 });
    // Newest first, so the first doctor created is on the second page.
    expect(page.data[0].id).toBe(cardiologist.id);
  });

  it("rejects bad query values", async () => {
    await agent.get("/api/v1/doctors?limit=1000").expect(400);
    await agent.get("/api/v1/doctors?from=2026-02-31").expect(400);
  });

  it("answers 404 for unknown and malformed ids", async () => {
    await agent.get("/api/v1/doctors/000000000000000000000000").expect(404);
    await agent.get("/api/v1/doctors/not-an-id").expect(404);
  });
});

describe("patients", () => {
  let patientId: string;
  const path = () => `/api/v1/doctors/${cardiologist.id}/patients`;

  it("adds a patient under a doctor and updates the count", async () => {
    const response = await agent.post(path()).send(patientInput()).expect(201);
    patientId = response.body.data.id;

    expect(response.body.data).toMatchObject({
      code: "PT-0001",
      doctor: { id: cardiologist.id, name: "Dr. Farhana Rahman" },
    });
    expect((await get(`/doctors/${cardiologist.id}`)).data.patientCount).toBe(1);
    expect((await get("/doctors?search=rahman")).data[0].patientCount).toBe(1);
  });

  it("validates the patient and the doctor", async () => {
    await agent
      .post(path())
      .send(patientInput({ age: 200 }))
      .expect(400);
    await agent
      .post(path())
      .send(patientInput({ status: "unknown" }))
      .expect(400);
    await agent
      .post("/api/v1/doctors/000000000000000000000000/patients")
      .send(patientInput())
      .expect(404);
  });

  it("searches and filters the patient list", async () => {
    for (const query of [
      "search=hoss",
      "search=pt-0001",
      "condition=Hypertension",
      "status=stable",
      `doctorId=${cardiologist.id}`,
    ]) {
      expect((await get(`/patients?${query}`)).meta.total, query).toBe(1);
    }
    expect((await get(`/patients?doctorId=${neurologist.id}`)).meta.total).toBe(0);
    // The address decides whose patients are listed.
    const other = await get(
      `/doctors/${neurologist.id}/patients?doctorId=${cardiologist.id}`,
    );
    expect(other.meta.total).toBe(0);
  });

  it("edits a patient and keeps search up to date", async () => {
    const response = await agent
      .patch(`/api/v1/patients/${patientId}`)
      .send({ name: "Sadia Karim", status: "follow_up" })
      .expect(200);

    expect(response.body.data).toMatchObject({
      name: "Sadia Karim",
      status: "follow_up",
      age: 34,
    });
    expect((await get("/patients?search=sadia")).meta.total).toBe(1);
    expect((await get("/patients?search=arif")).meta.total).toBe(0);
  });

  it("moves a patient only to a doctor who exists", async () => {
    const url = `/api/v1/patients/${patientId}`;
    await agent.patch(url).send({ doctorId: "000000000000000000000000" }).expect(404);
    await agent.patch(url).send({}).expect(400);

    const moved = await agent.patch(url).send({ doctorId: neurologist.id }).expect(200);
    expect(moved.body.data.doctor.id).toBe(neurologist.id);
    expect((await get(`/doctors/${cardiologist.id}`)).data.patientCount).toBe(0);
  });

  it("ignores fields that clients may not set", async () => {
    const response = await agent
      .patch(`/api/v1/patients/${patientId}`)
      .send({ age: 35, code: "PT-9999", createdAt: "2000-01-01" })
      .expect(200);
    expect(response.body.data.code).toBe("PT-0001");
    expect(response.body.data.createdAt).not.toContain("2000");
  });

  it("deletes a patient once", async () => {
    await agent.delete(`/api/v1/patients/${patientId}`).expect(204);
    await agent.delete(`/api/v1/patients/${patientId}`).expect(404);
  });

  it("gives different codes to patients added at the same moment", async () => {
    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        agent.post(path()).send(patientInput()).expect(201),
      ),
    );
    expect(new Set(responses.map((r) => r.body.data.code)).size).toBe(5);
  });
});
