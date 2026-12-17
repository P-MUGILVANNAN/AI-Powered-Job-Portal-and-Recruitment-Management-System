import mongoose, { Document, Schema } from 'mongoose';

export type VerificationStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'suspended'
  | 'info_requested';

export interface IVerificationHistoryEntry {
  previousStatus: string;
  updatedStatus: string;
  adminId?: mongoose.Types.ObjectId;
  adminName: string;
  reason?: string;
  changedAt: Date;
}

export interface ICompany extends Document {
  ownerId: mongoose.Types.ObjectId;
  name: string;
  slug: string;
  logoUrl?: string;
  description: string;
  industry: string;
  companySize: string;
  foundedYear?: number;
  website?: string;
  headquarters: string;
  branchLocations: string[];
  contactEmail: string;
  contactPhone?: string;
  socialLinks: {
    linkedin?: string;
    twitter?: string;
    github?: string;
    website?: string;
  };
  culture?: string;
  benefits: string[];
  verificationDocuments: {
    name: string;
    url: string;
    uploadedAt: Date;
  }[];
  verificationStatus: VerificationStatus;
  verificationNotes?: string;
  verifiedBy?: mongoose.Types.ObjectId;
  verifiedAt?: Date;
  verificationHistory: IVerificationHistoryEntry[];
  status: 'active' | 'inactive' | 'suspended';
  createdAt: Date;
  updatedAt: Date;
}

const companySchema = new Schema<ICompany>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, index: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    logoUrl: String,
    description: { type: String, required: true },
    industry: { type: String, required: true, index: true },
    companySize: { type: String, required: true },
    foundedYear: Number,
    website: String,
    headquarters: { type: String, required: true },
    branchLocations: { type: [String], default: [] },
    contactEmail: { type: String, required: true, lowercase: true, trim: true },
    contactPhone: String,
    socialLinks: {
      linkedin: String,
      twitter: String,
      github: String,
      website: String,
    },
    culture: String,
    benefits: { type: [String], default: [] },
    verificationDocuments: [
      {
        name: { type: String, required: true },
        url: { type: String, required: true },
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
    verificationStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'suspended', 'info_requested'],
      default: 'pending',
      index: true,
    },
    verificationNotes: String,
    verifiedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: Date,
    verificationHistory: {
      type: [
        {
          previousStatus: String,
          updatedStatus: String,
          adminId: { type: Schema.Types.ObjectId, ref: 'User' },
          adminName: String,
          reason: String,
          changedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    status: { type: String, enum: ['active', 'inactive', 'suspended'], default: 'active', index: true },
  },
  { timestamps: true }
);

export const Company = mongoose.model<ICompany>('Company', companySchema);
