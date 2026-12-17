import { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import {
  User,
  RefreshToken,
  CandidateProfile,
  Company,
  EmployerProfile,
} from '../models';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { createNotification } from '../services/notificationService';
import { logAudit } from '../services/auditService';
import { sendEmail } from '../services/emailService';

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function signAccessToken(userId: string, email: string, role: string): string {
  return jwt.sign({ sub: userId, email, role }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRY as jwt.SignOptions['expiresIn'],
  });
}

function signRefreshToken(userId: string, familyId: string, rememberMe: boolean): string {
  return jwt.sign({ sub: userId, familyId, type: 'refresh', jti: uuidv4() }, env.JWT_REFRESH_SECRET, {
    expiresIn: (rememberMe ? '30d' : env.JWT_REFRESH_EXPIRY) as jwt.SignOptions['expiresIn'],
  });
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '') +
    '-' +
    crypto.randomBytes(3).toString('hex')
  );
}

export const registerJobSeeker = asyncHandler(async (req: Request, res: Response) => {
  const { fullName, email, password, phone, currentLocation } = req.body;
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const verificationToken = crypto.randomBytes(32).toString('hex');

  const user = await User.create({
    fullName,
    email: email.toLowerCase(),
    passwordHash,
    role: 'job_seeker', // Strictly enforced, never from req.body
    status: 'active',
    isEmailVerified: false,
    emailVerificationToken: hashToken(verificationToken),
    emailVerificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
    phone,
  });

  await CandidateProfile.create({
    userId: user._id,
    fullName,
    email: user.email,
    mobileNumber: phone,
    currentLocation,
  });

  await createNotification({
    userId: user._id.toString(),
    eventType: 'account_registered',
    title: 'Welcome to TalentSphere AI',
    message: 'Your job seeker account is ready. Complete your profile and upload a resume to get AI job matches.',
    link: '/candidate/profile',
    sendEmailNotification: true,
  });

  await sendEmail({
    to: user.email,
    subject: 'Verify your TalentSphere AI account',
    html: `<p>Hi ${fullName},</p><p>Verify your email using token: <code>${verificationToken}</code></p>`,
  });

  await logAudit({
    req,
    actorId: user._id.toString(),
    actorRole: 'job_seeker',
    action: 'REGISTER_JOB_SEEKER',
    resourceType: 'User',
    resourceId: user._id.toString(),
  });

  return sendSuccess(
    res,
    {
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        isEmailVerified: user.isEmailVerified,
      },
      verificationToken: env.NODE_ENV === 'development' ? verificationToken : undefined,
    },
    'Job seeker account registered successfully',
    201
  );
});

