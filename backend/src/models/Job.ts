import mongoose, { Document, Schema } from 'mongoose';

export type JobStatus =
  | 'draft'
  | 'pending_approval'
  | 'published'
  | 'paused'
  | 'closed'
  | 'expired'
  | 'rejected'
  | 'archived';

export interface IScreeningQuestion {
  _id?: mongoose.Types.ObjectId;
  question: string;
  type: 'text' | 'yes_no' | 'number';
  isRequired: boolean;
}

export interface IJob extends Document {
  title: string;
  slug: string;
  department?: string;
  categoryId: mongoose.Types.ObjectId;
  companyId: mongoose.Types.ObjectId;
  postedBy: mongoose.Types.ObjectId;
  description: string;
  responsibilities: string[];
  requiredSkills: string[];
  preferredSkills: string[];
  educationalQualifications: string[];
  minExperienceYears: number;
  maxExperienceYears: number;
  experienceLevel: 'entry' | 'mid' | 'senior' | 'lead' | 'executive';
  minSalary?: number;
  maxSalary?: number;
  salaryCurrency: string;
  location: string;
  employmentType: 'full_time' | 'part_time' | 'contract' | 'internship' | 'freelance';
  workMode: 'remote' | 'hybrid' | 'onsite';
  numberOfVacancies: number;
  benefits: string[];
  applicationDeadline: Date;
  screeningQuestions: IScreeningQuestion[];
  assessmentRequired: boolean;
  assessmentId?: mongoose.Types.ObjectId;
  status: JobStatus;
  rejectionReason?: string;
  isFeatured: boolean;
  viewsCount: number;
  applicationsCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const jobSchema = new Schema<IJob>(
  {
    title: { type: String, required: true, trim: true, index: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    department: String,
    categoryId: { type: Schema.Types.ObjectId, ref: 'JobCategory', required: true, index: true },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    postedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    description: { type: String, required: true },
    responsibilities: { type: [String], default: [] },
    requiredSkills: { type: [String], default: [], index: true },
    preferredSkills: { type: [String], default: [] },
    educationalQualifications: { type: [String], default: [] },
    minExperienceYears: { type: Number, default: 0, min: 0 },
    maxExperienceYears: { type: Number, default: 10, min: 0 },
    experienceLevel: {
      type: String,
      enum: ['entry', 'mid', 'senior', 'lead', 'executive'],
      default: 'mid',
      index: true,
    },
    minSalary: Number,
    maxSalary: Number,
    salaryCurrency: { type: String, default: 'USD' },
    location: { type: String, required: true, index: true },
    employmentType: {
      type: String,
      enum: ['full_time', 'part_time', 'contract', 'internship', 'freelance'],
      default: 'full_time',
      index: true,
    },
    workMode: {
      type: String,
      enum: ['remote', 'hybrid', 'onsite'],
      default: 'hybrid',
      index: true,
    },
    numberOfVacancies: { type: Number, default: 1, min: 1 },
    benefits: { type: [String], default: [] },
    applicationDeadline: { type: Date, required: true, index: true },
    screeningQuestions: [
      {
        question: { type: String, required: true },
        type: { type: String, enum: ['text', 'yes_no', 'number'], default: 'text' },
        isRequired: { type: Boolean, default: false },
      },
    ],
    assessmentRequired: { type: Boolean, default: false },
    assessmentId: { type: Schema.Types.ObjectId, ref: 'Assessment' },
    status: {
      type: String,
      enum: [
        'draft',
        'pending_approval',
        'published',
        'paused',
        'closed',
        'expired',
        'rejected',
        'archived',
      ],
      default: 'draft',
      index: true,
    },
    rejectionReason: String,
    isFeatured: { type: Boolean, default: false, index: true },
    viewsCount: { type: Number, default: 0 },
    applicationsCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

jobSchema.index({ title: 'text', description: 'text', requiredSkills: 'text', location: 'text' });
jobSchema.index({ status: 1, applicationDeadline: 1, createdAt: -1 });

export const Job = mongoose.model<IJob>('Job', jobSchema);
