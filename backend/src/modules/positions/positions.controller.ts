import type { Response } from 'express';
import { getAuthUserId, type AuthenticatedRequest } from '../../middleware/auth.js';
import { createPositionSchema, updatePositionSchema } from './positions.schema.js';
import * as positionsService from './positions.service.js';

export async function list(_req: AuthenticatedRequest, res: Response): Promise<void> {
  res.status(200).json(await positionsService.listPositions());
}

export async function create(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = createPositionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request body' });
    return;
  }
  const position = await positionsService.createPosition(parsed.data, getAuthUserId(req), req.ip ?? null);
  res.status(201).json(position);
}

export async function update(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = updatePositionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request body' });
    return;
  }
  const position = await positionsService.updatePosition(
    Number(req.params.id),
    parsed.data,
    getAuthUserId(req),
    req.ip ?? null
  );
  res.status(200).json(position);
}
