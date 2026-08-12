import { z } from 'zod';

const policyTypeSchema = z.enum(['POLICY', 'MEMORANDUM', 'CIRCULAR']);
const targetScopeSchema = z.enum(['ALL', 'SPECIFIC']);

function hasAtLeastOneTarget(data: {
  targetScope: 'ALL' | 'SPECIFIC';
  targetDepartmentIds?: number[];
  targetBranchIds?: number[];
}): boolean {
  if (data.targetScope !== 'SPECIFIC') return true;
  return (data.targetDepartmentIds?.length ?? 0) > 0 || (data.targetBranchIds?.length ?? 0) > 0;
}

export const createPolicySchema = z
  .object({
    title: z.string().min(1),
    description: z.string().min(1).nullable().optional(),
    type: policyTypeSchema,
    category: z.string().optional(),
    memoNumber: z.string().min(1),
    memoDate: z.coerce.date(),
    publishDate: z.coerce.date(),
    targetScope: targetScopeSchema.default('ALL'),
    targetDepartmentIds: z.array(z.number().int()).optional(),
    targetBranchIds: z.array(z.number().int()).optional(),
  })
  .refine(hasAtLeastOneTarget, {
    message: 'At least one department or branch must be selected for a specific-scope policy',
    path: ['targetDepartmentIds'],
  });

export const updatePolicySchema = z
  .object({
    title: z.string().min(1).optional(),
    description: z.string().min(1).nullable().optional(),
    type: policyTypeSchema.optional(),
    category: z.string().optional(),
    memoNumber: z.string().min(1).optional(),
    memoDate: z.coerce.date().optional(),
    publishDate: z.coerce.date().optional(),
    targetScope: targetScopeSchema.optional(),
    targetDepartmentIds: z.array(z.number().int()).optional(),
    targetBranchIds: z.array(z.number().int()).optional(),
  })
  .refine(
    (data) =>
      data.targetScope === undefined ||
      hasAtLeastOneTarget({
        targetScope: data.targetScope,
        targetDepartmentIds: data.targetDepartmentIds,
        targetBranchIds: data.targetBranchIds,
      }),
    {
      message: 'At least one department or branch must be selected for a specific-scope policy',
      path: ['targetDepartmentIds'],
    }
  );

export type CreatePolicyInput = z.infer<typeof createPolicySchema>;
export type UpdatePolicyInput = z.infer<typeof updatePolicySchema>;
