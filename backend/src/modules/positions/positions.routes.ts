import { Router } from 'express';
import { verifyJwt } from '../../middleware/auth.js';
import { requirePermission } from '../../middleware/requirePermission.js';
import * as positionsController from './positions.controller.js';

export const positionsRouter = Router();

positionsRouter.use(verifyJwt);

positionsRouter.get('/positions', positionsController.list);
positionsRouter.post('/positions', requirePermission('users.manage'), positionsController.create);
positionsRouter.patch('/positions/:id', requirePermission('users.manage'), positionsController.update);
