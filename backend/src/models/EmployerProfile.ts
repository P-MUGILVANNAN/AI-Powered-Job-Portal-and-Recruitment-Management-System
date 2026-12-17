import mongoose, { Document, Schema } from 'mongoose';

export interface IEmployerProfile extends Document {
  userId: mongoose.Types.ObjectId;
  companyId: mongoose.Types.ObjectId;
  designation: string;
  department?: string;
  workEmail: string;
  workPhone?: string;
  isCompanyAdmin: boolean;
  permissions: string[];
  status: 'active' | 'inactive' | 'suspended';
  createdAt: Date;
  updatedAt: Date;
}

const employerProfileSchema = new Schema<IEmployerProfile>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    designation: { type: String, required: true, trim: true },
    department: { type: String, trim: true },
    workEmail: { type: String, required: true, lowercase: true, trim: true },
    workPhone: String,
    isCompanyAdmin: { type: Boolean, default: true },
    permissions: {
      type: [String],
      default: [
        'manage_jobs',
        'view_applications',
        'manage_pipeline',
        'schedule_interviews',
        'manage_assessments',
        'manage_offers',
        'view_analytics',
      ],
    },
    status: { type: String, enum: ['active', 'inactive', 'suspended'], default: 'active' },
  },
  { timestamps: true }
);

export const EmployerProfile = mongoose.model<IEmployerProfile>(
  'EmployerProfile',
  employerProfileSchema
);
