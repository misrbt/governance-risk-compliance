import { Router } from 'express';
import { verifyJwt } from '../../middleware/auth.js';
import { requirePermission } from '../../middleware/requirePermission.js';
import * as usersController from './users.controller.js';

export const usersRouter = Router();

usersRouter.use(verifyJwt, requirePermission('users.manage'));

usersRouter.get('/users', usersController.list);
usersRouter.post('/users', usersController.create);
usersRouter.get('/users/:id', usersController.getOne);
usersRouter.patch('/users/:id', usersController.update);
usersRouter.patch('/users/:id/status', usersController.updateStatus);
