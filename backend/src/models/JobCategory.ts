import mongoose, { Document, Schema } from 'mongoose';

export interface IJobCategory extends Document {
  name: string;
  slug: string;
  description?: string;
  icon?: string;
  displayOrder: number;
  isTrending: boolean;
  status: 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

const jobCategorySchema = new Schema<IJobCategory>(
  {
    name: { type: String, required: true, unique: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    description: String,
    icon: String,
    displayOrder: { type: Number, default: 0 },
    isTrending: { type: Boolean, default: false },
    status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
  },
  { timestamps: true }
);

export const JobCategory = mongoose.model<IJobCategory>('JobCategory', jobCategorySchema);
