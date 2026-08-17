import { Router } from 'express';
import { verifyJwt } from '../../middleware/auth.js';
import { requirePermission } from '../../middleware/requirePermission.js';
import { requireActiveUser } from '../../middleware/requireActiveUser.js';
import { uploadFindingAttachment } from '../../middleware/upload.js';
import * as findingsController from './findings.controller.js';

export const findingsRouter = Router();

findingsRouter.use(verifyJwt, requireActiveUser);

findingsRouter.get(
  '/findings/lookup/personnel',
  requirePermission('findings.create'),
  findingsController.lookupPersonnel
);
findingsRouter.get(
  '/findings/lookup/officers',
  requirePermission('findings.create'),
  findingsController.lookupOfficers
);

findingsRouter.get('/findings', findingsController.list);
findingsRouter.get('/findings/:id', findingsController.getOne);
findingsRouter.post('/findings', requirePermission('findings.create'), findingsController.create);
findingsRouter.patch('/findings/:id', requirePermission('findings.edit_own'), findingsController.update);
findingsRouter.patch(
  '/findings/:id/deadline',
  requirePermission('findings.submit_response'),
  findingsController.setDeadline
);

findingsRouter.post(
  '/findings/:id/responses',
  requirePermission('findings.submit_response'),
  findingsController.submitResponse
);
findingsRouter.post(
  '/findings/:id/responses/:responseId/attachments',
  requirePermission('findings.submit_response'),
  uploadFindingAttachment.single('file'),
  findingsController.uploadResponseAttachment
);
findingsRouter.get(
  '/findings/:id/responses/:responseId/attachments/:attachmentId/download',
  findingsController.downloadResponseAttachment
);

findingsRouter.post(
  '/findings/:id/reviews',
  requirePermission('findings.verify'),
  findingsController.submitReview
);
