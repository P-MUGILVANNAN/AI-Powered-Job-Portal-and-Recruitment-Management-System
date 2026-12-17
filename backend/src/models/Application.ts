import mongoose, { Document, Schema } from 'mongoose';

export type ApplicationStatus =
  | 'submitted'
  | 'under_review'
  | 'shortlisted'
  | 'assessment_scheduled'
  | 'assessment_completed'
  | 'interview_scheduled'
  | 'interview_completed'
  | 'selected'
  | 'offer_released'
  | 'offer_accepted'
  | 'hired'
  | 'rejected'
  | 'withdrawn';

export type PipelineStage =
  | 'new_applications'
  | 'screening'
  | 'shortlisted'
  | 'assessment'
  | 'interview'
  | 'final_review'
  | 'offer'
  | 'hired'
  | 'rejected';

export interface IApplication extends Document {
  jobId: mongoose.Types.ObjectId;
  companyId: mongoose.Types.ObjectId;
  candidateId: mongoose.Types.ObjectId;
  resumeId: mongoose.Types.ObjectId;
  coverLetter?: string;
  relevantExperienceYears?: number;
  expectedSalary?: number;
  salaryCurrency: string;
  noticePeriod?: string;
  screeningAnswers: Array<{
    questionId?: string;
    question: string;
    answer: string;
  }>;
  status: ApplicationStatus;
  pipelineStage: PipelineStage;
  assignedRecruiterId?: mongoose.Types.ObjectId;
  tags: string[];
  followUpReminderAt?: Date;
  aiMatchScore?: number;
  submittedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const applicationSchema = new Schema<IApplication>(
  {
    jobId: { type: Schema.Types.ObjectId, ref: 'Job', required: true, index: true },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    candidateId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    resumeId: { type: Schema.Types.ObjectId, ref: 'Resume', required: true },
    coverLetter: String,
    relevantExperienceYears: Number,
    expectedSalary: Number,
    salaryCurrency: { type: String, default: 'USD' },
    noticePeriod: String,
    screeningAnswers: [
      {
        questionId: String,
        question: String,
        answer: String,
      },
    ],
    status: {
      type: String,
      enum: [
        'submitted',
        'under_review',
        'shortlisted',
        'assessment_scheduled',
        'assessment_completed',
        'interview_scheduled',
        'interview_completed',
        'selected',
        'offer_released',
        'offer_accepted',
        'hired',
        'rejected',
        'withdrawn',
      ],
      default: 'submitted',
      index: true,
    },
    pipelineStage: {
      type: String,
      enum: [
        'new_applications',
        'screening',
        'shortlisted',
        'assessment',
        'interview',
        'final_review',
        'offer',
        'hired',
        'rejected',
      ],
      default: 'new_applications',
      index: true,
    },
    assignedRecruiterId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    tags: { type: [String], default: [] },
    followUpReminderAt: Date,
    aiMatchScore: Number,
    submittedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// Compound unique index prevents duplicate applications for the same vacancy
applicationSchema.index({ jobId: 1, candidateId: 1 }, { unique: true });
applicationSchema.index({ companyId: 1, pipelineStage: 1, createdAt: -1 });

export const Application = mongoose.model<IApplication>('Application', applicationSchema);
