import mongoose, { Document, Schema } from 'mongoose';

export interface IJobRecommendation extends Document {
  candidateId: mongoose.Types.ObjectId;
  jobId: mongoose.Types.ObjectId;
  matchPercentage: number;
  breakdown: {
    skillScore: number;
    semanticScore: number;
    experienceScore: number;
    qualificationScore: number;
    preferenceScore: number;
  };
  matchingSkills: string[];
  missingSkills: string[];
  experienceRelevance: string;
  explanation: string;
  skillDevelopmentSuggestions: string[];
  missingInfoNotes: string[];
  calculatedAt: Date;
  status: 'active' | 'stale';
  createdAt: Date;
  updatedAt: Date;
}

const jobRecommendationSchema = new Schema<IJobRecommendation>(
  {
    candidateId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    jobId: { type: Schema.Types.ObjectId, ref: 'Job', required: true, index: true },
    matchPercentage: { type: Number, required: true, min: 0, max: 100 },
    breakdown: {
      skillScore: { type: Number, default: 0 },
      semanticScore: { type: Number, default: 0 },
      experienceScore: { type: Number, default: 0 },
      qualificationScore: { type: Number, default: 0 },
      preferenceScore: { type: Number, default: 0 },
    },
    matchingSkills: { type: [String], default: [] },
    missingSkills: { type: [String], default: [] },
    experienceRelevance: { type: String, default: '' },
    explanation: { type: String, default: '' },
    skillDevelopmentSuggestions: { type: [String], default: [] },
    missingInfoNotes: { type: [String], default: [] },
    calculatedAt: { type: Date, default: Date.now },
    status: { type: String, enum: ['active', 'stale'], default: 'active' },
  },
  { timestamps: true }
);

jobRecommendationSchema.index({ candidateId: 1, jobId: 1 }, { unique: true });
jobRecommendationSchema.index({ candidateId: 1, matchPercentage: -1 });

export const JobRecommendation = mongoose.model<IJobRecommendation>(
  'JobRecommendation',
  jobRecommendationSchema
);
