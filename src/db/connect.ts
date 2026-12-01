import mongoose from "mongoose";
import { env, isProduction } from "../config/env.js";

export async function connectDatabase(uri = env.MONGODB_URI) {
  // Unknown fields in a filter are dropped instead of being sent to the database.
  mongoose.set("strictQuery", true);

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10_000,
    // Building indexes at startup can slow a large live database, so production does
    // it only when AUTO_INDEX=true (or through `npm run seed`).
    autoIndex: env.AUTO_INDEX ?? !isProduction,
  });
}

export function disconnectDatabase() {
  return mongoose.disconnect();
}
