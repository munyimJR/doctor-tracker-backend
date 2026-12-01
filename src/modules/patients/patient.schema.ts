import { z } from "zod";
import { GENDERS, PATIENT_STATUSES } from "../../config/medical.js";
import {
  listQueryShape,
  objectId,
  optionalFilter,
  phone,
  requiredText,
} from "../../lib/validation.js";
import { sortShape } from "../../lib/sorting.js";

export const createPatientSchema = z.object({
  name: requiredText("the patient's name"),
  age: z
    .number({ error: "Enter the age." })
    .int("Use whole years.")
    .min(0, "Age cannot be negative.")
    .max(130, "Enter an age of 130 or less."),
  gender: z.enum(GENDERS, { error: "Select a gender." }),
  phone,
  condition: requiredText("a condition"),
  status: z.enum(PATIENT_STATUSES, { error: "Select a status." }),
});

/** Any part of a patient may change, including the assigned doctor. */
export const updatePatientSchema = createPatientSchema
  .extend({ doctorId: objectId("Select a doctor.") })
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, {
    error: "Send at least one field to change.",
  });

export const PATIENT_SORT_FIELDS = [
  "name",
  "age",
  "condition",
  "status",
  "createdAt",
] as const;

export const listPatientsSchema = z.object({
  ...listQueryShape,
  ...sortShape(PATIENT_SORT_FIELDS),
  condition: optionalFilter(z.string().trim().max(100)),
  status: optionalFilter(z.enum(PATIENT_STATUSES, { error: "Unknown status." })),
  doctorId: optionalFilter(objectId("Unknown doctor.")),
});

export type CreatePatientInput = z.infer<typeof createPatientSchema>;
export type UpdatePatientInput = z.infer<typeof updatePatientSchema>;
export type ListPatientsQuery = z.infer<typeof listPatientsSchema>;
