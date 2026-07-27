import { Router } from 'express';
import { verifyJwt } from '../../middleware/auth.js';
import { requirePermission } from '../../middleware/requirePermission.js';
import * as departmentsController from './departments.controller.js';

export const departmentsRouter = Router();

departmentsRouter.use(verifyJwt);

departmentsRouter.get('/departments', departmentsController.list);
departmentsRouter.post('/departments', requirePermission('users.manage'), departmentsController.create);
departmentsRouter.patch('/departments/:id', requirePermission('users.manage'), departmentsController.update);
