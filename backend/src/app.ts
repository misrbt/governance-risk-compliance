import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { healthRouter } from './modules/health/health.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { usersRouter } from './modules/users/users.routes.js';
import { departmentsRouter } from './modules/departments/departments.routes.js';
import { branchesRouter } from './modules/branches/branches.routes.js';
import { rolesRouter } from './modules/roles/roles.routes.js';
import { auditRouter } from './modules/audit/audit.routes.js';
import { policiesRouter } from './modules/policies/policies.routes.js';
import { positionsRouter } from './modules/positions/positions.routes.js';
import { findingsRouter } from './modules/findings/findings.routes.js';
import { notificationsRouter } from './modules/notifications/notifications.routes.js';
import { errorHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: process.env.CORS_ORIGIN?.split(',') ?? ['http://localhost:5173'],
      credentials: true,
    })
  );
  app.use(compression());
  app.use(morgan('dev'));
  app.use(express.json());
  app.use(cookieParser());

  app.use('/api', healthRouter);
  app.use('/api', authRouter);
  app.use('/api', usersRouter);
  app.use('/api', departmentsRouter);
  app.use('/api', branchesRouter);
  app.use('/api', rolesRouter);
  app.use('/api', auditRouter);
  app.use('/api', policiesRouter);
  app.use('/api', positionsRouter);
  app.use('/api', findingsRouter);
  app.use('/api', notificationsRouter);

  app.use(errorHandler);

  return app;
}
