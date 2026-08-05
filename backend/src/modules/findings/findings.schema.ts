import { z } from 'zod';

const ownerTeamSchema = z.enum(['AUDIT', 'COMPLIANCE']);
const findingStatusSchema = z.enum(['PENDING', 'COMPLIED', 'VERIFIED_COMPLIANCE']);
const responseComplianceStatusSchema = z.enum(['PENDING', 'COMPLIED']);
const reviewVerdictSchema = z.enum(['VERIFIED_COMPLIANCE', 'NOT_ACCEPTABLE']);

export const createFindingSchema = z.object({
  branchId: z.number().int(),
  personnelId: z.number().int(),
  description: z.string().min(1),
  recommendation: z.string().min(1),
  deadline: z.coerce.date(),
  policyId: z.number().int().optional(),
  ownerTeam: ownerTeamSchema,
  assignedOfficerId: z.number().int(),
});

export const updateFindingSchema = z.object({
  description: z.string().min(1).optional(),
  recommendation: z.string().min(1).optional(),
  deadline: z.coerce.date().optional(),
  policyId: z.number().int().nullable().optional(),
});

export const submitResponseSchema = z.object({
  note: z.string().min(1),
  targetComplianceDate: z.coerce.date(),
  complianceStatus: responseComplianceStatusSchema,
});

export const submitReviewSchema = z.object({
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

export type CreateFindingInput = z.infer<typeof createFindingSchema>;
export type UpdateFindingInput = z.infer<typeof updateFindingSchema>;
export type SubmitResponseInput = z.infer<typeof submitResponseSchema>;
export type SubmitReviewInput = z.infer<typeof submitReviewSchema>;
export type ListFindingsQuery = z.infer<typeof listFindingsQuerySchema>;
export type LookupPersonnelQuery = z.infer<typeof lookupPersonnelQuerySchema>;
export type LookupOfficersQuery = z.infer<typeof lookupOfficersQuerySchema>;
