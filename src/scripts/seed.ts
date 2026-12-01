/**
 * Prepares a database: builds the indexes, creates the administrator from the
 * ADMIN_* variables and adds sample records to an empty database.
 *
 *   npm run seed              keeps existing records
 *   npm run seed -- --reset   deletes doctors and patients first
 */
import { z } from "zod";
import { env, isProduction } from "../config/env.js";
import { connectDatabase, disconnectDatabase } from "../db/connect.js";
import { email } from "../lib/validation.js";
import { hashPassword } from "../modules/auth/password.js";
import { UserModel } from "../modules/auth/user.model.js";
import { CounterModel } from "../modules/counters/counter.model.js";
import { DoctorModel } from "../modules/doctors/doctor.model.js";
import { PatientModel } from "../modules/patients/patient.model.js";
import { createSampleData } from "./sample-data.js";

const adminSchema = z.object({
  ADMIN_NAME: z.string().trim().min(2).default("Practice Admin"),
  ADMIN_EMAIL: email,
  ADMIN_PASSWORD: z
    .string({ error: "ADMIN_PASSWORD is required." })
    .min(10, "ADMIN_PASSWORD must have at least 10 characters.")
    .refine((value) => !value.startsWith("replace-with"), {
      error: "ADMIN_PASSWORD still has the example value.",
    }),
});

async function seed() {
  const flags = new Set(process.argv.slice(2));
  const reset = flags.has("--reset");
  const admin = adminSchema.parse(process.env);

  if (reset && isProduction && !flags.has("--force")) {
    throw new Error("Refusing to delete production data. Add --force if you mean it.");
  }

  await connectDatabase(env.MONGODB_URI);
  const models = [UserModel, CounterModel, DoctorModel, PatientModel];
  // Creates missing indexes and drops ones that are no longer declared.
  for (const model of models) await model.syncIndexes();
  console.log("Indexes are up to date.");

  await UserModel.updateOne(
    { email: admin.ADMIN_EMAIL },
    {
      $set: {
        name: admin.ADMIN_NAME,
        passwordHash: await hashPassword(admin.ADMIN_PASSWORD),
        role: "admin",
      },
    },
    { upsert: true },
  );
  console.log(`Administrator ready: ${admin.ADMIN_EMAIL}`);

  if (reset) {
    await Promise.all([
      DoctorModel.deleteMany(),
      PatientModel.deleteMany(),
      CounterModel.deleteMany(),
    ]);
  } else if ((await DoctorModel.exists({})) || (await PatientModel.exists({}))) {
    console.log("Records already exist, so no sample data was added.");
    return;
  }

  const { doctors, patients } = createSampleData();
  // `timestamps: false` keeps the generated past dates.
  await DoctorModel.insertMany(doctors, { timestamps: false });
  await PatientModel.insertMany(patients, { timestamps: false });
  await CounterModel.insertMany([
    { _id: "doctor", value: doctors.length },
    { _id: "patient", value: patients.length },
  ]);
  console.log(`Added ${doctors.length} doctors and ${patients.length} patients.`);
}

seed()
  .catch((error: unknown) => {
    console.error(error instanceof z.ZodError ? z.prettifyError(error) : error);
    process.exitCode = 1;
  })
  .finally(() => disconnectDatabase());
