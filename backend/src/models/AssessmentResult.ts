import mongoose, { Document, Schema } from 'mongoose';

export interface IAssessmentResult extends Document {
  attemptId: mongoose.Types.ObjectId;
  assessmentId: mongoose.Types.ObjectId;
  candidateId: mongoose.Types.ObjectId;
  applicationId?: mongoose.Types.ObjectId;
  totalMarks: number;
  obtainedMarks: number;
  percentage: number;
  passed: boolean;
  categoryBreakdown: Array<{
    category: string;
    totalMarks: number;
    obtainedMarks: number;
    percentage: number;
  }>;
  isPublished: boolean;
  evaluatedBy?: mongoose.Types.ObjectId;
  evaluatedAt?: Date;
  status: 'pending_review' | 'completed';
  createdAt: Date;
  updatedAt: Date;
}

const assessmentResultSchema = new Schema<IAssessmentResult>(
  {
    attemptId: {
      type: Schema.Types.ObjectId,
      ref: 'AssessmentAttempt',
      required: true,
      unique: true,
      index: true,
    },
    assessmentId: { type: Schema.Types.ObjectId, ref: 'Assessment', required: true, index: true },
    candidateId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    applicationId: { type: Schema.Types.ObjectId, ref: 'Application', index: true },
    totalMarks: { type: Number, required: true },
    obtainedMarks: { type: Number, required: true },
    percentage: { type: Number, required: true, min: 0, max: 100 },
    passed: { type: Boolean, required: true },
    categoryBreakdown: [
      {
        category: String,
        totalMarks: Number,
        obtainedMarks: Number,
        percentage: Number,
      },
    ],
    isPublished: { type: Boolean, default: true },
    evaluatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    evaluatedAt: Date,
    status: { type: String, enum: ['pending_review', 'completed'], default: 'completed' },
  },
  { timestamps: true }
);

export const AssessmentResult = mongoose.model<IAssessmentResult>(
  'AssessmentResult',
  assessmentResultSchema
);
