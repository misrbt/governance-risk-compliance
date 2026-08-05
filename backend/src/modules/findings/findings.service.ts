import fs from 'node:fs';
import path from 'node:path';
import type { FindingOwnerTeam } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { logAction } from '../audit/audit.service.js';
import { FINDING_UPLOAD_ROOT } from '../../middleware/upload.js';
import type {
  CreateFindingInput,
  UpdateFindingInput,
  SubmitResponseInput,
  SubmitReviewInput,
  ListFindingsQuery,
} from './findings.schema.js';

export class FindingServiceError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const OWNER_TEAM_ROLE_NAME: Record<FindingOwnerTeam, string> = {
  AUDIT: 'Audit',
  COMPLIANCE: 'Compliance',
};

interface ActorContext {
  id: number;
  roleName: string;
  permissionKeys: string[];
}

async function getActorContext(actorId: number): Promise<ActorContext> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: actorId },
    select: {
      id: true,
      role: {
        select: {
          name: true,
          rolePermissions: { select: { permission: { select: { key: true } } } },
        },
      },
    },
  });
  return {
    id: user.id,
    roleName: user.role.name,
    permissionKeys: user.role.rolePermissions.map((rp) => rp.permission.key),
  };
}

function scopeWhereForActor(actor: ActorContext) {
  if (actor.permissionKeys.includes('findings.view.compliance')) return {};
  if (actor.permissionKeys.includes('findings.view.audit')) return { ownerTeam: 'AUDIT' as const };
  return { personnelId: actor.id };
}

function assertInScope(
  finding: { ownerTeam: FindingOwnerTeam; personnelId: number },
  actor: ActorContext
): void {
  if (actor.permissionKeys.includes('findings.view.compliance')) return;
  if (actor.permissionKeys.includes('findings.view.audit')) {
    if (finding.ownerTeam === 'AUDIT') return;
    throw new FindingServiceError('Finding not found', 404);
  }
  if (finding.personnelId === actor.id) return;
  throw new FindingServiceError('Finding not found', 404);
}

const findingSelect = {
  id: true,
  code: true,
  description: true,
  recommendation: true,
  deadline: true,
  ownerTeam: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  branch: { select: { id: true, branchName: true } },
  personnelId: true,
  personnel: { select: { id: true, fullName: true } },
  policy: { select: { id: true, title: true } },
  assignedOfficer: { select: { id: true, fullName: true } },
  createdBy: { select: { id: true, fullName: true } },
  responses: {
    orderBy: { createdAt: 'asc' as const },
    select: {
      id: true,
      note: true,
      targetComplianceDate: true,
      complianceStatus: true,
      createdAt: true,
      submittedBy: { select: { id: true, fullName: true } },
      attachments: {
        select: { id: true, fileName: true, fileSize: true, mimeType: true, uploadedAt: true },
      },
      review: {
        select: {
          id: true,
          verdict: true,
          note: true,
          createdAt: true,
          reviewedBy: { select: { id: true, fullName: true } },
        },
      },
    },
  },
} as const;

const findingListSelect = {
  id: true,
  code: true,
  description: true,
  recommendation: true,
  deadline: true,
  ownerTeam: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  branch: { select: { id: true, branchName: true } },
  personnelId: true,
  personnel: { select: { id: true, fullName: true } },
  policy: { select: { id: true, title: true } },
  assignedOfficer: { select: { id: true, fullName: true } },
  createdBy: { select: { id: true, fullName: true } },
} as const;

async function nextFindingCode(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `FND-${year}-`;
  const count = await prisma.finding.count({ where: { code: { startsWith: prefix } } });
  return `${prefix}${String(count + 1).padStart(4, '0')}`;
}

export async function listFindings(actorId: number, query: ListFindingsQuery) {
  const actor = await getActorContext(actorId);
  return prisma.finding.findMany({
    where: { ...scopeWhereForActor(actor), branchId: query.branchId, status: query.status },
    select: findingListSelect,
    orderBy: { createdAt: 'desc' },
  });
}

