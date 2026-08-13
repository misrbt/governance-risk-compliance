import { z } from 'zod';

export const createUserSchema = z.object({
  fullName: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(8),
  positionId: z.number().int(),
  departmentId: z.number().int().positive(),
  branchId: z.number().int().positive().optional(),
  roleId: z.number().int().positive(),
});

export const updateUserSchema = z.object({
  fullName: z.string().min(1).optional(),
  email: z.string().email().optional(),
  password: z.string().min(8).optional(),
  positionId: z.number().int().optional(),
  departmentId: z.number().int().positive().optional(),
  branchId: z.number().int().positive().nullable().optional(),
  roleId: z.number().int().positive().optional(),
});

export const updateStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'INACTIVE']),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type UpdateStatusInput = z.infer<typeof updateStatusSchema>;
