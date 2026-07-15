import type { Response } from 'express';
import { getAuthUserId, type AuthenticatedRequest } from '../../middleware/auth.js';
import { createBranchSchema, updateBranchSchema } from './branches.schema.js';
import * as branchesService from './branches.service.js';

export async function list(_req: AuthenticatedRequest, res: Response): Promise<void> {
  res.status(200).json(await branchesService.listBranches());
}

export async function create(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = createBranchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request body' });
    return;
  }
  const branch = await branchesService.createBranch(parsed.data, getAuthUserId(req), req.ip ?? null);
  res.status(201).json(branch);
}

export async function update(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = updateBranchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request body' });
    return;
  }
  const branch = await branchesService.updateBranch(
    Number(req.params.id),
    parsed.data,
    getAuthUserId(req),
    req.ip ?? null
  );
  res.status(200).json(branch);
}
