import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';
import { User, UserRole, EmployerProfile } from '../models';

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  fullName: string;
  companyId?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

interface AccessTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
}

export const authenticate = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    const token =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7)
        : (req.cookies?.accessToken as string | undefined);

    if (!token) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
    const user = await User.findById(decoded.sub).select('fullName email role status');
    if (!user) {
      throw new AppError('User account not found', 401, 'UNAUTHORIZED');
    }
    if (user.status === 'suspended' || user.status === 'inactive') {
      throw new AppError('Account is inactive or suspended', 403, 'ACCOUNT_DISABLED');
    }

    let companyId: string | undefined;
    if (user.role === 'employer') {
      const empProfile = await EmployerProfile.findOne({ userId: user._id }).select('companyId');
      if (empProfile) {
        companyId = empProfile.companyId.toString();
      }
    }

    req.user = {
      id: user._id.toString(),
      email: user.email,
      role: user.role,
      fullName: user.fullName,
      companyId,
    };
    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
    } else {
      next(new AppError('Invalid or expired access token', 401, 'INVALID_TOKEN'));
    }
  }
};

export const optionalAuthenticate = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    const token =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7)
        : (req.cookies?.accessToken as string | undefined);

    if (!token) {
      return next();
    }

    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
    const user = await User.findById(decoded.sub).select('fullName email role status');
    if (user && user.status === 'active') {
      req.user = {
        id: user._id.toString(),
        email: user.email,
        role: user.role,
        fullName: user.fullName,
      };
    }
    next();
  } catch {
    next();
  }
};

export const authorizeRoles =
  (...roles: UserRole[]) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to perform this action', 403, 'FORBIDDEN'));
    }
    next();
  };
