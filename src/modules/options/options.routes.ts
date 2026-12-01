import { Router } from "express";
import { SPECIALIZATIONS } from "../../config/medical.js";
import { DoctorModel } from "../doctors/doctor.model.js";
import { PatientModel } from "../patients/patient.model.js";

const sortedUnique = (...lists: string[][]) =>
  [...new Set(lists.flat())].sort((a, b) => a.localeCompare(b));

export const optionsRouter = Router();

/**
 * Dropdown values: the standard lists plus anything entered by hand. `distinct` on an
 * indexed field reads the index rather than the records.
 */
optionsRouter.get("/options", async (_req, res) => {
  const [specializations, hospitals, conditions] = await Promise.all([
    DoctorModel.distinct("specialization"),
    DoctorModel.distinct("hospital"),
    PatientModel.distinct("condition"),
  ]);

  res.json({
    data: {
      specializations: sortedUnique(Object.keys(SPECIALIZATIONS), specializations),
      hospitals: sortedUnique(hospitals),
      conditions: sortedUnique(Object.values(SPECIALIZATIONS).flat(), conditions),
    },
  });
});
