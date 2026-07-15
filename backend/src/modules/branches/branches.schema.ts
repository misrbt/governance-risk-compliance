import { z } from 'zod';

export const createBranchSchema = z.object({
  branchName: z.string().min(1),
  branchCode: z.string().min(1),
  address: z.string().optional(),
});

export const updateBranchSchema = z.object({
  branchName: z.string().min(1).optional(),
  branchCode: z.string().min(1).optional(),
  address: z.string().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});

export type CreateBranchInput = z.infer<typeof createBranchSchema>;
export type UpdateBranchInput = z.infer<typeof updateBranchSchema>;
