import { z } from 'zod';

const ownerTeamSchema = z.enum(['AUDIT', 'COMPLIANCE']);
const findingStatusSchema = z.enum(['PENDING', 'COMPLIED', 'VERIFIED_COMPLIANCE']);
const reviewVerdictSchema = z.enum(['VERIFIED_COMPLIANCE', 'NOT_ACCEPTABLE']);
const findingTargetTypeSchema = z.enum(['DEPARTMENT', 'BRANCH', 'POSITION', 'USER', 'ORGANIZATION']);
export const responseStatusSchema = z.enum(['COMPLIED', 'IN_PROGRESS', 'NOT_APPLICABLE']);

const findingTargetSchema = z.object({
  type: findingTargetTypeSchema,
  refId: z.number().int().optional(),
});

export const createFindingSchema = z.object({
  branchId: z.number().int().optional(),
  target: findingTargetSchema,
  description: z.string().min(1),
  recommendation: z.string().optional(),
  policyId: z.number().int(),
  ownerTeam: ownerTeamSchema,
  assignedOfficerId: z.number().int(),
});

export const updateFindingSchema = z.object({
  description: z.string().min(1).optional(),
  recommendation: z.string().min(1).optional(),
  policyId: z.number().int().nullable().optional(),
});

export const setFindingDeadlineSchema = z.object({
  deadline: z.coerce.date(),
});

export const submitResponseSchema = z.object({
  note: z.string().min(1),
  status: responseStatusSchema.default('COMPLIED'),
});

export const submitReviewSchema = z.object({
  assigneeId: z.number().int(),
  verdict: reviewVerdictSchema,
  note: z.string().min(1),
});

export const listFindingsQuerySchema = z.object({
  branchId: z.coerce.number().int().optional(),
  status: findingStatusSchema.optional(),
});

export const lookupPersonnelQuerySchema = z.object({
  branchId: z.coerce.number().int().optional(),
});

export const lookupOfficersQuerySchema = z.object({
  team: ownerTeamSchema,
});

export type ResponseStatus = z.infer<typeof responseStatusSchema>;
export type FindingTargetType = z.infer<typeof findingTargetTypeSchema>;
export type FindingTarget = z.infer<typeof findingTargetSchema>;
export type CreateFindingInput = z.infer<typeof createFindingSchema>;
export type UpdateFindingInput = z.infer<typeof updateFindingSchema>;
export type SetFindingDeadlineInput = z.infer<typeof setFindingDeadlineSchema>;
export type SubmitResponseInput = z.infer<typeof submitResponseSchema>;
export type SubmitReviewInput = z.infer<typeof submitReviewSchema>;
export type ListFindingsQuery = z.infer<typeof listFindingsQuerySchema>;
export type LookupPersonnelQuery = z.infer<typeof lookupPersonnelQuerySchema>;
export type LookupOfficersQuery = z.infer<typeof lookupOfficersQuerySchema>;
