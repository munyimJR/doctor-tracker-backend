import { z } from "zod";
import {
  email,
  listQueryShape,
  optionalFilter,
  phone,
  requiredText,
} from "../../lib/validation.js";

export const createDoctorSchema = z.object({
  name: requiredText("the doctor's name"),
  specialization: requiredText("a specialization"),
  hospital: requiredText("a hospital"),
  phone,
  email,
});

export const listDoctorsSchema = z.object({
  ...listQueryShape,
  specialization: optionalFilter(z.string().trim().max(100)),
  hospital: optionalFilter(z.string().trim().max(100)),
});

export type CreateDoctorInput = z.infer<typeof createDoctorSchema>;
export type ListDoctorsQuery = z.infer<typeof listDoctorsSchema>;
