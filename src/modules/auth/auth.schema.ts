import { z } from "zod";
import { email } from "../../lib/validation.js";

export const loginSchema = z.object({
  email,
  password: z
    .string({ error: "Enter your password." })
    .min(1, "Enter your password.")
    .max(128, "Use 128 characters or fewer."),
});

export type LoginInput = z.infer<typeof loginSchema>;
