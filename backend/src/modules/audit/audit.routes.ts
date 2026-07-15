import { Router } from 'express';
import { verifyJwt } from '../../middleware/auth.js';
import { requirePermission } from '../../middleware/requirePermission.js';
import * as auditController from './audit.controller.js';

export const auditRouter = Router();

auditRouter.get('/audit-logs', verifyJwt, requirePermission('audit_trail.view'), auditController.list);
