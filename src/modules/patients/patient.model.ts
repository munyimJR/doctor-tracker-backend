import { model, Schema, type Types } from "mongoose";
import {
  GENDERS,
  PATIENT_STATUSES,
  type Gender,
  type PatientStatus,
} from "../../config/medical.js";
import { NEWEST_FIRST } from "../../lib/pagination.js";
import { buildSearchTokens } from "../../lib/search.js";

export type Patient = {
  _id: Types.ObjectId;
  code: string;
  name: string;
  age: number;
  gender: Gender;
  phone: string;
  condition: string;
  status: PatientStatus;
  doctor: Types.ObjectId;
  searchTokens: string[];
  createdAt: Date;
  updatedAt: Date;
};

const patientSchema = new Schema<Patient>(
  {
    code: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    age: { type: Number, required: true, min: 0, max: 130 },
    gender: { type: String, enum: GENDERS, required: true },
    phone: { type: String, required: true, trim: true },
    condition: { type: String, required: true, trim: true },
    status: { type: String, enum: PATIENT_STATUSES, required: true },
    doctor: { type: Schema.Types.ObjectId, ref: "Doctor", required: true },
    searchTokens: { type: [String], select: false },
  },
  { timestamps: true, versionKey: false },
);

patientSchema.pre("validate", function () {
  this.searchTokens = buildSearchTokens(this.name, this.code);
});

patientSchema.index({ code: 1 }, { unique: true });
patientSchema.index(NEWEST_FIRST);
// Also covers "patients per doctor": counting needs only the index.
patientSchema.index({ doctor: 1, ...NEWEST_FIRST });
patientSchema.index({ status: 1, ...NEWEST_FIRST });
patientSchema.index({ condition: 1, ...NEWEST_FIRST });
// Dashboard breakdowns by age and by doctor read only these three fields, so the
// database answers from the index without loading patient records.
patientSchema.index({ createdAt: -1, doctor: 1, age: 1 });
patientSchema.index({ searchTokens: 1 });
// One index per sortable column, so ordering by it needs no sorting in memory.
patientSchema.index({ name: 1, _id: 1 });
patientSchema.index({ age: 1, _id: 1 });
patientSchema.index({ condition: 1, _id: 1 });
patientSchema.index({ status: 1, _id: 1 });

export const PatientModel = model<Patient>("Patient", patientSchema);
