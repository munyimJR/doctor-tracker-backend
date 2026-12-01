import { describe, expect, it } from "vitest";
import { createdBetween, listPeriods, startOfDay, today } from "../src/lib/dates.js";

describe("calendar days", () => {
  it("starts a Dhaka day six hours before UTC midnight", () => {
    expect(startOfDay("2026-03-10", "Asia/Dhaka").toISOString()).toBe(
      "2026-03-09T18:00:00.000Z",
    );
  });

  it("handles a daylight-saving change", () => {
    expect(startOfDay("2026-03-09", "America/New_York").toISOString()).toBe(
      "2026-03-09T04:00:00.000Z",
    );
    expect(startOfDay("2026-03-08", "America/New_York").toISOString()).toBe(
      "2026-03-08T05:00:00.000Z",
    );
  });

  it("includes the whole last day of a range", () => {
    expect(createdBetween(undefined, "2026-03-10", "UTC")).toEqual({
      $lt: new Date("2026-03-11T00:00:00Z"),
    });
    expect(createdBetween(undefined, undefined, "UTC")).toBeUndefined();
  });

  it("reads today in the given zone", () => {
    expect(today("Asia/Dhaka", new Date("2026-03-09T20:00:00Z"))).toBe("2026-03-10");
  });

  it("lists periods across a year boundary", () => {
    expect(listPeriods("2025-12-30", "2026-01-02", "month")).toEqual([
      "2025-12-01",
      "2026-01-01",
    ]);
  });
});
