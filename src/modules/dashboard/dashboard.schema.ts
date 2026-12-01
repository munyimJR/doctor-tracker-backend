import { z } from "zod";
import { env } from "../../config/env.js";
import { addDays, countDays, today } from "../../lib/dates.js";
import { day, optionalFilter } from "../../lib/validation.js";

const DEFAULT_DAYS = 30;
/** Limits how much one request can aggregate and how many chart points it returns. */
export const MAX_RANGE_DAYS = 1830;

export const dashboardSchema = z
  .object({
    from: optionalFilter(day),
    to: optionalFilter(day),
    interval: z.enum(["day", "week", "month"]).default("day"),
  })
  .transform(({ from, to, interval }) => {
    const end = to ?? today(env.APP_TIMEZONE);
    return { from: from ?? addDays(end, 1 - DEFAULT_DAYS), to: end, interval };
  })
  .refine(({ from, to }) => from <= to, {
    path: ["from"],
    error: "The start date must not be after the end date.",
  })
  .refine(({ from, to }) => countDays(from, to) <= MAX_RANGE_DAYS, {
    path: ["from"],
    error: "Choose a range of five years or less.",
  });

export type DashboardQuery = z.infer<typeof dashboardSchema>;
