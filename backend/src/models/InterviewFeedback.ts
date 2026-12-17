import mongoose, { Document, Schema } from 'mongoose';

export interface IInterviewFeedback extends Document {
  interviewId: mongoose.Types.ObjectId;
  applicationId: mongoose.Types.ObjectId;
  companyId: mongoose.Types.ObjectId;
  candidateId: mongoose.Types.ObjectId;
  submittedBy: mongoose.Types.ObjectId;
  rating: number;
  technicalRating?: number;
  communicationRating?: number;
  problemSolvingRating?: number;
  strengths?: string;
  areasForImprovement?: string;
  comments: string;
  recommendation: 'strong_hire' | 'hire' | 'hold' | 'no_hire';
  status: 'active';
  createdAt: Date;
  updatedAt: Date;
}

const interviewFeedbackSchema = new Schema<IInterviewFeedback>(
  {
    interviewId: {
      type: Schema.Types.ObjectId,
      ref: 'Interview',
      required: true,
      unique: true,
      index: true,
    },
    applicationId: { type: Schema.Types.ObjectId, ref: 'Application', required: true, index: true },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
    candidateId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    submittedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    technicalRating: { type: Number, min: 1, max: 5 },
    communicationRating: { type: Number, min: 1, max: 5 },
    problemSolvingRating: { type: Number, min: 1, max: 5 },
    strengths: String,
    areasForImprovement: String,
    comments: { type: String, required: true },
    recommendation: {
      type: String,
      enum: ['strong_hire', 'hire', 'hold', 'no_hire'],
      required: true,
    },
    status: { type: String, enum: ['active'], default: 'active' },
  },
  { timestamps: true }
);

export const InterviewFeedback = mongoose.model<IInterviewFeedback>(
  'InterviewFeedback',
  interviewFeedbackSchema
);
