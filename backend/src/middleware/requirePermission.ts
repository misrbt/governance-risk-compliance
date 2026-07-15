import type { NextFunction, Response } from 'express';
import { prisma } from '../db/prisma.js';
import { getAuthUserId, type AuthenticatedRequest } from './auth.js';

export function requirePermission(key: string) {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    const userId = getAuthUserId(req);

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        status: true,
        role: {
          select: {
            rolePermissions: {
              select: { permission: { select: { key: true } } },
            },
          },
        },
      },
    });

    if (!user || user.status !== 'ACTIVE') {
      res.status(401).json({ error: 'Invalid or inactive user' });
      return;
    }

    const permissionKeys = user.role.rolePermissions.map((rp) => rp.permission.key);
    if (!permissionKeys.includes(key)) {
      res.status(403).json({ error: 'Forbidden: missing required permission' });
      return;
    }

    next();
  };
}
