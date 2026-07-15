import { Router } from 'express';
import { verifyJwt } from '../../middleware/auth.js';
import * as authController from './auth.controller.js';

export const authRouter = Router();

authRouter.post('/auth/login', authController.login);
authRouter.post('/auth/logout', authController.logout);
authRouter.get('/auth/me', verifyJwt, authController.me);
authRouter.post('/auth/change-password', verifyJwt, authController.changePassword);
