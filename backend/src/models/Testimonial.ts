import mongoose, { Document, Schema } from 'mongoose';

export interface ITestimonial extends Document {
  authorName: string;
  authorRole: string;
  companyName?: string;
  avatarUrl?: string;
  quote: string;
  rating: number;
  userType: 'job_seeker' | 'employer';
  isFeatured: boolean;
  status: 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

const testimonialSchema = new Schema<ITestimonial>(
  {
    authorName: { type: String, required: true, trim: true },
    authorRole: { type: String, required: true, trim: true },
    companyName: String,
    avatarUrl: String,
    quote: { type: String, required: true },
    rating: { type: Number, default: 5, min: 1, max: 5 },
    userType: { type: String, enum: ['job_seeker', 'employer'], default: 'job_seeker' },
    isFeatured: { type: Boolean, default: true },
    status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
  },
  { timestamps: true }
);

export const Testimonial = mongoose.model<ITestimonial>('Testimonial', testimonialSchema);
