import mongoose, { Document, Schema } from 'mongoose';

export interface IResumeAnalysis extends Document {
  candidateId: mongoose.Types.ObjectId;
  resumeId: mongoose.Types.ObjectId;
  jobId?: mongoose.Types.ObjectId;
  mode: 'general' | 'job_specific';
  overallScore: number;
  atsCompatibilityEstimate: number;
  skillsScore: number;
  structureScore: number;
  experiencePresentationScore: number;
  keywordRelevanceScore: number;
  identifiedTechnicalSkills: string[];
  identifiedSoftSkills: string[];
  strengths: string[];
  missingInformation: string[];
  formattingRecommendations: string[];
  relevantJobRoles: string[];
  improvementSuggestions: string[];
  scoringMethodology: string;
  disclaimer: string;
  status: 'active' | 'deleted';
  createdAt: Date;
  updatedAt: Date;
}

const resumeAnalysisSchema = new Schema<IResumeAnalysis>(
  {
    candidateId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    resumeId: { type: Schema.Types.ObjectId, ref: 'Resume', required: true, index: true },
    jobId: { type: Schema.Types.ObjectId, ref: 'Job' },
    mode: { type: String, enum: ['general', 'job_specific'], default: 'general' },
    overallScore: { type: Number, required: true, min: 0, max: 100 },
    atsCompatibilityEstimate: { type: Number, required: true, min: 0, max: 100 },
    skillsScore: { type: Number, required: true, min: 0, max: 100 },
    structureScore: { type: Number, required: true, min: 0, max: 100 },
    experiencePresentationScore: { type: Number, required: true, min: 0, max: 100 },
    keywordRelevanceScore: { type: Number, required: true, min: 0, max: 100 },
    identifiedTechnicalSkills: { type: [String], default: [] },
    identifiedSoftSkills: { type: [String], default: [] },
    strengths: { type: [String], default: [] },
    missingInformation: { type: [String], default: [] },
    formattingRecommendations: { type: [String], default: [] },
    relevantJobRoles: { type: [String], default: [] },
    improvementSuggestions: { type: [String], default: [] },
    scoringMethodology: { type: String, required: true },
    disclaimer: {
      type: String,
      default:
        'This ATS compatibility estimate is an analytical heuristic based on structure, section clarity, and keyword alignment. It is not a guarantee from any external ATS platform.',
    },
    status: { type: String, enum: ['active', 'deleted'], default: 'active', index: true },
  },
  { timestamps: true }
);

export const ResumeAnalysis = mongoose.model<IResumeAnalysis>(
  'ResumeAnalysis',
  resumeAnalysisSchema
);
