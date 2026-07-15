import { Router } from 'express';
import { verifyJwt } from '../../middleware/auth.js';
import { requirePermission } from '../../middleware/requirePermission.js';
import * as branchesController from './branches.controller.js';

export const branchesRouter = Router();

branchesRouter.use(verifyJwt, requirePermission('branches.manage'));

branchesRouter.get('/branches', branchesController.list);
branchesRouter.post('/branches', branchesController.create);
branchesRouter.patch('/branches/:id', branchesController.update);
