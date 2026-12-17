import mongoose, { Document, Schema } from 'mongoose';

export interface ISkillGapAnalysis extends Document {
  candidateId: mongoose.Types.ObjectId;
  jobId?: mongoose.Types.ObjectId;
  targetRole: string;
  existingSkills: string[];
  missingTechnicalSkills: string[];
  missingSoftSkills: string[];
  requiredCertifications: string[];
  areasForImprovement: string[];
  roadmap: Array<{
    priority: 'high' | 'medium' | 'low';
    skill: string;
    reason: string;
    practiceTopics: string[];
    projectIdeas: string[];
    learningResources: Array<{ title: string; url?: string; type: string }>;
  }>;
  interviewPrepTopics: string[];
  status: 'active' | 'archived';
  createdAt: Date;
  updatedAt: Date;
}

const skillGapAnalysisSchema = new Schema<ISkillGapAnalysis>(
  {
    candidateId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    jobId: { type: Schema.Types.ObjectId, ref: 'Job' },
    targetRole: { type: String, required: true },
    existingSkills: { type: [String], default: [] },
    missingTechnicalSkills: { type: [String], default: [] },
    missingSoftSkills: { type: [String], default: [] },
    requiredCertifications: { type: [String], default: [] },
    areasForImprovement: { type: [String], default: [] },
    roadmap: [
      {
        priority: { type: String, enum: ['high', 'medium', 'low'], required: true },
        skill: { type: String, required: true },
        reason: String,
        practiceTopics: { type: [String], default: [] },
        projectIdeas: { type: [String], default: [] },
        learningResources: [
          {
            title: String,
            url: String,
            type: { type: String, default: 'course' },
          },
        ],
      },
    ],
    interviewPrepTopics: { type: [String], default: [] },
    status: { type: String, enum: ['active', 'archived'], default: 'active' },
  },
  { timestamps: true }
);

export const SkillGapAnalysis = mongoose.model<ISkillGapAnalysis>(
  'SkillGapAnalysis',
  skillGapAnalysisSchema
);
