import type { Request, Response } from "express";
import { loginSchema } from "./auth.schema.js";
import * as authService from "./auth.service.js";
import { cookieOptions, SESSION_COOKIE, sessionMaxAge, signSession } from "./session.js";

export async function login(req: Request, res: Response) {
  const user = await authService.authenticateUser(loginSchema.parse(req.body ?? {}));

  const token = signSession({ userId: user.id, role: user.role });
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: sessionMaxAge });
  res.json({ data: user });
}

export function logout(_req: Request, res: Response) {
  res.clearCookie(SESSION_COOKIE, cookieOptions);
  res.status(204).end();
}

export async function me(req: Request, res: Response) {
  res.json({ data: await authService.getUser(req.session!.userId) });
}
