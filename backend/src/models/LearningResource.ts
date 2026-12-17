import mongoose, { Document, Schema } from 'mongoose';

export interface ILearningResource extends Document {
  title: string;
  provider: string;
  url: string;
  skillTags: string[];
  level: 'beginner' | 'intermediate' | 'advanced';
  resourceType: 'course' | 'article' | 'video' | 'documentation' | 'project';
  status: 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

const learningResourceSchema = new Schema<ILearningResource>(
  {
    title: { type: String, required: true, trim: true },
    provider: { type: String, required: true },
    url: { type: String, required: true },
    skillTags: { type: [String], default: [], index: true },
    level: { type: String, enum: ['beginner', 'intermediate', 'advanced'], default: 'intermediate' },
    resourceType: {
      type: String,
      enum: ['course', 'article', 'video', 'documentation', 'project'],
      default: 'course',
    },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  },
  { timestamps: true }
);

export const LearningResource = mongoose.model<ILearningResource>(
  'LearningResource',
  learningResourceSchema
);
