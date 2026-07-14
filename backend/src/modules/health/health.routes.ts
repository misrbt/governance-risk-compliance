import { Router } from 'express';
import { prisma } from '../../db/prisma.js';

export const healthRouter = Router();

healthRouter.get('/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: 'ok', db: 'connected' });
  } catch (err) {
    console.error('Health check DB failure:', err);
    res.status(200).json({ status: 'ok', db: 'error' });
  }
});
