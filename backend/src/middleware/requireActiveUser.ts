import type { NextFunction, Response } from 'express';
import { prisma } from '../db/prisma.js';
import { getAuthUserId, type AuthenticatedRequest } from './auth.js';

export async function requireActiveUser(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const userId = getAuthUserId(req);
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { status: true } });

  if (!user || user.status !== 'ACTIVE') {
    res.status(401).json({ error: 'Invalid or inactive user' });
    return;
  }

  next();
}
