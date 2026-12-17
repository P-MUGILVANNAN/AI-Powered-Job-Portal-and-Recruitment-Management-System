import mongoose, { Document, Schema } from 'mongoose';

export interface IResume extends Document {
  candidateId: mongoose.Types.ObjectId;
  fileName: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  storagePath: string;
  extractedText?: string;
  parsedData?: {
    contactInfo?: {
      name?: string;
      email?: string;
      phone?: string;
      location?: string;
      linkedin?: string;
      github?: string;
    };
    technicalSkills?: string[];
    softSkills?: string[];
    education?: Array<{ institution?: string; degree?: string; year?: string }>;
    experience?: Array<{ company?: string; title?: string; duration?: string; summary?: string }>;
    certifications?: string[];
    projects?: Array<{ title?: string; description?: string }>;
    keywords?: string[];
    totalExperienceYears?: number;
  };
  isPrimary: boolean;
  isParsed: boolean;
  profileSynced: boolean;
  status: 'active' | 'deleted';
  createdAt: Date;
  updatedAt: Date;
}

const resumeSchema = new Schema<IResume>(
  {
    candidateId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    fileName: { type: String, required: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    fileSize: { type: Number, required: true },
    storagePath: { type: String, required: true },
    extractedText: String,
    parsedData: { type: Schema.Types.Mixed },
    isPrimary: { type: Boolean, default: false },
    isParsed: { type: Boolean, default: false },
    profileSynced: { type: Boolean, default: false },
    status: { type: String, enum: ['active', 'deleted'], default: 'active', index: true },
  },
  { timestamps: true }
);

export const Resume = mongoose.model<IResume>('Resume', resumeSchema);
