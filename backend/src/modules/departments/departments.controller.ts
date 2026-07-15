import type { Response } from 'express';
import { getAuthUserId, type AuthenticatedRequest } from '../../middleware/auth.js';
import { createDepartmentSchema, updateDepartmentSchema } from './departments.schema.js';
import * as departmentsService from './departments.service.js';

export async function list(_req: AuthenticatedRequest, res: Response): Promise<void> {
  res.status(200).json(await departmentsService.listDepartments());
}

export async function create(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = createDepartmentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request body' });
    return;
  }
  const department = await departmentsService.createDepartment(parsed.data, getAuthUserId(req), req.ip ?? null);
  res.status(201).json(department);
}

export async function update(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = updateDepartmentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request body' });
    return;
  }
  const department = await departmentsService.updateDepartment(
    Number(req.params.id),
    parsed.data,
    getAuthUserId(req),
    req.ip ?? null
  );
  res.status(200).json(department);
}
