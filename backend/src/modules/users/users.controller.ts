import type { Response } from 'express';
import { getAuthUserId, type AuthenticatedRequest } from '../../middleware/auth.js';
import { createUserSchema, updateUserSchema, updateStatusSchema } from './users.schema.js';
import * as usersService from './users.service.js';

export async function list(_req: AuthenticatedRequest, res: Response): Promise<void> {
  res.status(200).json(await usersService.listUsers());
}

export async function getOne(req: AuthenticatedRequest, res: Response): Promise<void> {
  res.status(200).json(await usersService.getUser(Number(req.params.id)));
}

export async function create(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = createUserSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request body' });
    return;
  }
  try {
    const user = await usersService.createUser(parsed.data, getAuthUserId(req), req.ip ?? null);
    res.status(201).json(user);
  } catch (err) {
    if (err instanceof usersService.UserServiceError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    throw err;
  }
}

export async function update(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = updateUserSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request body' });
    return;
  }
  try {
    const user = await usersService.updateUser(
      Number(req.params.id),
      parsed.data,
      getAuthUserId(req),
      req.ip ?? null
    );
    res.status(200).json(user);
  } catch (err) {
    if (err instanceof usersService.UserServiceError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    throw err;
  }
}

export async function updateStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = updateStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request body' });
    return;
  }
  const user = await usersService.updateUserStatus(
    Number(req.params.id),
    parsed.data,
    getAuthUserId(req),
    req.ip ?? null
  );
  res.status(200).json(user);
}
