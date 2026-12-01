import { model, Schema, type Types } from "mongoose";

export type User = {
  _id: Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  role: "admin";
};

const userSchema = new Schema<User>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Never returned unless a query asks for it.
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["admin"], default: "admin", required: true },
  },
  { timestamps: true, versionKey: false },
);

export const UserModel = model<User>("User", userSchema);
