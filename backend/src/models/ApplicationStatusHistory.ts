import mongoose, { Document, Schema } from 'mongoose';
import { ApplicationStatus, PipelineStage } from './Application';

export interface IApplicationStatusHistory extends Document {
  applicationId: mongoose.Types.ObjectId;
  jobId: mongoose.Types.ObjectId;
  candidateId: mongoose.Types.ObjectId;
  previousStatus?: ApplicationStatus;
  newStatus: ApplicationStatus;
  previousStage?: PipelineStage;
  newStage?: PipelineStage;
  changedBy: mongoose.Types.ObjectId;
  remarks?: string;
  status: 'active';
  createdAt: Date;
  updatedAt: Date;
}

const applicationStatusHistorySchema = new Schema<IApplicationStatusHistory>(
  {
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: 'Application',
      required: true,
      index: true,
    },
    jobId: { type: Schema.Types.ObjectId, ref: 'Job', required: true },
    candidateId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    previousStatus: String,
    newStatus: { type: String, required: true },
    previousStage: String,
    newStage: String,
    changedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    remarks: String,
    status: { type: String, enum: ['active'], default: 'active' },
  },
  { timestamps: true }
);

applicationStatusHistorySchema.index({ applicationId: 1, createdAt: 1 });

export const ApplicationStatusHistory = mongoose.model<IApplicationStatusHistory>(
  'ApplicationStatusHistory',
  applicationStatusHistorySchema
);
