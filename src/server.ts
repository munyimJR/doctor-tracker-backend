import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { connectDatabase, disconnectDatabase } from "./db/connect.js";

async function main() {
  await connectDatabase();

  const server = createApp().listen(env.PORT, (error) => {
    if (error) throw error;
    console.log(`API listening on port ${env.PORT} (${env.NODE_ENV})`);
  });

  // Finish running requests before the process ends, for example during a deploy.
  const shutDown = (signal: string) => {
    console.log(`${signal} received, shutting down`);
    server.close(() => void disconnectDatabase().then(() => process.exit(0)));
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.once("SIGINT", () => shutDown("SIGINT"));
  process.once("SIGTERM", () => shutDown("SIGTERM"));
}

main().catch((error: unknown) => {
  console.error("The API could not start.", error);
  process.exit(1);
});