export async function getFinding(id: number, actorId: number) {
  const actor = await getActorContext(actorId);
  const finding = await prisma.finding.findUniqueOrThrow({ where: { id }, select: findingSelect });
  assertInScope(finding, actor);
  return finding;
}

export async function createFinding(input: CreateFindingInput, actorId: number, ipAddress: string | null) {
  const assignedOfficer = await prisma.user.findUniqueOrThrow({
    where: { id: input.assignedOfficerId },
    select: { role: { select: { name: true } } },
  });
  if (assignedOfficer.role.name !== OWNER_TEAM_ROLE_NAME[input.ownerTeam]) {
    throw new FindingServiceError(
      `Assigned officer must hold the ${OWNER_TEAM_ROLE_NAME[input.ownerTeam]} role`,
      400
    );
  }

  const code = await nextFindingCode();
  const finding = await prisma.finding.create({
    data: {
      code,
      branchId: input.branchId,
      personnelId: input.personnelId,
      description: input.description,
      recommendation: input.recommendation,
      deadline: input.deadline,
      policyId: input.policyId ?? null,
      ownerTeam: input.ownerTeam,
      assignedOfficerId: input.assignedOfficerId,
      createdById: actorId,
    },
  });

  await logAction({
    userId: actorId,
    module: 'findings',
    action: 'CREATE',
    recordId: String(finding.id),
    description: `Created finding ${finding.code}`,
    newValue: finding,
    ipAddress,
  });

  return prisma.finding.findUniqueOrThrow({ where: { id: finding.id }, select: findingSelect });
}

export async function updateFinding(
  id: number,
  input: UpdateFindingInput,
  actorId: number,
  ipAddress: string | null
) {
  const existing = await prisma.finding.findUniqueOrThrow({ where: { id } });
  if (existing.assignedOfficerId !== actorId) {
    throw new FindingServiceError('Only the assigned officer can edit this finding', 403);
  }
  if (existing.status !== 'PENDING') {
    throw new FindingServiceError('Finding can only be edited while status is PENDING', 409);
  }

  const finding = await prisma.finding.update({
    where: { id },
    data: {
      description: input.description,
      recommendation: input.recommendation,
      deadline: input.deadline,
      policyId: input.policyId,
    },
  });

  await logAction({
    userId: actorId,
    module: 'findings',
    action: 'UPDATE',
    recordId: String(id),
    description: `Updated finding ${finding.code}`,
    oldValue: existing,
    newValue: finding,
    ipAddress,
  });

  return getFinding(id, actorId);
}

export async function submitResponse(
  findingId: number,
  input: SubmitResponseInput,
  actorId: number,
  ipAddress: string | null
) {
  const finding = await prisma.finding.findUniqueOrThrow({ where: { id: findingId } });
  if (finding.personnelId !== actorId) {
    throw new FindingServiceError('Only the concerned personnel can reply to this finding', 403);
  }
  if (finding.status !== 'PENDING') {
    throw new FindingServiceError('A reply can only be submitted while status is PENDING', 409);
  }

  const response = await prisma.$transaction(async (tx) => {
    const created = await tx.findingResponse.create({
      data: {
        findingId,
        submittedById: actorId,
        note: input.note,
        targetComplianceDate: input.targetComplianceDate,
        complianceStatus: input.complianceStatus,
      },
    });
    if (input.complianceStatus === 'COMPLIED') {
      await tx.finding.update({ where: { id: findingId }, data: { status: 'COMPLIED' } });
    }
    return created;
  });

  await logAction({
    userId: actorId,
    module: 'findings',
    action: 'RESPONSE_SUBMIT',
    recordId: String(findingId),
    description: `Submitted a ${input.complianceStatus} reply to finding ${finding.code}`,
    newValue: response,
    ipAddress,
  });

  return response;
}

interface UploadedFile {
  originalname: string;
  filename: string;
  size: number;
  mimetype: string;
}

