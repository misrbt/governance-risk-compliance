import type { Response } from 'express';
import { getAuthUserId, type AuthenticatedRequest } from '../../middleware/auth.js';
import { loginSchema, changePasswordSchema } from './auth.schema.js';
import * as authService from './auth.service.js';

const COOKIE_NAME = 'token';

export async function login(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request body' });
    return;
  }

  try {
    const { token, user } = await authService.login(parsed.data, req.ip ?? null);
    res.cookie(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: authService.TOKEN_TTL_SECONDS * 1000,
    });
    res.status(200).json({ id: user.id, email: user.email, fullName: user.fullName });
  } catch (err) {
    if (err instanceof authService.AuthError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    throw err;
  }
}

export function logout(_req: AuthenticatedRequest, res: Response): void {
  res.clearCookie(COOKIE_NAME);
  res.status(200).json({ success: true });
}

export async function me(req: AuthenticatedRequest, res: Response): Promise<void> {
  const data = await authService.getMe(getAuthUserId(req));
  res.status(200).json(data);
}

export async function changePassword(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request body' });
    return;
  }

  try {
    await authService.changePassword(getAuthUserId(req), parsed.data, req.ip ?? null);
    res.status(200).json({ success: true });
  } catch (err) {
    if (err instanceof authService.AuthError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    throw err;
  }
}