export const registerEmployer = asyncHandler(async (req: Request, res: Response) => {
  const {
    fullName,
    email,
    password,
    designation,
    companyName,
    industry,
    companySize,
    headquarters,
    website,
    description,
  } = req.body;

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const verificationToken = crypto.randomBytes(32).toString('hex');

  const user = await User.create({
    fullName,
    email: email.toLowerCase(),
    passwordHash,
    role: 'employer', // Strictly enforced
    status: 'active',
    isEmailVerified: false,
    emailVerificationToken: hashToken(verificationToken),
    emailVerificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  const company = await Company.create({
    ownerId: user._id,
    name: companyName,
    slug: slugify(companyName),
    description,
    industry,
    companySize,
    headquarters,
    website: website || undefined,
    contactEmail: user.email,
    verificationStatus: 'pending',
  });

  await EmployerProfile.create({
    userId: user._id,
    companyId: company._id,
    designation,
    workEmail: user.email,
    isCompanyAdmin: true,
  });

  await createNotification({
    userId: user._id.toString(),
    eventType: 'employer_registered',
    title: 'Employer Account Created',
    message: `${companyName} is pending admin verification. You can configure your company profile while awaiting approval.`,
    link: '/employer/company',
    sendEmailNotification: true,
  });

  await logAudit({
    req,
    actorId: user._id.toString(),
    actorRole: 'employer',
    action: 'REGISTER_EMPLOYER',
    resourceType: 'Company',
    resourceId: company._id.toString(),
  });

  return sendSuccess(
    res,
    {
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
      company: {
        id: company._id,
        name: company.name,
        verificationStatus: company.verificationStatus,
      },
    },
    'Employer account registered successfully. Company verification is pending.',
    201
  );
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password, rememberMe } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');

  if (!user) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    user.loginHistory.push({
      ip: req.ip,
      userAgent: req.headers['user-agent'],
      loggedInAt: new Date(),
      success: false,
    });
    if (user.loginHistory.length > 20) {
      user.loginHistory = user.loginHistory.slice(-20);
    }
    await user.save();
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  if (user.status === 'suspended' || user.status === 'inactive') {
    throw new AppError('Your account is currently disabled. Please contact support.', 403, 'ACCOUNT_DISABLED');
  }

  const familyId = uuidv4();
  const accessToken = signAccessToken(user._id.toString(), user.email, user.role);
  const refreshToken = signRefreshToken(user._id.toString(), familyId, Boolean(rememberMe));
  const expiresMs = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;

  await RefreshToken.create({
    userId: user._id,
    tokenHash: hashToken(refreshToken),
    familyId,
    expiresAt: new Date(Date.now() + expiresMs),
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
    rememberMe: Boolean(rememberMe),
    status: 'active',
  });

  user.lastLoginAt = new Date();
  user.loginHistory.push({
    ip: req.ip,
    userAgent: req.headers['user-agent'],
    loggedInAt: new Date(),
    success: true,
  });
  if (user.loginHistory.length > 20) {
    user.loginHistory = user.loginHistory.slice(-20);
  }
  await user.save();

  let companyInfo: { id: string; name: string; verificationStatus: string } | undefined;
  if (user.role === 'employer') {
    const empProfile = await EmployerProfile.findOne({ userId: user._id });
    if (empProfile) {
      const company = await Company.findById(empProfile.companyId).select('name verificationStatus');
      if (company) {
        companyInfo = {
          id: company._id.toString(),
          name: company.name,
          verificationStatus: company.verificationStatus,
        };
      }
    }
  }

  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    maxAge: expiresMs,
  });

  await logAudit({
    req,
    actorId: user._id.toString(),
    actorRole: user.role,
    action: 'LOGIN',
    resourceType: 'User',
    resourceId: user._id.toString(),
  });

  return sendSuccess(
    res,
    {
      accessToken,
      refreshToken,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        avatarUrl: user.avatarUrl,
        isEmailVerified: user.isEmailVerified,
        company: companyInfo,
      },
    },
    'Login successful'
  );
});

export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const token = (req.body.refreshToken as string | undefined) || (req.cookies?.refreshToken as string | undefined);
  if (!token) {
    throw new AppError('Refresh token is required', 401, 'REFRESH_TOKEN_MISSING');
  }

  let decoded: { sub: string; familyId: string };
  try {
    decoded = jwt.verify(token, env.JWT_REFRESH_SECRET) as { sub: string; familyId: string };
  } catch {
    throw new AppError('Invalid or expired refresh token', 401, 'INVALID_REFRESH_TOKEN');
  }

  const tokenHash = hashToken(token);
  const stored = await RefreshToken.findOne({ tokenHash });

  if (!stored || stored.isRevoked || stored.status !== 'active') {
    // Possible token reuse attack — revoke entire token family
    if (decoded.familyId) {
      await RefreshToken.updateMany(
        { familyId: decoded.familyId },
        { isRevoked: true, revokedAt: new Date(), status: 'revoked' }
      );
    }
    throw new AppError('Refresh token has been revoked', 401, 'TOKEN_REVOKED');
  }

  if (stored.expiresAt < new Date()) {
    stored.status = 'expired';
    await stored.save();
    throw new AppError('Refresh token expired', 401, 'TOKEN_EXPIRED');
  }

  const user = await User.findById(decoded.sub);
  if (!user || user.status !== 'active') {
    throw new AppError('User account unavailable', 401, 'ACCOUNT_UNAVAILABLE');
  }

  // Rotate refresh token
  const newAccessToken = signAccessToken(user._id.toString(), user.email, user.role);
  const newRefreshToken = signRefreshToken(user._id.toString(), stored.familyId, stored.rememberMe);
  const newTokenHash = hashToken(newRefreshToken);

  stored.isRevoked = true;
  stored.revokedAt = new Date();
  stored.replacedByTokenHash = newTokenHash;
  stored.status = 'revoked';
  await stored.save();

  const expiresMs = stored.rememberMe ? 30 * 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
  await RefreshToken.create({
    userId: user._id,
    tokenHash: newTokenHash,
    familyId: stored.familyId,
    expiresAt: new Date(Date.now() + expiresMs),
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
    rememberMe: stored.rememberMe,
    status: 'active',
  });

  res.cookie('refreshToken', newRefreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    maxAge: expiresMs,
  });

  return sendSuccess(
    res,
    { accessToken: newAccessToken, refreshToken: newRefreshToken },
    'Token refreshed successfully'
  );
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  const token = (req.body?.refreshToken as string | undefined) || (req.cookies?.refreshToken as string | undefined);
  if (token) {
    await RefreshToken.updateOne(
      { tokenHash: hashToken(token) },
      { isRevoked: true, revokedAt: new Date(), status: 'revoked' }
    );
  }
  res.clearCookie('refreshToken');
  return sendSuccess(res, null, 'Logged out successfully');
});

