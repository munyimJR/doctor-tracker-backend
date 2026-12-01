import { z } from "zod";

/** Field rules shared by the request schemas. They match the web app's forms. */
export const requiredText = (label: string) =>
  z
    .string({ error: `Enter ${label}.` })
    .trim()
    .min(2, `Enter ${label}.`)
    .max(100, "Use 100 characters or fewer.");

export const phone = z
  .string({ error: "Enter a valid phone number." })
  .trim()
  .regex(/^\+?[0-9\s-]{7,20}$/, "Enter a valid phone number.");

export const email = z
  .string({ error: "Enter a valid email address." })
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address.").max(254));

const OBJECT_ID = /^[a-f\d]{24}$/i;

export const objectId = (message: string) =>
  z.string({ error: message }).regex(OBJECT_ID, message);

export const isObjectId = (value: unknown): value is string =>
  typeof value === "string" && OBJECT_ID.test(value);

/** A calendar day such as 2026-12-01. Impossible dates are rejected. */
export const day = z.iso.date("Use a date in the YYYY-MM-DD format.");

/** Filter values from the query string. An empty value means "no filter". */
export const optionalFilter = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema.optional());

/** Query parameters accepted by every list endpoint. */
export const listQueryShape = {
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: optionalFilter(z.string().trim().max(100)),
  from: optionalFilter(day),
  to: optionalFilter(day),
};
