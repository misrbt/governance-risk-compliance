import fs from 'node:fs';
import path from 'node:path';
import { prisma } from '../../db/prisma.js';
import { logAction } from '../audit/audit.service.js';
import { POLICY_UPLOAD_ROOT } from '../../middleware/upload.js';
import type { CreatePolicyInput, UpdatePolicyInput } from './policies.schema.js';

export class PolicyServiceError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function policySelectForActor(actorId: number) {
  return {
    id: true,
    title: true,
    description: true,
    type: true,
    category: true,
    memoNumber: true,
    memoDate: true,
    publishDate: true,
    descriptionImageUrl: true,
    version: true,
    groupId: true,
    status: true,
    targetScope: true,
    publishedAt: true,
    createdAt: true,
    updatedAt: true,
    createdBy: { select: { id: true, fullName: true } },
    targets: {
      select: {
        id: true,
        department: { select: { id: true, name: true } },
        branch: { select: { id: true, branchName: true } },
      },
    },
    attachments: {
      select: { id: true, fileName: true, fileSize: true, mimeType: true, uploadedAt: true },
    },
    acknowledgements: { where: { userId: actorId }, select: { acknowledgedAt: true } },
    _count: { select: { acknowledgements: true } },
  } as const;
}

interface ActorScope {
  departmentId: number;
  branchId: number | null;
}

function isTargetedAtActor(
  policy: { targetScope: 'ALL' | 'SPECIFIC'; targets: { department: { id: number } | null; branch: { id: number } | null }[] },
  actor: ActorScope
): boolean {
  if (policy.targetScope === 'ALL') return true;
  return policy.targets.some(
    (t) =>
      (t.department !== null && t.department.id === actor.departmentId) ||
      (t.branch !== null && actor.branchId !== null && t.branch.id === actor.branchId)
  );
}

function withComputedFields<
  T extends {
    status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
    targetScope: 'ALL' | 'SPECIFIC';
    targets: { department: { id: number } | null; branch: { id: number } | null }[];
    acknowledgements: { acknowledgedAt: Date }[];
  },
>(policy: T, actor: ActorScope) {
  const { acknowledgements, ...rest } = policy;
  const myAcknowledgedAt = acknowledgements[0]?.acknowledgedAt ?? null;
  const isTargeted = isTargetedAtActor(policy, actor);

  return {
    ...rest,
    myAcknowledgedAt,
    needsMyAcknowledgement: policy.status === 'PUBLISHED' && isTargeted && myAcknowledgedAt === null,
  };
}

function getActorScope(actorId: number) {
  return prisma.user.findUniqueOrThrow({ where: { id: actorId }, select: { departmentId: true, branchId: true } });
}

async function replaceTargets(
  policyId: number,
  targetScope: 'ALL' | 'SPECIFIC',
  departmentIds: number[] | undefined,
  branchIds: number[] | undefined
): Promise<void> {
  await prisma.policyTarget.deleteMany({ where: { policyId } });
  if (targetScope !== 'SPECIFIC') return;

  const rows = [
    ...(departmentIds ?? []).map((departmentId) => ({ policyId, departmentId })),
    ...(branchIds ?? []).map((branchId) => ({ policyId, branchId })),
  ];
  if (rows.length > 0) {
    await prisma.policyTarget.createMany({ data: rows });
  }
}

export async function listPolicies(actorId: number) {
  const [actor, policies] = await Promise.all([
    getActorScope(actorId),
    prisma.policy.findMany({
      select: policySelectForActor(actorId),
      orderBy: [{ groupId: 'desc' }, { version: 'desc' }],
    }),
  ]);

  return policies.map((policy) => withComputedFields(policy, actor));
}

export async function getPolicy(id: number, actorId: number) {
  const [actor, policy] = await Promise.all([
    getActorScope(actorId),
    prisma.policy.findUniqueOrThrow({ where: { id }, select: policySelectForActor(actorId) }),
  ]);

  return withComputedFields(policy, actor);
}

