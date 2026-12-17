import mongoose, { Document, Schema } from 'mongoose';

export interface ICareerArticle extends Document {
  title: string;
  slug: string;
  summary: string;
  content: string;
  category: string;
  tags: string[];
  authorName: string;
  readTimeMinutes: number;
  coverImageUrl?: string;
  isPublished: boolean;
  status: 'active' | 'archived';
  createdAt: Date;
  updatedAt: Date;
}

const careerArticleSchema = new Schema<ICareerArticle>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    summary: { type: String, required: true },
    content: { type: String, required: true },
    category: { type: String, required: true, index: true },
    tags: { type: [String], default: [] },
    authorName: { type: String, default: 'TalentSphere Editorial' },
    readTimeMinutes: { type: Number, default: 5 },
    coverImageUrl: String,
    isPublished: { type: Boolean, default: true },
    status: { type: String, enum: ['active', 'archived'], default: 'active', index: true },
  },
  { timestamps: true }
);

export const CareerArticle = mongoose.model<ICareerArticle>('CareerArticle', careerArticleSchema);
