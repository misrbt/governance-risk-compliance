import { Router } from 'express';
import { verifyJwt } from '../../middleware/auth.js';
import { requireActiveUser } from '../../middleware/requireActiveUser.js';
import * as notificationsController from './notifications.controller.js';

export const notificationsRouter = Router();

notificationsRouter.use(verifyJwt, requireActiveUser);

notificationsRouter.get('/notifications', notificationsController.list);
notificationsRouter.post('/notifications/:id/read', notificationsController.markRead);
notificationsRouter.post('/notifications/read-all', notificationsController.markAllRead);
