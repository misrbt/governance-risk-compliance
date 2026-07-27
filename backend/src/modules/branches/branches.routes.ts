import { Router } from 'express';
import { verifyJwt } from '../../middleware/auth.js';
import { requirePermission } from '../../middleware/requirePermission.js';
import * as branchesController from './branches.controller.js';

export const branchesRouter = Router();

branchesRouter.use(verifyJwt);

branchesRouter.get('/branches', branchesController.list);
branchesRouter.post('/branches', requirePermission('branches.manage'), branchesController.create);
branchesRouter.patch('/branches/:id', requirePermission('branches.manage'), branchesController.update);