export async function createPolicy(
  input: CreatePolicyInput,
  actorId: number,
  ipAddress: string | null
) {
  const policy = await prisma.$transaction(async (tx) => {
    const created = await tx.policy.create({
      data: {
        title: input.title,
        description: input.description ?? null,
        type: input.type,
        category: input.category,
        memoNumber: input.memoNumber,
        memoDate: input.memoDate,
        publishDate: input.publishDate,
        targetScope: input.targetScope,
        createdById: actorId,
        groupId: 0,
      },
    });
    return tx.policy.update({ where: { id: created.id }, data: { groupId: created.id } });
  });

  await replaceTargets(policy.id, input.targetScope, input.targetDepartmentIds, input.targetBranchIds);

  await logAction({
    userId: actorId,
    module: 'policies',
    action: 'CREATE',
    recordId: String(policy.id),
    description: `Created draft policy "${policy.title}"`,
    newValue: policy,
    ipAddress,
  });

  return getPolicy(policy.id, actorId);
}

export async function updatePolicy(
  id: number,
  input: UpdatePolicyInput,
  actorId: number,
  ipAddress: string | null
) {
  const existing = await prisma.policy.findUniqueOrThrow({ where: { id } });
  if (existing.status !== 'DRAFT') {
    throw new PolicyServiceError('Only draft policies can be edited', 409);
  }

  const policy = await prisma.policy.update({
    where: { id },
    data: {
      title: input.title,
      description: input.description,
      type: input.type,
      category: input.category,
      memoNumber: input.memoNumber,
      memoDate: input.memoDate,
      publishDate: input.publishDate,
      targetScope: input.targetScope,
    },
  });

  if (
    input.targetScope !== undefined ||
    input.targetDepartmentIds !== undefined ||
    input.targetBranchIds !== undefined
  ) {
    await replaceTargets(id, policy.targetScope, input.targetDepartmentIds, input.targetBranchIds);
  }

  await logAction({
    userId: actorId,
    module: 'policies',
    action: 'UPDATE',
    recordId: String(id),
    description: `Updated draft policy "${policy.title}"`,
    oldValue: existing,
    newValue: policy,
    ipAddress,
  });

  return getPolicy(id, actorId);
}

export async function publishPolicy(id: number, actorId: number, ipAddress: string | null) {
  const existing = await prisma.policy.findUniqueOrThrow({ where: { id } });
  if (existing.status !== 'DRAFT') {
    throw new PolicyServiceError('Only draft policies can be published', 409);
  }

  const policy = await prisma.$transaction(async (tx) => {
    const published = await tx.policy.update({
      where: { id },
      data: { status: 'PUBLISHED', publishedAt: new Date() },
    });

    await tx.policy.updateMany({
      where: { groupId: published.groupId, id: { not: published.id }, status: 'PUBLISHED' },
      data: { status: 'ARCHIVED' },
    });

    return published;
  });

  await logAction({
    userId: actorId,
    module: 'policies',
    action: 'PUBLISH',
    recordId: String(id),
    description: `Published policy "${policy.title}" (v${policy.version})`,
    oldValue: existing,
    newValue: policy,
    ipAddress,
  });

  return getPolicy(id, actorId);
}

export async function createNewVersion(id: number, actorId: number, ipAddress: string | null) {
  const source = await prisma.policy.findUniqueOrThrow({ where: { id }, include: { targets: true } });
  if (source.status === 'DRAFT') {
    throw new PolicyServiceError('Cannot start a new version from a draft', 409);
  }

  const existingDraft = await prisma.policy.findFirst({
    where: { groupId: source.groupId, status: 'DRAFT' },
  });
  if (existingDraft) {
    throw new PolicyServiceError('A draft version already exists for this policy', 409);
  }

  const maxVersion = await prisma.policy.aggregate({
    where: { groupId: source.groupId },
    _max: { version: true },
  });

  const draft = await prisma.policy.create({
    data: {
      title: source.title,
      description: source.description,
      type: source.type,
      category: source.category,
      memoNumber: source.memoNumber,
      memoDate: source.memoDate,
      publishDate: source.publishDate,
      targetScope: source.targetScope,
      groupId: source.groupId,
      version: (maxVersion._max.version ?? source.version) + 1,
      createdById: actorId,
      status: 'DRAFT',
    },
  });

  if (source.targets.length > 0) {
    await prisma.policyTarget.createMany({
      data: source.targets.map((t) => ({
        policyId: draft.id,
        departmentId: t.departmentId,
        branchId: t.branchId,
      })),
    });
  }

  await logAction({
    userId: actorId,
    module: 'policies',
    action: 'CREATE_VERSION',
    recordId: String(draft.id),
    description: `Started v${draft.version} draft of policy "${draft.title}"`,
    newValue: draft,
    ipAddress,
  });

  return getPolicy(draft.id, actorId);
}

