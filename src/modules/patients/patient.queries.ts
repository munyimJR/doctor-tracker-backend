import { Types, type QueryFilter } from "mongoose";
import { createdBetween } from "../../lib/dates.js";
import { searchConditions } from "../../lib/search.js";
import type { ListPatientsQuery } from "./patient.schema.js";
import type { Patient } from "./patient.model.js";

export function buildPatientFilter(
  { search, condition, status, doctorId, from, to }: ListPatientsQuery,
  timeZone: string,
): QueryFilter<Patient> {
  const createdAt = createdBetween(from, to, timeZone);
  const words = searchConditions(search);

  return {
    ...(doctorId && { doctor: new Types.ObjectId(doctorId) }),
    ...(condition && { condition }),
    ...(status && { status }),
    ...(createdAt && { createdAt }),
    ...(words.length > 0 && { $and: words }),
  };
}
