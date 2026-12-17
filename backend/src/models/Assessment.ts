import mongoose, { Document, Schema } from 'mongoose';

export type AssessmentCategory =
  | 'aptitude'
  | 'logical_reasoning'
  | 'technical_skills'
  | 'communication'
  | 'general_employability'
  | 'job_specific';

export interface IAssessment extends Document {
  title: string;
  description: string;
  category: AssessmentCategory;
  companyId?: mongoose.Types.ObjectId;
  jobId?: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  durationMinutes: number;
  passingPercentage: number;
  randomizeQuestions: boolean;
  questionIds: mongoose.Types.ObjectId[];
  categoryWeights: Map<string, number>;
  isPublished: boolean;
  status: 'draft' | 'active' | 'archived';
  createdAt: Date;
  updatedAt: Date;
}

const assessmentSchema = new Schema<IAssessment>(
  {
    title: { type: String, required: true, trim: true, index: true },
    description: { type: String, default: '' },
    category: {
      type: String,
      enum: [
        'aptitude',
        'logical_reasoning',
        'technical_skills',
        'communication',
        'general_employability',
        'job_specific',
      ],
      default: 'technical_skills',
      index: true,
    },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
    jobId: { type: Schema.Types.ObjectId, ref: 'Job', index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    durationMinutes: { type: Number, required: true, min: 5, max: 240, default: 30 },
    passingPercentage: { type: Number, default: 60, min: 0, max: 100 },
    randomizeQuestions: { type: Boolean, default: true },
    questionIds: [{ type: Schema.Types.ObjectId, ref: 'Question' }],
    categoryWeights: { type: Map, of: Number, default: {} },
    isPublished: { type: Boolean, default: true },
    status: { type: String, enum: ['draft', 'active', 'archived'], default: 'active', index: true },
  },
  { timestamps: true }
);

export const Assessment = mongoose.model<IAssessment>('Assessment', assessmentSchema);
