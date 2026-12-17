import mongoose, { Document, Schema } from 'mongoose';
import { PipelineStage } from './Application';

export interface IRecruitmentPipeline extends Document {
  companyId: mongoose.Types.ObjectId;
  jobId: mongoose.Types.ObjectId;
  stages: Array<{
    key: PipelineStage;
    label: string;
    order: number;
  }>;
  status: 'active' | 'archived';
  createdAt: Date;
  updatedAt: Date;
}

const recruitmentPipelineSchema = new Schema<IRecruitmentPipeline>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    jobId: { type: Schema.Types.ObjectId, ref: 'Job', required: true, unique: true, index: true },
    stages: {
      type: [
        {
          key: { type: String, required: true },
          label: { type: String, required: true },
          order: { type: Number, required: true },
        },
      ],
      default: [
        { key: 'new_applications', label: 'New Applications', order: 1 },
        { key: 'screening', label: 'Screening', order: 2 },
        { key: 'shortlisted', label: 'Shortlisted', order: 3 },
        { key: 'assessment', label: 'Assessment', order: 4 },
        { key: 'interview', label: 'Interview', order: 5 },
        { key: 'final_review', label: 'Final Review', order: 6 },
        { key: 'offer', label: 'Offer', order: 7 },
        { key: 'hired', label: 'Hired', order: 8 },
        { key: 'rejected', label: 'Rejected', order: 9 },
      ],
    },
    status: { type: String, enum: ['active', 'archived'], default: 'active' },
  },
  { timestamps: true }
);

export const RecruitmentPipeline = mongoose.model<IRecruitmentPipeline>(
  'RecruitmentPipeline',
  recruitmentPipelineSchema
);
