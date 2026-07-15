import type { Response } from 'express';
import { getAuthUserId, type AuthenticatedRequest } from '../../middleware/auth.js';
import { updateRolePermissionsSchema } from './roles.schema.js';
import * as rolesService from './roles.service.js';

export async function list(_req: AuthenticatedRequest, res: Response): Promise<void> {
  res.status(200).json(await rolesService.listRoles());
}

export async function listPermissions(_req: AuthenticatedRequest, res: Response): Promise<void> {
  res.status(200).json(await rolesService.listPermissions());
}

export async function updatePermissions(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = updateRolePermissionsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request body' });
    return;
  }
  const role = await rolesService.updateRolePermissions(
    Number(req.params.id),
    parsed.data,
    getAuthUserId(req),
    req.ip ?? null
  );
  res.status(200).json(role);
}
