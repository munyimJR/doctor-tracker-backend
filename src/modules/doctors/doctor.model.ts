import { model, Schema, type Types } from "mongoose";
import { NEWEST_FIRST } from "../../lib/pagination.js";
import { buildSearchTokens } from "../../lib/search.js";

export type Doctor = {
  _id: Types.ObjectId;
  code: string;
  name: string;
  specialization: string;
  hospital: string;
  phone: string;
  email: string;
  searchTokens: string[];
  createdAt: Date;
  updatedAt: Date;
};

const doctorSchema = new Schema<Doctor>(
  {
    code: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    specialization: { type: String, required: true, trim: true },
    hospital: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    searchTokens: { type: [String], select: false },
  },
  { timestamps: true, versionKey: false },
);

doctorSchema.pre("validate", function () {
  this.searchTokens = buildSearchTokens(this.name, this.email, this.code);
});

/*
 * Indexes follow the queries: the equality filter first, then the sort order, which
 * also serves the date range. MongoDB can then filter and sort without reading
 * records it will not return.
 */
doctorSchema.index({ code: 1 }, { unique: true });
doctorSchema.index({ email: 1 }, { unique: true });
doctorSchema.index(NEWEST_FIRST);
doctorSchema.index({ specialization: 1, ...NEWEST_FIRST });
doctorSchema.index({ hospital: 1, ...NEWEST_FIRST });
doctorSchema.index({ searchTokens: 1 });
// One index per sortable column, so ordering by it needs no sorting in memory.
doctorSchema.index({ name: 1, _id: 1 });
doctorSchema.index({ specialization: 1, _id: 1 });
doctorSchema.index({ hospital: 1, _id: 1 });
// The doctor dropdown, in alphabetical order.
doctorSchema.index({ name: 1, specialization: 1 });

export const DoctorModel = model<Doctor>("Doctor", doctorSchema);
