import fs from 'node:fs';
import path from 'node:path';
import type { FindingOwnerTeam, FindingTargetType, Prisma } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { logAction } from '../audit/audit.service.js';
import { notifyUsers } from '../notifications/notifications.service.js';
import { FINDING_UPLOAD_ROOT } from '../../middleware/upload.js';
import type {
  CreateFindingInput,
  UpdateFindingInput,
  SetFindingDeadlineInput,
  SubmitResponseInput,
  SubmitReviewInput,
  ListFindingsQuery,
  FindingTarget,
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

function scopeWhereForActor(actor: ActorContext): Prisma.FindingWhereInput {
  const ownedTeams: FindingOwnerTeam[] = [];
  if (actor.permissionKeys.includes('findings.view.audit')) ownedTeams.push('AUDIT');
  if (actor.permissionKeys.includes('findings.view.compliance')) ownedTeams.push('COMPLIANCE');
  if (ownedTeams.length > 0) return { ownerTeam: { in: ownedTeams } };
  return { assignees: { some: { userId: actor.id } } };
}

function hasBroadVisibility(finding: { ownerTeam: FindingOwnerTeam }, actor: ActorContext): boolean {
  if (actor.permissionKeys.includes('findings.view.audit') && finding.ownerTeam === 'AUDIT') return true;
  if (actor.permissionKeys.includes('findings.view.compliance') && finding.ownerTeam === 'COMPLIANCE') return true;
  return false;
}

function assertInScope(
  finding: { ownerTeam: FindingOwnerTeam; assignees: { user: { id: number } }[] },
  actor: ActorContext
): void {
  if (hasBroadVisibility(finding, actor)) return;
  if (finding.assignees.some((a) => a.user.id === actor.id)) return;
  throw new FindingServiceError('Finding not found', 404);
}

function toTargetDto(finding: { targetType: FindingTargetType; targetRefId: number | null; targetLabel: string }) {
  return { type: finding.targetType, refId: finding.targetRefId, label: finding.targetLabel };
}

const ELIGIBLE_TARGET_USER_WHERE = { status: 'ACTIVE' as const, role: { name: 'Users' } };

async function resolveTargetUsers(target: FindingTarget): Promise<{ userIds: number[]; label: string }> {
  if (target.type === 'USER') {
    if (target.refId === undefined) {
      throw new FindingServiceError('A specific person must be selected for this target type', 400);
    }
    const user = await prisma.user.findFirst({ where: { ...ELIGIBLE_TARGET_USER_WHERE, id: target.refId } });
    if (!user) throw new FindingServiceError('Selected person is not an eligible target', 400);
    return { userIds: [user.id], label: user.fullName };
  }

  if (target.type === 'DEPARTMENT') {
    if (target.refId === undefined) throw new FindingServiceError('A department must be selected', 400);
    const department = await prisma.department.findUniqueOrThrow({ where: { id: target.refId } });
    const users = await prisma.user.findMany({ where: { ...ELIGIBLE_TARGET_USER_WHERE, departmentId: target.refId } });
    return { userIds: users.map((u) => u.id), label: department.name };
  }

  if (target.type === 'BRANCH') {
    if (target.refId === undefined) throw new FindingServiceError('A branch must be selected', 400);
    const branch = await prisma.branch.findUniqueOrThrow({ where: { id: target.refId } });
    const users = await prisma.user.findMany({ where: { ...ELIGIBLE_TARGET_USER_WHERE, branchId: target.refId } });
    return { userIds: users.map((u) => u.id), label: branch.branchName };
  }

  if (target.type === 'POSITION') {
    if (target.refId === undefined) throw new FindingServiceError('A position must be selected', 400);
    const position = await prisma.position.findUniqueOrThrow({ where: { id: target.refId } });
    const users = await prisma.user.findMany({ where: { ...ELIGIBLE_TARGET_USER_WHERE, positionId: target.refId } });
    return { userIds: users.map((u) => u.id), label: position.name };
  }

  const users = await prisma.user.findMany({ where: ELIGIBLE_TARGET_USER_WHERE });
  return { userIds: users.map((u) => u.id), label: 'Entire Organization' };
}

async function recomputeFindingStatus(tx: Prisma.TransactionClient, findingId: number): Promise<void> {
  const assignees = await tx.findingAssignee.findMany({ where: { findingId }, select: { status: true } });
  const allVerified = assignees.every((a) => a.status === 'VERIFIED_COMPLIANCE');
  await tx.finding.update({
    where: { id: findingId },
    data: { status: allVerified ? 'VERIFIED_COMPLIANCE' : 'PENDING' },
  });
}

const findingAssigneeSelect = {
  id: true,
  status: true,
  user: { select: { id: true, fullName: true } },
  responses: {
    orderBy: { createdAt: 'asc' as const },
    select: {
      id: true,
      note: true,
      targetComplianceDate: true,
      responseStatus: true,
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

const findingSelect = {
  id: true,
  code: true,
  description: true,
  recommendation: true,
  deadline: true,
  ownerTeam: true,
  status: true,
  targetType: true,
  targetRefId: true,
  targetLabel: true,
  createdAt: true,
  updatedAt: true,
  branch: { select: { id: true, branchName: true } },
  policy: { select: { id: true, title: true } },
  assignedOfficer: { select: { id: true, fullName: true } },
  createdBy: { select: { id: true, fullName: true } },
  assignees: { orderBy: { createdAt: 'asc' as const }, select: findingAssigneeSelect },
} as const;

const findingListSelect = {
  id: true,
  code: true,
  description: true,
  recommendation: true,
  deadline: true,
  ownerTeam: true,
  status: true,
  targetType: true,
  targetRefId: true,
  targetLabel: true,
  createdAt: true,
  updatedAt: true,
  branch: { select: { id: true, branchName: true } },
  policy: { select: { id: true, title: true } },
  assignedOfficer: { select: { id: true, fullName: true } },
  createdBy: { select: { id: true, fullName: true } },
  assignees: { select: { status: true } },
} as const;

async function nextFindingCode(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `FND-${year}-`;
  const count = await prisma.finding.count({ where: { code: { startsWith: prefix } } });
  return `${prefix}${String(count + 1).padStart(4, '0')}`;
}

export async function listFindings(actorId: number, query: ListFindingsQuery) {
  const actor = await getActorContext(actorId);
  const findings = await prisma.finding.findMany({
    where: { ...scopeWhereForActor(actor), branchId: query.branchId, status: query.status },
    select: findingListSelect,
    orderBy: { createdAt: 'desc' },
  });
  return findings.map(({ targetType, targetRefId, targetLabel, assignees, ...rest }) => ({
    ...rest,
    target: toTargetDto({ targetType, targetRefId, targetLabel }),
    assigneeSummary: {
      total: assignees.length,
      verified: assignees.filter((a) => a.status === 'VERIFIED_COMPLIANCE').length,
    },
  }));
}

export async function getFinding(id: number, actorId: number) {
  const actor = await getActorContext(actorId);
  const finding = await prisma.finding.findUniqueOrThrow({ where: { id }, select: findingSelect });
  assertInScope(finding, actor);

  const { targetType, targetRefId, targetLabel, assignees, ...rest } = finding;
  const visibleAssignees = hasBroadVisibility(finding, actor)
    ? assignees
    : assignees.filter((a) => a.user.id === actor.id);

  return { ...rest, target: toTargetDto({ targetType, targetRefId, targetLabel }), assignees: visibleAssignees };
}

export async function createFinding(input: CreateFindingInput, actorId: number, ipAddress: string | null) {
  const actor = await getActorContext(actorId);
  // Internal control: an Audit or Compliance officer can only raise findings owned by
  // their own team and assigned to themselves — they cannot assign work to the other
  // team, or hand it off to a colleague, even though `findings.create` is shared by both
  // roles. Admin (and any future non-team-member role holding `findings.create`) is
  // unrestricted, since it isn't a member of either team to begin with.
  if (actor.roleName === 'Audit' || actor.roleName === 'Compliance') {
    const requiredTeam: FindingOwnerTeam = actor.roleName === 'Audit' ? 'AUDIT' : 'COMPLIANCE';
    if (input.ownerTeam !== requiredTeam || input.assignedOfficerId !== actorId) {
      throw new FindingServiceError(
        `${actor.roleName} officers can only create findings owned by their own team and assigned to themselves`,
        403
      );
    }
  }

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

  const { userIds, label } = await resolveTargetUsers(input.target);
  if (userIds.length === 0) {
    throw new FindingServiceError('No eligible people were found for this target', 400);
  }

  let branchId = input.branchId ?? null;
  if (input.target.type === 'BRANCH') {
    branchId = input.target.refId ?? null;
  } else if (input.target.type === 'USER' && branchId === null) {
    const targetUser = await prisma.user.findUniqueOrThrow({
      where: { id: userIds[0] },
      select: { branchId: true },
    });
    branchId = targetUser.branchId;
  }

  const code = await nextFindingCode();
  const finding = await prisma.$transaction(async (tx) => {
    const created = await tx.finding.create({
      data: {
        code,
        branchId,
        description: input.description,
        recommendation: input.recommendation ?? '',
        policyId: input.policyId,
        ownerTeam: input.ownerTeam,
        assignedOfficerId: input.assignedOfficerId,
        createdById: actorId,
        targetType: input.target.type,
        targetRefId: input.target.refId ?? null,
        targetLabel: label,
      },
    });
    await tx.findingAssignee.createMany({
      data: userIds.map((userId) => ({ findingId: created.id, userId })),
    });
    return created;
  });

  await logAction({
    userId: actorId,
    module: 'findings',
    action: 'CREATE',
    recordId: String(finding.id),
    description: `Created finding ${finding.code} targeting ${label} (${userIds.length} ${userIds.length === 1 ? 'person' : 'people'})`,
    newValue: finding,
    ipAddress,
  });

  // Deliberately bypasses assertInScope (unlike getFinding): the creator must always
  // see the finding they just made in full, even if their own role's broad-visibility
  // rule wouldn't otherwise cover this finding's ownerTeam (e.g. an Audit-role actor,
  // who holds `findings.create`, creating a Compliance-owned finding for someone else).
  const created = await prisma.finding.findUniqueOrThrow({ where: { id: finding.id }, select: findingSelect });
  const { targetType, targetRefId, targetLabel, assignees, ...rest } = created;
  return { ...rest, target: toTargetDto({ targetType, targetRefId, targetLabel }), assignees };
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

export async function setFindingDeadline(
  id: number,
  input: SetFindingDeadlineInput,
  actorId: number,
  ipAddress: string | null
) {
  const existing = await prisma.finding.findUniqueOrThrow({ where: { id } });
  const assignee = await prisma.findingAssignee.findUnique({
    where: { findingId_userId: { findingId: id, userId: actorId } },
  });
  if (!assignee) {
    throw new FindingServiceError('Only a targeted recipient can set the deadline', 403);
  }
  if (assignee.status !== 'PENDING') {
    throw new FindingServiceError('Deadline can only be set while your status is PENDING', 409);
  }

  const finding = await prisma.finding.update({ where: { id }, data: { deadline: input.deadline } });

  await logAction({
    userId: actorId,
    module: 'findings',
    action: 'DEADLINE_SET',
    recordId: String(id),
    description: `Set deadline for finding ${finding.code} to ${finding.deadline?.toISOString() ?? ''}`,
    oldValue: existing,
    newValue: finding,
    ipAddress,
  });

  await notifyUsers({
    userIds: [finding.assignedOfficerId].filter((userId) => userId !== actorId),
    type: 'FINDING_DEADLINE_SET',
    message: `Deadline for finding ${finding.code} was set to ${finding.deadline?.toLocaleDateString()}`,
    link: `/findings/${finding.id}`,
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
  const assignee = await prisma.findingAssignee.findUnique({
    where: { findingId_userId: { findingId, userId: actorId } },
  });
  if (!assignee) {
    throw new FindingServiceError('You are not a targeted recipient of this finding', 403);
  }
  if (assignee.status === 'VERIFIED_COMPLIANCE') {
    throw new FindingServiceError('This finding has already been verified compliant', 409);
  }
  if (input.status === 'COMPLIED' && assignee.status !== 'PENDING') {
    throw new FindingServiceError('You already have a compliance claim awaiting review', 409);
  }

  const response = await prisma.$transaction(async (tx) => {
    const created = await tx.findingResponse.create({
      data: {
        findingId,
        assigneeId: assignee.id,
        submittedById: actorId,
        note: input.note,
        responseStatus: input.status,
      },
    });
    if (input.status === 'COMPLIED') {
      await tx.findingAssignee.update({ where: { id: assignee.id }, data: { status: 'COMPLIED' } });
      await recomputeFindingStatus(tx, findingId);
    }
    return created;
  });

  await logAction({
    userId: actorId,
    module: 'findings',
    action: 'RESPONSE_SUBMIT',
    recordId: String(findingId),
    description: `Submitted a reply to finding ${finding.code}`,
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

  const assignee = await prisma.findingAssignee.findUnique({ where: { id: input.assigneeId } });
  if (!assignee || assignee.findingId !== findingId) {
    throw new FindingServiceError('That person is not a targeted recipient of this finding', 404);
  }
  if (assignee.status !== 'PENDING' && assignee.status !== 'COMPLIED') {
    throw new FindingServiceError('This person can only be reviewed while awaiting a verdict', 409);
  }

  const latestResponse = await prisma.findingResponse.findFirst({
    where: { assigneeId: assignee.id, responseStatus: 'COMPLIED' },
    orderBy: { createdAt: 'desc' },
    include: { review: true },
  });
  if (!latestResponse) {
    throw new FindingServiceError('This person has no reply to review yet', 409);
  }
  if (latestResponse.review) {
    throw new FindingServiceError('This reply has already been reviewed', 409);
  }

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
    await tx.findingAssignee.update({
      where: { id: assignee.id },
      data: { status: input.verdict === 'VERIFIED_COMPLIANCE' ? 'VERIFIED_COMPLIANCE' : 'PENDING' },
    });
    await recomputeFindingStatus(tx, findingId);
    return created;
  });

  await logAction({
    userId: actorId,
    module: 'findings',
    action: 'REVIEW',
    recordId: String(findingId),
    description: `Reviewed finding ${finding.code} for assignee ${assignee.id} as ${input.verdict}`,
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
