import jwt from 'jsonwebtoken';
import { prisma } from '../../db/prisma.js';
import { comparePassword, hashPassword } from '../../utils/password.js';
import { logAction } from '../audit/audit.service.js';
import type { LoginInput, ChangePasswordInput } from './auth.schema.js';

export const TOKEN_TTL_SECONDS = 8 * 60 * 60; // 8h

export class AuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function login(input: LoginInput, ipAddress: string | null) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });

  if (!user) {
    throw new AuthError('Invalid email or password', 401);
  }
  if (user.status !== 'ACTIVE') {
    throw new AuthError('Account is inactive', 401);
  }

  const valid = await comparePassword(input.password, user.passwordHash);
  if (!valid) {
    throw new AuthError('Invalid email or password', 401);
  }

  const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET as string, {
    expiresIn: TOKEN_TTL_SECONDS,
  });

  await logAction({
    userId: user.id,
    module: 'auth',
    action: 'LOGIN',
    recordId: String(user.id),
    description: `${user.email} logged in`,
    ipAddress,
  });

  return { token, user };
}

export async function getMe(userId: number) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    include: {
      role: { include: { rolePermissions: { include: { permission: true } } } },
      department: true,
      branch: true,
      position: true,
    },
  });

  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    position: { id: user.position.id, name: user.position.name },
    status: user.status,
    department: { id: user.department.id, name: user.department.name },
    branch: user.branch ? { id: user.branch.id, branchName: user.branch.branchName } : null,
    role: { id: user.role.id, name: user.role.name },
    permissions: user.role.rolePermissions.map((rp) => rp.permission.key),
  };
}

export async function changePassword(
  userId: number,
  input: ChangePasswordInput,
  ipAddress: string | null
): Promise<void> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });

  const valid = await comparePassword(input.currentPassword, user.passwordHash);
  if (!valid) {
    throw new AuthError('Current password is incorrect', 401);
  }

  const passwordHash = await hashPassword(input.newPassword);
  await prisma.user.update({ where: { id: userId }, data: { passwordHash } });

  await logAction({
    userId: user.id,
    module: 'auth',
    action: 'CHANGE_PASSWORD',
    recordId: String(user.id),
    description: `${user.email} changed their password`,
    ipAddress,
  });
}
