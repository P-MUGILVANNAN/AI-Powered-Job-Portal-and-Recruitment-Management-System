import mongoose, { Document, Schema } from 'mongoose';

export type UserRole = 'job_seeker' | 'employer' | 'super_admin';
export type UserStatus = 'active' | 'inactive' | 'suspended' | 'pending_verification';

export interface ILoginActivity {
  ip?: string;
  userAgent?: string;
  loggedInAt: Date;
  success: boolean;
}

export interface IUser extends Document {
  fullName: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  status: UserStatus;
  isEmailVerified: boolean;
  emailVerificationToken?: string;
  emailVerificationExpires?: Date;
  passwordResetToken?: string;
  passwordResetExpires?: Date;
  avatarUrl?: string;
  phone?: string;
  lastLoginAt?: Date;
  loginHistory: ILoginActivity[];
  notificationPreferences: {
    email: boolean;
    inApp: boolean;
    jobAlerts: boolean;
    applicationUpdates: boolean;
    interviewReminders: boolean;
  };
  deletionRequestedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const loginActivitySchema = new Schema<ILoginActivity>(
  {
    ip: String,
    userAgent: String,
    loggedInAt: { type: Date, default: Date.now },
    success: { type: Boolean, default: true },
  },
  { _id: false }
);

const userSchema = new Schema<IUser>(
  {
    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['job_seeker', 'employer', 'super_admin'],
      default: 'job_seeker',
      index: true,
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'suspended', 'pending_verification'],
      default: 'active',
      index: true,
    },
    isEmailVerified: { type: Boolean, default: false },
    emailVerificationToken: { type: String, select: false },
    emailVerificationExpires: { type: Date, select: false },
    passwordResetToken: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
    avatarUrl: { type: String },
    phone: { type: String, trim: true },
    lastLoginAt: { type: Date },
    loginHistory: { type: [loginActivitySchema], default: [] },
    notificationPreferences: {
      email: { type: Boolean, default: true },
      inApp: { type: Boolean, default: true },
      jobAlerts: { type: Boolean, default: true },
      applicationUpdates: { type: Boolean, default: true },
      interviewReminders: { type: Boolean, default: true },
    },
    deletionRequestedAt: { type: Date },
  },
  { timestamps: true }
);

userSchema.index({ role: 1, status: 1 });
userSchema.index({ createdAt: -1 });

export const User = mongoose.model<IUser>('User', userSchema);
