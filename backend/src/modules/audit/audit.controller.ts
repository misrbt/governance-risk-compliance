import type { Response } from 'express';
import type { AuthenticatedRequest } from '../../middleware/auth.js';
import { listAuditLogsQuerySchema } from './audit.schema.js';
import * as auditService from './audit.service.js';

export async function list(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = listAuditLogsQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid query parameters' });
    return;
  }
  const result = await auditService.listAuditLogs(parsed.data);
  res.status(200).json(result);
}
