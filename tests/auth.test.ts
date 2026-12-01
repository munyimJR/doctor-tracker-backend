import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { MAX_FAILED_LOGINS } from "../src/middleware/login-limiter.js";
import { ADMIN, closeDatabase, resetDatabase, signedInAgent } from "./helpers.js";

beforeAll(resetDatabase);
afterAll(closeDatabase);

describe("route protection", () => {
  it.each([
    ["get", "/api/v1/auth/me"],
    ["get", "/api/v1/doctors"],
    ["post", "/api/v1/doctors"],
    ["get", "/api/v1/patients"],
    ["delete", "/api/v1/patients/000000000000000000000000"],
    ["get", "/api/v1/dashboard/stats"],
    ["get", "/api/v1/meta/options"],
  ] as const)("refuses %s %s without a session", async (method, path) => {
    const response = await request(createApp())[method](path).expect(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("refuses a token signed with another secret", async () => {
    const forged = jwt.sign({ role: "admin" }, "another-secret-another-secret-1234", {
      subject: "000000000000000000000000",
    });
    await request(createApp())
      .get("/api/v1/doctors")
      .set("Cookie", `dt_session=${forged}`)
      .expect(401);
  });
});

describe("signing in", () => {
  it("sets an httpOnly cookie and never returns the password hash", async () => {
    const response = await request(createApp())
      .post("/api/v1/auth/login")
      .send({ ...ADMIN, email: ADMIN.email.toUpperCase() })
      .expect(200);

    const cookie = response.headers["set-cookie"]?.[0];
    expect(cookie).toContain("dt_session=");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(response.body.data).toMatchObject({ email: ADMIN.email, role: "admin" });
    expect(JSON.stringify(response.body)).not.toContain("passwordHash");
  });

  it("gives the same answer for a wrong password and an unknown email", async () => {
    const app = createApp();
    const wrongPassword = await request(app)
      .post("/api/v1/auth/login")
      .send({ ...ADMIN, password: "wrong" })
      .expect(401);
    const unknownEmail = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "nobody@example.com", password: "wrong" })
      .expect(401);

    expect(unknownEmail.body).toEqual(wrongPassword.body);
  });

  it("rejects an object in place of a string, such as a query operator", async () => {
    await request(createApp())
      .post("/api/v1/auth/login")
      .send({ email: { $ne: null }, password: { $ne: null } })
      .expect(400);
  });

  it("limits repeated failures", async () => {
    const app = createApp();
    const attempt = () =>
      request(app)
        .post("/api/v1/auth/login")
        .send({ email: ADMIN.email, password: "wrong" });

    for (let count = 0; count < MAX_FAILED_LOGINS; count += 1) {
      await attempt().expect(401);
    }
    const blocked = await attempt().expect(429);
    expect(blocked.body.error.code).toBe("TOO_MANY_ATTEMPTS");
  });

  it("returns the user, then clears the cookie on sign-out", async () => {
    const agent = await signedInAgent();
    await agent.get("/api/v1/auth/me").expect(200);
    await agent.post("/api/v1/auth/logout").expect(204);
    await agent.get("/api/v1/auth/me").expect(401);
  });
});

describe("request protection", () => {
  it("refuses a change sent from an unknown site", async () => {
    const agent = await signedInAgent();
    const response = await agent
      .post("/api/v1/doctors")
      .set("Origin", "https://evil.example")
      .send({})
      .expect(403);
    expect(response.body.error.code).toBe("FORBIDDEN_ORIGIN");
  });

  it("answers broken JSON and unknown addresses in the standard shape", async () => {
    const broken = await request(createApp())
      .post("/api/v1/auth/login")
      .set("Content-Type", "application/json")
      .send("{ not json")
      .expect(400);
    expect(broken.body.error.code).toBe("INVALID_JSON");

    const missing = await request(createApp()).get("/api/v1/nothing").expect(404);
    expect(missing.body.error.code).toBe("NOT_FOUND");
  });

  it("forbids caching and reports health", async () => {
    const response = await request(createApp()).get("/api/v1/health").expect(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.headers["x-powered-by"]).toBeUndefined();
  });
});
