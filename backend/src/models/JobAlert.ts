import mongoose, { Document, Schema } from 'mongoose';

export interface IJobAlert extends Document {
  candidateId: mongoose.Types.ObjectId;
  title: string;
  keywords: string[];
  location?: string;
  categoryId?: mongoose.Types.ObjectId;
  employmentType?: string;
  workMode?: string;
  frequency: 'instant' | 'daily' | 'weekly';
  lastTriggeredAt?: Date;
  status: 'active' | 'paused';
  createdAt: Date;
  updatedAt: Date;
}

const jobAlertSchema = new Schema<IJobAlert>(
  {
    candidateId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    keywords: { type: [String], default: [] },
    location: String,
    categoryId: { type: Schema.Types.ObjectId, ref: 'JobCategory' },
    employmentType: String,
    workMode: String,
    frequency: { type: String, enum: ['instant', 'daily', 'weekly'], default: 'daily' },
    lastTriggeredAt: Date,
    status: { type: String, enum: ['active', 'paused'], default: 'active', index: true },
  },
  { timestamps: true }
);

export const JobAlert = mongoose.model<IJobAlert>('JobAlert', jobAlertSchema);
