import { Router } from 'express';
import { verifyJwt } from '../../middleware/auth.js';
import { requirePermission } from '../../middleware/requirePermission.js';
import * as usersController from './users.controller.js';

export const usersRouter = Router();

usersRouter.use(verifyJwt);

usersRouter.get('/users', requirePermission('users.manage'), usersController.list);
usersRouter.post('/users', requirePermission('users.manage'), usersController.create);
usersRouter.get('/users/:id', requirePermission('users.manage'), usersController.getOne);
usersRouter.patch('/users/:id', requirePermission('users.manage'), usersController.update);
usersRouter.patch('/users/:id/status', requirePermission('users.manage'), usersController.updateStatus);
