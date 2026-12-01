import { AppError, unauthenticated } from "../../lib/app-error.js";
import type { LoginInput } from "./auth.schema.js";
import { hashPassword, verifyPassword } from "./password.js";
import { UserModel, type User } from "./user.model.js";

/** What the client may know about a user. */
const toUserDto = ({ _id, name, email, role }: Omit<User, "passwordHash">) => ({
  id: _id.toString(),
  name,
  email,
  role,
});

// Compared against when the email is unknown, so both cases take the same time and
// the response does not reveal which emails have accounts.
const unusedHash = hashPassword("no-account-has-this-password");

export async function authenticateUser({ email, password }: LoginInput) {
  const user = await UserModel.findOne({ email }).select("+passwordHash").lean();
  const isValid = await verifyPassword(
    password,
    user?.passwordHash ?? (await unusedHash),
  );

  if (!user || !isValid) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
  }
  return toUserDto(user);
}

export async function getUser(id: string) {
  const user = await UserModel.findById(id).lean();
  // The account may have been removed after the session started.
  if (!user) throw unauthenticated();
  return toUserDto(user);
}