export async function addResponseAttachment(
  findingId: number,
  responseId: number,
  file: UploadedFile,
  actorId: number,
  ipAddress: string | null
) {
  const uploadedFilePath = path.join(FINDING_UPLOAD_ROOT, String(findingId), String(responseId), file.filename);
  const response = await prisma.findingResponse.findUniqueOrThrow({ where: { id: responseId } });
  if (response.findingId !== findingId) {
    fs.unlinkSync(uploadedFilePath);
    throw new FindingServiceError('Response does not belong to this finding', 404);
  }
  if (response.submittedById !== actorId) {
    fs.unlinkSync(uploadedFilePath);
    throw new FindingServiceError('Only the reply author can attach files to it', 403);
  }

  const attachment = await prisma.findingResponseAttachment.create({
    data: {
      responseId,
      fileName: file.originalname,
      fileUrl: path.join(String(findingId), String(responseId), file.filename),
      fileSize: file.size,
      mimeType: file.mimetype,
    },
  });

  await logAction({
    userId: actorId,
    module: 'findings',
    action: 'RESPONSE_ATTACHMENT_UPLOAD',
    recordId: String(findingId),
    description: `Uploaded attachment "${file.originalname}" to a reply on finding ${findingId}`,
    ipAddress,
  });

  return attachment;
}

export async function getResponseAttachmentForDownload(
  findingId: number,
  responseId: number,
  attachmentId: number
) {
  const [response, attachment] = await Promise.all([
    prisma.findingResponse.findUniqueOrThrow({ where: { id: responseId } }),
    prisma.findingResponseAttachment.findUniqueOrThrow({ where: { id: attachmentId } }),
  ]);
  if (response.findingId !== findingId || attachment.responseId !== responseId) {
    throw new FindingServiceError('Attachment does not belong to this finding', 404);
  }

  const absolutePath = path.join(FINDING_UPLOAD_ROOT, attachment.fileUrl);
  if (!fs.existsSync(absolutePath)) {
    throw new FindingServiceError('Attachment file is missing on disk', 404);
  }

  return { attachment, absolutePath };
}

export async function submitReview(
  findingId: number,
  input: SubmitReviewInput,
  actorId: number,
  ipAddress: string | null
) {
  const actor = await getActorContext(actorId);
  const finding = await prisma.finding.findUniqueOrThrow({ where: { id: findingId } });
  if (actor.roleName !== OWNER_TEAM_ROLE_NAME[finding.ownerTeam]) {
    throw new FindingServiceError('Only an officer on the owning team can review this finding', 403);
  }
  if (finding.status !== 'COMPLIED') {
    throw new FindingServiceError('A finding can only be reviewed while status is COMPLIED', 409);
  }

  const latestResponse = await prisma.findingResponse.findFirstOrThrow({
    where: { findingId },
    orderBy: { createdAt: 'desc' },
  });

  const review = await prisma.$transaction(async (tx) => {
    const created = await tx.findingReview.create({
      data: {
        findingId,
        findingResponseId: latestResponse.id,
        reviewedById: actorId,
        verdict: input.verdict,
        note: input.note,
      },
    });
    await tx.finding.update({
      where: { id: findingId },
      data: { status: input.verdict === 'VERIFIED_COMPLIANCE' ? 'VERIFIED_COMPLIANCE' : 'PENDING' },
    });
    return created;
  });

  await logAction({
    userId: actorId,
    module: 'findings',
    action: 'REVIEW',
    recordId: String(findingId),
    description: `Reviewed finding ${finding.code} as ${input.verdict}`,
    newValue: review,
    ipAddress,
  });

  return review;
}

const personnelLookupSelect = {
  id: true,
  fullName: true,
  branch: { select: { id: true, branchName: true } },
} as const;

export function lookupPersonnel(branchId?: number) {
  return prisma.user.findMany({
    where: { status: 'ACTIVE', role: { name: 'Users' }, branchId },
    select: personnelLookupSelect,
    orderBy: { fullName: 'asc' },
  });
}

export function lookupOfficers(team: FindingOwnerTeam) {
  return prisma.user.findMany({
    where: { status: 'ACTIVE', role: { name: OWNER_TEAM_ROLE_NAME[team] } },
    select: { id: true, fullName: true },
    orderBy: { fullName: 'asc' },
  });
}
