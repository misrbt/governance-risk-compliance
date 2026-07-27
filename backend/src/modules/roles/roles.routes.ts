import { Router } from 'express';
import { verifyJwt } from '../../middleware/auth.js';
import { requirePermission } from '../../middleware/requirePermission.js';
import * as rolesController from './roles.controller.js';

export const rolesRouter = Router();

rolesRouter.use(verifyJwt);

rolesRouter.get('/roles', requirePermission('system.admin'), rolesController.list);
rolesRouter.get('/permissions', requirePermission('system.admin'), rolesController.listPermissions);
rolesRouter.patch(
  '/roles/:id/permissions',
  requirePermission('system.admin'),
  rolesController.updatePermissions
);
