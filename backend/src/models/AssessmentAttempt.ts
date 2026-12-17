import mongoose, { Document, Schema } from 'mongoose';

export interface IAssessmentAttempt extends Document {
  assessmentId: mongoose.Types.ObjectId;
  candidateId: mongoose.Types.ObjectId;
  applicationId?: mongoose.Types.ObjectId;
  questionOrder: mongoose.Types.ObjectId[];
  answers: Array<{
    questionId: mongoose.Types.ObjectId;
    selectedOptions: string[];
    descriptiveAnswer?: string;
    awardedMarks?: number;
    isEvaluated?: boolean;
  }>;
  startedAt: Date;
  expiresAt: Date;
  submittedAt?: Date;
  autoSubmitted: boolean;
  status: 'in_progress' | 'submitted' | 'evaluated' | 'expired';
  createdAt: Date;
  updatedAt: Date;
}

const assessmentAttemptSchema = new Schema<IAssessmentAttempt>(
  {
    assessmentId: { type: Schema.Types.ObjectId, ref: 'Assessment', required: true, index: true },
    candidateId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    applicationId: { type: Schema.Types.ObjectId, ref: 'Application', index: true },
    questionOrder: [{ type: Schema.Types.ObjectId, ref: 'Question' }],
    answers: [
      {
        questionId: { type: Schema.Types.ObjectId, ref: 'Question', required: true },
        selectedOptions: { type: [String], default: [] },
        descriptiveAnswer: String,
        awardedMarks: Number,
        isEvaluated: { type: Boolean, default: false },
      },
    ],
    startedAt: { type: Date, required: true, default: Date.now },
    expiresAt: { type: Date, required: true },
    submittedAt: Date,
    autoSubmitted: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['in_progress', 'submitted', 'evaluated', 'expired'],
      default: 'in_progress',
      index: true,
    },
  },
  { timestamps: true }
);

export const AssessmentAttempt = mongoose.model<IAssessmentAttempt>(
  'AssessmentAttempt',
  assessmentAttemptSchema
);
