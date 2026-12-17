import mongoose, { Document, Schema } from 'mongoose';

export interface ICandidateScreening extends Document {
  jobId: mongoose.Types.ObjectId;
  companyId: mongoose.Types.ObjectId;
  applicationId: mongoose.Types.ObjectId;
  candidateId: mongoose.Types.ObjectId;
  matchPercentage: number;
  breakdown: {
    skillOverlapScore: number;
    semanticSimilarityScore: number;
    experienceRelevanceScore: number;
    qualificationScore: number;
    assessmentScore?: number;
  };
  matchingSkills: string[];
  missingSkills: string[];
  relevantExperienceSummary: string;
  resumeSummary: string;
  explanation: string;
  recruiterOverride?: {
    overriddenBy: mongoose.Types.ObjectId;
    overriddenAt: Date;
    decision: 'shortlist' | 'hold' | 'reject_review';
    reason: string;
  };
  responsibleAiNotice: string;
  status: 'active' | 'archived';
  createdAt: Date;
  updatedAt: Date;
}

const candidateScreeningSchema = new Schema<ICandidateScreening>(
  {
    jobId: { type: Schema.Types.ObjectId, ref: 'Job', required: true, index: true },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: 'Application',
      required: true,
      unique: true,
      index: true,
    },
    candidateId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    matchPercentage: { type: Number, required: true, min: 0, max: 100 },
    breakdown: {
      skillOverlapScore: { type: Number, default: 0 },
      semanticSimilarityScore: { type: Number, default: 0 },
      experienceRelevanceScore: { type: Number, default: 0 },
      qualificationScore: { type: Number, default: 0 },
      assessmentScore: Number,
    },
    matchingSkills: { type: [String], default: [] },
    missingSkills: { type: [String], default: [] },
    relevantExperienceSummary: { type: String, default: '' },
    resumeSummary: { type: String, default: '' },
    explanation: { type: String, default: '' },
    recruiterOverride: {
      overriddenBy: { type: Schema.Types.ObjectId, ref: 'User' },
      overriddenAt: Date,
      decision: { type: String, enum: ['shortlist', 'hold', 'reject_review'] },
      reason: String,
    },
    responsibleAiNotice: {
      type: String,
      default:
        'Decision-support only. Sensitive personal attributes are excluded. Final hiring decisions must be made by authorized human recruiters.',
    },
    status: { type: String, enum: ['active', 'archived'], default: 'active' },
  },
  { timestamps: true }
);

candidateScreeningSchema.index({ jobId: 1, matchPercentage: -1 });

export const CandidateScreening = mongoose.model<ICandidateScreening>(
  'CandidateScreening',
  candidateScreeningSchema
);
