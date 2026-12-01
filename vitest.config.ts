import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    // The API tests share one database, so files run one after another.
    fileParallelism: false,
    // Test-only values. Tests never touch the development database.
    env: {
      NODE_ENV: "test",
      MONGODB_URI:
        process.env.MONGODB_URI_TEST ?? "mongodb://127.0.0.1:27017/doctor_tracker_test",
      JWT_SECRET: "test-only-secret-that-is-long-enough-for-signing",
      APP_ORIGINS: "http://localhost:3000",
      APP_TIMEZONE: "Asia/Dhaka",
    },
  },
});
