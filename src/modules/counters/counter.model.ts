import { model, Schema } from "mongoose";

type Counter = { _id: string; value: number };

const counterSchema = new Schema<Counter>(
  { _id: { type: String, required: true }, value: { type: Number, required: true } },
  { versionKey: false },
);

export const CounterModel = model<Counter>("Counter", counterSchema);

const PREFIXES = { doctor: "DR", patient: "PT" } as const;
export type RecordType = keyof typeof PREFIXES;

export const formatCode = (type: RecordType, value: number) =>
  `${PREFIXES[type]}-${String(value).padStart(4, "0")}`;

/**
 * Next readable record code, such as DR-0007. The increment happens inside the
 * database, so two requests at the same moment cannot receive the same number.
 */
export async function nextCode(type: RecordType) {
  const counter = await CounterModel.findByIdAndUpdate(
    type,
    { $inc: { value: 1 } },
    { returnDocument: "after", upsert: true },
  ).lean();
  return formatCode(type, counter!.value);
}
