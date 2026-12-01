import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../src/app.js";
import { connectDatabase, disconnectDatabase } from "../src/db/connect.js";
import { hashPassword } from "../src/modules/auth/password.js";
import { UserModel } from "../src/modules/auth/user.model.js";

export const ADMIN = { email: "admin@example.com", password: "test-password-123" };

export async function resetDatabase() {
  await connectDatabase();
  // A guard against pointing the tests at real data, because the database is dropped.
  if (!mongoose.connection.name.endsWith("_test")) {
    throw new Error("The test database name must end in _test.");
  }
  await mongoose.connection.dropDatabase();
  // Unique indexes must exist before the tests rely on them.
  await Promise.all(Object.values(mongoose.models).map((model) => model.syncIndexes()));
  await UserModel.create({
    name: "Test Admin",
    email: ADMIN.email,
    passwordHash: await hashPassword(ADMIN.password),
  });
}

export async function closeDatabase() {
  await mongoose.connection.dropDatabase();
  await disconnectDatabase();
}

/** A client that is signed in and keeps its session cookie. */
export async function signedInAgent() {
  const agent = request.agent(createApp());
  await agent.post("/api/v1/auth/login").send(ADMIN).expect(200);
  return agent;
}

export const doctorInput = (overrides: object = {}) => ({
  name: "Dr. Farhana Rahman",
  specialization: "Cardiology",
  hospital: "Dhaka Central Hospital",
  phone: "+880 1700-000001",
  email: "farhana@example.com",
  ...overrides,
});

export const patientInput = (overrides: object = {}) => ({
  name: "Arif Hossain",
  age: 34,
  gender: "male",
  phone: "+880 1700-000002",
  condition: "Hypertension",
  status: "stable",
  ...overrides,
});
