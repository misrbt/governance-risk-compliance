import { Router } from 'express';
import { verifyJwt } from '../../middleware/auth.js';
import { requirePermission } from '../../middleware/requirePermission.js';
import { uploadPolicyAttachment, uploadPolicyDescriptionImage } from '../../middleware/upload.js';
import * as policiesController from './policies.controller.js';

export const policiesRouter = Router();

policiesRouter.use(verifyJwt);

policiesRouter.get('/policies', requirePermission('policies.view'), policiesController.list);
policiesRouter.get('/policies/:id', requirePermission('policies.view'), policiesController.getOne);
policiesRouter.post('/policies', requirePermission('policies.create'), policiesController.create);
policiesRouter.patch('/policies/:id', requirePermission('policies.edit'), policiesController.update);
policiesRouter.post(
  '/policies/:id/publish',
  requirePermission('policies.publish'),
  policiesController.publish
);
policiesRouter.post(
  '/policies/:id/new-version',
  requirePermission('policies.edit'),
  policiesController.createNewVersion
);
policiesRouter.delete('/policies/:id', requirePermission('policies.delete'), policiesController.remove);
policiesRouter.post(
  '/policies/:id/acknowledge',
  requirePermission('policies.acknowledge'),
  policiesController.acknowledge
);
policiesRouter.get(
  '/policies/:id/acknowledgements',
  requirePermission('policies.view'),
  policiesController.acknowledgementStatus
);

policiesRouter.post(
  '/policies/:id/attachments',
  requirePermission('policies.upload_document'),
  uploadPolicyAttachment.single('file'),
  policiesController.uploadAttachment
);
policiesRouter.delete(
  '/policies/:id/attachments/:attachmentId',
  requirePermission('policies.upload_document'),
  policiesController.deleteAttachment
);
policiesRouter.get(
  '/policies/:id/attachments/:attachmentId/download',
  requirePermission('policies.view'),
  policiesController.downloadAttachment
);

policiesRouter.post(
  '/policies/:id/description-image',
  requirePermission('policies.upload_document'),
  uploadPolicyDescriptionImage.single('image'),
  policiesController.uploadDescriptionImage
);
policiesRouter.delete(
  '/policies/:id/description-image',
  requirePermission('policies.upload_document'),
  policiesController.deleteDescriptionImage
);
policiesRouter.get(
  '/policies/:id/description-image',
  requirePermission('policies.view'),
  policiesController.downloadDescriptionImage
);