export async function deletePolicy(id: number, actorId: number, ipAddress: string | null) {
  const existing = await prisma.policy.findUniqueOrThrow({ where: { id } });
  if (existing.status !== 'DRAFT') {
    throw new PolicyServiceError('Only draft policies can be deleted', 409);
  }

  await prisma.policy.delete({ where: { id } });

  await logAction({
    userId: actorId,
    module: 'policies',
    action: 'DELETE',
    recordId: String(id),
    description: `Deleted draft policy "${existing.title}"`,
    oldValue: existing,
    ipAddress,
  });
}

export async function acknowledgePolicy(id: number, userId: number, ipAddress: string | null) {
  const policy = await prisma.policy.findUniqueOrThrow({ where: { id } });
  if (policy.status !== 'PUBLISHED') {
    throw new PolicyServiceError('Only published policies can be acknowledged', 409);
  }

  const acknowledgement = await prisma.policyAcknowledgement.upsert({
    where: { policyId_userId: { policyId: id, userId } },
    update: {},
    create: { policyId: id, userId },
  });

  await logAction({
    userId,
    module: 'policies',
    action: 'ACKNOWLEDGE',
    recordId: String(id),
    description: `Acknowledged policy "${policy.title}"`,
    ipAddress,
  });

  return acknowledgement;
}

interface UploadedFile {
  originalname: string;
  filename: string;
  size: number;
  mimetype: string;
}

export async function addAttachment(
  policyId: number,
  file: UploadedFile,
  actorId: number,
  ipAddress: string | null
) {
  const policy = await prisma.policy.findUniqueOrThrow({ where: { id: policyId } });
  if (policy.status !== 'DRAFT') {
    fs.unlinkSync(path.join(POLICY_UPLOAD_ROOT, String(policyId), file.filename));
    throw new PolicyServiceError('Attachments can only be added to a draft policy', 409);
  }

  const attachment = await prisma.policyAttachment.create({
    data: {
      policyId,
      fileName: file.originalname,
      fileUrl: path.join(String(policyId), file.filename),
      fileSize: file.size,
      mimeType: file.mimetype,
    },
  });

  await logAction({
    userId: actorId,
    module: 'policies',
    action: 'ATTACHMENT_UPLOAD',
    recordId: String(policyId),
    description: `Uploaded attachment "${file.originalname}" to policy "${policy.title}"`,
    ipAddress,
  });

  return attachment;
}

export async function removeAttachment(
  policyId: number,
  attachmentId: number,
  actorId: number,
  ipAddress: string | null
) {
  const [policy, attachment] = await Promise.all([
    prisma.policy.findUniqueOrThrow({ where: { id: policyId } }),
    prisma.policyAttachment.findUniqueOrThrow({ where: { id: attachmentId } }),
  ]);

  if (attachment.policyId !== policyId) {
    throw new PolicyServiceError('Attachment does not belong to this policy', 404);
  }
  if (policy.status !== 'DRAFT') {
    throw new PolicyServiceError('Attachments can only be removed from a draft policy', 409);
  }

  await prisma.policyAttachment.delete({ where: { id: attachmentId } });

  const absolutePath = path.join(POLICY_UPLOAD_ROOT, attachment.fileUrl);
  if (fs.existsSync(absolutePath)) {
    fs.unlinkSync(absolutePath);
  }

  await logAction({
    userId: actorId,
    module: 'policies',
    action: 'ATTACHMENT_DELETE',
    recordId: String(policyId),
    description: `Removed attachment "${attachment.fileName}" from policy "${policy.title}"`,
    ipAddress,
  });
}

