import fs from 'node:fs';
import type { Response } from 'express';
import contentDisposition from 'content-disposition';
import { getAuthUserId, type AuthenticatedRequest } from '../../middleware/auth.js';
import { createPolicySchema, updatePolicySchema } from './policies.schema.js';
import * as policiesService from './policies.service.js';

function handleServiceError(err: unknown, res: Response): boolean {
  if (err instanceof policiesService.PolicyServiceError) {
    res.status(err.status).json({ error: err.message });
    return true;
  }
  return false;
}

export async function list(req: AuthenticatedRequest, res: Response): Promise<void> {
  res.status(200).json(await policiesService.listPolicies(getAuthUserId(req)));
}

export async function getOne(req: AuthenticatedRequest, res: Response): Promise<void> {
  res.status(200).json(await policiesService.getPolicy(Number(req.params.id), getAuthUserId(req)));
}

export async function create(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = createPolicySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request body' });
    return;
  }
  try {
    const policy = await policiesService.createPolicy(parsed.data, getAuthUserId(req), req.ip ?? null);
    res.status(201).json(policy);
  } catch (err) {
    if (handleServiceError(err, res)) return;
    throw err;
  }
}

export async function update(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = updatePolicySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request body' });
    return;
  }
  try {
    const policy = await policiesService.updatePolicy(
      Number(req.params.id),
      parsed.data,
      getAuthUserId(req),
      req.ip ?? null
    );
    res.status(200).json(policy);
  } catch (err) {
    if (handleServiceError(err, res)) return;
    throw err;
  }
}

export async function publish(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const policy = await policiesService.publishPolicy(
      Number(req.params.id),
      getAuthUserId(req),
      req.ip ?? null
    );
    res.status(200).json(policy);
  } catch (err) {
    if (handleServiceError(err, res)) return;
    throw err;
  }
}

export async function createNewVersion(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const policy = await policiesService.createNewVersion(
      Number(req.params.id),
      getAuthUserId(req),
      req.ip ?? null
    );
    res.status(201).json(policy);
  } catch (err) {
    if (handleServiceError(err, res)) return;
    throw err;
  }
}

export async function remove(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    await policiesService.deletePolicy(Number(req.params.id), getAuthUserId(req), req.ip ?? null);
    res.status(204).send();
  } catch (err) {
    if (handleServiceError(err, res)) return;
    throw err;
  }
}

export async function acknowledge(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const acknowledgement = await policiesService.acknowledgePolicy(
      Number(req.params.id),
      getAuthUserId(req),
      req.ip ?? null
    );
    res.status(200).json(acknowledgement);
  } catch (err) {
    if (handleServiceError(err, res)) return;
    throw err;
  }
}

export async function acknowledgementStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
  res.status(200).json(await policiesService.getAcknowledgementStatus(Number(req.params.id)));
}

export async function uploadAttachment(req: AuthenticatedRequest, res: Response): Promise<void> {
  const file = req.file;
  if (!file) {
    res.status(400).json({ error: 'No file uploaded' });
    return;
  }
  try {
    const attachment = await policiesService.addAttachment(
      Number(req.params.id),
      file,
      getAuthUserId(req),
      req.ip ?? null
    );
    res.status(201).json(attachment);
  } catch (err) {
    if (handleServiceError(err, res)) return;
    throw err;
  }
}

export async function deleteAttachment(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    await policiesService.removeAttachment(
      Number(req.params.id),
      Number(req.params.attachmentId),
      getAuthUserId(req),
      req.ip ?? null
    );
    res.status(204).send();
  } catch (err) {
    if (handleServiceError(err, res)) return;
    throw err;
  }
}

export async function uploadDescriptionImage(req: AuthenticatedRequest, res: Response): Promise<void> {
  const file = req.file;
  if (!file) {
    res.status(400).json({ error: 'No image uploaded' });
    return;
  }
  try {
    const result = await policiesService.setDescriptionImage(
      Number(req.params.id),
      file,
      getAuthUserId(req),
      req.ip ?? null
    );
    res.status(201).json(result);
  } catch (err) {
    if (handleServiceError(err, res)) return;
    throw err;
  }
}

export async function deleteDescriptionImage(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    await policiesService.removeDescriptionImage(Number(req.params.id), getAuthUserId(req), req.ip ?? null);
    res.status(204).send();
  } catch (err) {
    if (handleServiceError(err, res)) return;
    throw err;
  }
}

export async function downloadDescriptionImage(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const { absolutePath, mimeType } = await policiesService.getDescriptionImageForServe(Number(req.params.id));
    res.setHeader('Content-Type', mimeType ?? 'application/octet-stream');
    const stream = fs.createReadStream(absolutePath);
    stream.on('error', (err) => {
      res.status(500).json({ error: err.message });
    });
    stream.pipe(res);
  } catch (err) {
    if (handleServiceError(err, res)) return;
    throw err;
  }
}

export async function downloadAttachment(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const { attachment, absolutePath } = await policiesService.getAttachmentForDownload(
      Number(req.params.id),
      Number(req.params.attachmentId)
    );
    res.setHeader('Content-Disposition', contentDisposition(attachment.fileName));
    res.setHeader('Content-Type', attachment.mimeType ?? 'application/octet-stream');
    const stream = fs.createReadStream(absolutePath);
    stream.on('error', (err) => {
      res.status(500).json({ error: err.message });
    });
    stream.pipe(res);
  } catch (err) {
    if (handleServiceError(err, res)) return;
    throw err;
  }
}
