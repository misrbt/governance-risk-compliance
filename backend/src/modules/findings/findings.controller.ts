import fs from 'node:fs';
import type { Response } from 'express';
import contentDisposition from 'content-disposition';
import { getAuthUserId, type AuthenticatedRequest } from '../../middleware/auth.js';
import {
  createFindingSchema,
  updateFindingSchema,
  setFindingDeadlineSchema,
  submitResponseSchema,
  submitReviewSchema,
  listFindingsQuerySchema,
  lookupPersonnelQuerySchema,
  lookupOfficersQuerySchema,
} from './findings.schema.js';
import * as findingsService from './findings.service.js';

function handleServiceError(err: unknown, res: Response): boolean {
  if (err instanceof findingsService.FindingServiceError) {
    res.status(err.status).json({ error: err.message });
    return true;
  }
  return false;
}

export async function list(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = listFindingsQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid query parameters' });
    return;
  }
  res.status(200).json(await findingsService.listFindings(getAuthUserId(req), parsed.data));
}

export async function getOne(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    res.status(200).json(await findingsService.getFinding(Number(req.params.id), getAuthUserId(req)));
  } catch (err) {
    if (handleServiceError(err, res)) return;
    throw err;
  }
}

export async function create(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = createFindingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request body' });
    return;
  }
  try {
    const finding = await findingsService.createFinding(parsed.data, getAuthUserId(req), req.ip ?? null);
    res.status(201).json(finding);
  } catch (err) {
    if (handleServiceError(err, res)) return;
    throw err;
  }
}

export async function update(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = updateFindingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request body' });
    return;
  }
  try {
    const finding = await findingsService.updateFinding(
      Number(req.params.id),
      parsed.data,
      getAuthUserId(req),
      req.ip ?? null
    );
    res.status(200).json(finding);
  } catch (err) {
    if (handleServiceError(err, res)) return;
    throw err;
  }
}

export async function setDeadline(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = setFindingDeadlineSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request body' });
    return;
  }
  try {
    const finding = await findingsService.setFindingDeadline(
      Number(req.params.id),
      parsed.data,
      getAuthUserId(req),
      req.ip ?? null
    );
    res.status(200).json(finding);
  } catch (err) {
    if (handleServiceError(err, res)) return;
    throw err;
  }
}

export async function submitResponse(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = submitResponseSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request body' });
    return;
  }
  try {
    const response = await findingsService.submitResponse(
      Number(req.params.id),
      parsed.data,
      getAuthUserId(req),
      req.ip ?? null
    );
    res.status(201).json(response);
  } catch (err) {
    if (handleServiceError(err, res)) return;
    throw err;
  }
}

export async function uploadResponseAttachment(req: AuthenticatedRequest, res: Response): Promise<void> {
  const file = req.file;
  if (!file) {
    res.status(400).json({ error: 'No file uploaded' });
    return;
  }
  try {
    const attachment = await findingsService.addResponseAttachment(
      Number(req.params.id),
      Number(req.params.responseId),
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

export async function downloadResponseAttachment(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    // Deviation from brief (task-4-brief.md Step 1): findings visibility is actor-scoped
    // (see findings.service.ts's scopeWhereForActor/assertInScope), not a flat permission.
    // getFinding() enforces that scope and throws a 404 FindingServiceError if the actor
    // can't see this finding, closing an IDOR gap where any authenticated user could
    // otherwise download any finding's response attachment by guessing numeric IDs.
    await findingsService.getFinding(Number(req.params.id), getAuthUserId(req));

    const { attachment, absolutePath } = await findingsService.getResponseAttachmentForDownload(
      Number(req.params.id),
      Number(req.params.responseId),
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

export async function submitReview(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = submitReviewSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request body' });
    return;
  }
  try {
    const review = await findingsService.submitReview(
      Number(req.params.id),
      parsed.data,
      getAuthUserId(req),
      req.ip ?? null
    );
    res.status(201).json(review);
  } catch (err) {
    if (handleServiceError(err, res)) return;
    throw err;
  }
}

export async function lookupPersonnel(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = lookupPersonnelQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid query parameters' });
    return;
  }
  res.status(200).json(await findingsService.lookupPersonnel(parsed.data.branchId));
}

export async function lookupOfficers(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = lookupOfficersQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid query parameters' });
    return;
  }
  res.status(200).json(await findingsService.lookupOfficers(parsed.data.team));
}
