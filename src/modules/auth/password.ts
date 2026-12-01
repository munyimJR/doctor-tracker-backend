import bcrypt from "bcryptjs";

/** Work factor: each step doubles the time needed to test a guessed password. */
const COST = 12;

export const hashPassword = (password: string) => bcrypt.hash(password, COST);
export const verifyPassword = (password: string, hash: string) =>
  bcrypt.compare(password, hash);