export const verifyEmail = asyncHandler(async (req: Request, res: Response) => {
  const { token } = req.body;
  if (!token) {
    throw new AppError('Verification token is required', 400, 'TOKEN_REQUIRED');
  }
  const user = await User.findOne({
    emailVerificationToken: hashToken(token),
    emailVerificationExpires: { $gt: new Date() },
  });
  if (!user) {
    throw new AppError('Invalid or expired verification token', 400, 'INVALID_TOKEN');
  }
  user.isEmailVerified = true;
  user.emailVerificationToken = undefined;
  user.emailVerificationExpires = undefined;
  await user.save();

  return sendSuccess(res, { isEmailVerified: true }, 'Email verified successfully');
});

export const forgotPassword = asyncHandler(async (req: Request, res: Response) => {
  const { email } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() });
  if (user) {
    const resetToken = crypto.randomBytes(32).toString('hex');
    user.passwordResetToken = hashToken(resetToken);
    user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();

    await sendEmail({
      to: user.email,
      subject: 'Password Reset Request — TalentSphere AI',
      html: `<p>Use the following token to reset your password (valid for 1 hour): <code>${resetToken}</code></p>`,
    });
  }
  return sendSuccess(
    res,
    null,
    'If an account exists with that email, a password reset link has been sent'
  );
});

export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  const { token, newPassword } = req.body;
  const user = await User.findOne({
    passwordResetToken: hashToken(token),
    passwordResetExpires: { $gt: new Date() },
  });
  if (!user) {
    throw new AppError('Invalid or expired password reset token', 400, 'INVALID_TOKEN');
  }
  user.passwordHash = await bcrypt.hash(newPassword, 12);
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  await user.save();

  await RefreshToken.updateMany(
    { userId: user._id, status: 'active' },
    { isRevoked: true, revokedAt: new Date(), status: 'revoked' }
  );

  return sendSuccess(res, null, 'Password reset successfully');
});

export const changePassword = asyncHandler(async (req: Request, res: Response) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user!.id).select('+passwordHash');
  if (!user) {
    throw new AppError('User not found', 404, 'NOT_FOUND');
  }

  const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!isMatch) {
    throw new AppError('Current password is incorrect', 400, 'INVALID_PASSWORD');
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  await user.save();

  await createNotification({
    userId: user._id.toString(),
    eventType: 'security_alert',
    title: 'Password Changed',
    message: 'Your account password was recently updated.',
    link: '/settings',
    sendEmailNotification: true,
  });

  return sendSuccess(res, null, 'Password changed successfully');
});

export const getMe = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById(req.user!.id).select('-loginHistory');
  if (!user) {
    throw new AppError('User not found', 404, 'NOT_FOUND');
  }

  let company = null;
  if (user.role === 'employer') {
    const empProfile = await EmployerProfile.findOne({ userId: user._id });
    if (empProfile) {
      company = await Company.findById(empProfile.companyId);
    }
  }

  return sendSuccess(res, { user, company }, 'Current user profile retrieved');
});

export const getSessions = asyncHandler(async (req: Request, res: Response) => {
  const sessions = await RefreshToken.find({
    userId: req.user!.id,
    status: 'active',
    expiresAt: { $gt: new Date() },
  })
    .select('ipAddress userAgent rememberMe createdAt expiresAt')
    .sort({ createdAt: -1 });

  const user = await User.findById(req.user!.id).select('loginHistory');
  return sendSuccess(
    res,
    { sessions, loginHistory: user?.loginHistory?.slice().reverse() || [] },
    'Session and login activity retrieved'
  );
});

export const revokeSession = asyncHandler(async (req: Request, res: Response) => {
  const { sessionId } = req.params;
  const session = await RefreshToken.findOneAndUpdate(
    { _id: sessionId, userId: req.user!.id },
    { isRevoked: true, revokedAt: new Date(), status: 'revoked' },
    { new: true }
  );
  if (!session) {
    throw new AppError('Session not found', 404, 'NOT_FOUND');
  }
  return sendSuccess(res, null, 'Session revoked successfully');
});