export async function setDescriptionImage(
  policyId: number,
  file: UploadedFile,
  actorId: number,
  ipAddress: string | null
) {
  const policy = await prisma.policy.findUniqueOrThrow({ where: { id: policyId } });
  if (policy.status !== 'DRAFT') {
    fs.unlinkSync(path.join(POLICY_UPLOAD_ROOT, String(policyId), file.filename));
    throw new PolicyServiceError('The description image can only be set on a draft policy', 409);
  }

  if (policy.descriptionImageUrl) {
    const previousPath = path.join(POLICY_UPLOAD_ROOT, policy.descriptionImageUrl);
    if (fs.existsSync(previousPath)) {
      fs.unlinkSync(previousPath);
    }
  }

  const updated = await prisma.policy.update({
    where: { id: policyId },
    data: {
      descriptionImageUrl: path.join(String(policyId), file.filename),
      descriptionImageMimeType: file.mimetype,
    },
  });

  await logAction({
    userId: actorId,
    module: 'policies',
    action: 'DESCRIPTION_IMAGE_UPLOAD',
    recordId: String(policyId),
    description: `Set description image on policy "${policy.title}"`,
    ipAddress,
  });

  return { descriptionImageUrl: updated.descriptionImageUrl, descriptionImageMimeType: updated.descriptionImageMimeType };
}

export async function removeDescriptionImage(policyId: number, actorId: number, ipAddress: string | null) {
  const policy = await prisma.policy.findUniqueOrThrow({ where: { id: policyId } });
  if (policy.status !== 'DRAFT') {
    throw new PolicyServiceError('The description image can only be removed from a draft policy', 409);
  }
  if (!policy.descriptionImageUrl) {
    return;
  }

  const absolutePath = path.join(POLICY_UPLOAD_ROOT, policy.descriptionImageUrl);
  if (fs.existsSync(absolutePath)) {
    fs.unlinkSync(absolutePath);
  }

  await prisma.policy.update({
    where: { id: policyId },
    data: { descriptionImageUrl: null, descriptionImageMimeType: null },
  });

  await logAction({
    userId: actorId,
    module: 'policies',
    action: 'DESCRIPTION_IMAGE_DELETE',
    recordId: String(policyId),
    description: `Removed description image from policy "${policy.title}"`,
    ipAddress,
  });
}

export async function getDescriptionImageForServe(policyId: number) {
  const policy = await prisma.policy.findUniqueOrThrow({ where: { id: policyId } });
  if (!policy.descriptionImageUrl) {
    throw new PolicyServiceError('This policy has no description image', 404);
  }

  const absolutePath = path.join(POLICY_UPLOAD_ROOT, policy.descriptionImageUrl);
  if (!fs.existsSync(absolutePath)) {
    throw new PolicyServiceError('Description image file is missing on disk', 404);
  }

  return { absolutePath, mimeType: policy.descriptionImageMimeType };
}

export async function getAttachmentForDownload(policyId: number, attachmentId: number) {
  const attachment = await prisma.policyAttachment.findUniqueOrThrow({ where: { id: attachmentId } });
  if (attachment.policyId !== policyId) {
    throw new PolicyServiceError('Attachment does not belong to this policy', 404);
  }

  const absolutePath = path.join(POLICY_UPLOAD_ROOT, attachment.fileUrl);
  if (!fs.existsSync(absolutePath)) {
    throw new PolicyServiceError('Attachment file is missing on disk', 404);
  }

  return { attachment, absolutePath };
}

const acknowledgementUserSelect = {
  id: true,
  fullName: true,
  email: true,
  department: { select: { name: true } },
  branch: { select: { branchName: true } },
} as const;

export async function getAcknowledgementStatus(id: number) {
  const policy = await prisma.policy.findUniqueOrThrow({
    where: { id },
    include: {
      targets: true,
      acknowledgements: { select: { userId: true, acknowledgedAt: true } },
    },
  });

  const targetedUsers =
    policy.targetScope === 'ALL'
      ? await prisma.user.findMany({ where: { status: 'ACTIVE' }, select: acknowledgementUserSelect })
      : await prisma.user.findMany({
          where: {
            status: 'ACTIVE',
            OR: [
              {
                departmentId: {
                  in: policy.targets
                    .map((t) => t.departmentId)
                    .filter((v): v is number => v !== null),
                },
              },
              {
                branchId: {
                  in: policy.targets.map((t) => t.branchId).filter((v): v is number => v !== null),
                },
              },
            ],
          },
          select: acknowledgementUserSelect,
        });

  const acknowledgedAtByUser = new Map(policy.acknowledgements.map((a) => [a.userId, a.acknowledgedAt]));

  return targetedUsers.map((user) => ({
    ...user,
    acknowledgedAt: acknowledgedAtByUser.get(user.id) ?? null,
  }));
}
