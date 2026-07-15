import { Router } from 'express';
import { verifyJwt } from '../../middleware/auth.js';
import { requirePermission } from '../../middleware/requirePermission.js';
import * as rolesController from './roles.controller.js';

export const rolesRouter = Router();

rolesRouter.use(verifyJwt, requirePermission('system.admin'));

rolesRouter.get('/roles', rolesController.list);
rolesRouter.get('/permissions', rolesController.listPermissions);
rolesRouter.patch('/roles/:id/permissions', rolesController.updatePermissions);
