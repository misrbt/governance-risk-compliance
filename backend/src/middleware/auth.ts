import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';

export interface AuthenticatedRequest extends Request {
  user?: string | jwt.JwtPayload;
}

export function verifyJwt(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const cookieToken = req.cookies?.token as string | undefined;
  const header = req.headers.authorization;
  const bearerToken = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
  const token = cookieToken ?? bearerToken;

  if (!token) {
    res.status(401).json({ error: 'Missing authentication token' });
    return;
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET as string);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export function getAuthUserId(req: AuthenticatedRequest): number {
  if (typeof req.user !== 'object' || req.user === null) {
    throw new Error('getAuthUserId called without a verified request');
  }
  return Number(req.user.sub);
}
