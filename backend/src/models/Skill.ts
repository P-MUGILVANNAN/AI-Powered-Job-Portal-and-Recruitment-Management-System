import mongoose, { Document, Schema } from 'mongoose';

export interface ISkill extends Document {
  name: string;
  normalizedName: string;
  category: string;
  type: 'technical' | 'soft' | 'domain' | 'tool';
  aliases: string[];
  status: 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

const skillSchema = new Schema<ISkill>(
  {
    name: { type: String, required: true, trim: true },
    normalizedName: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    category: { type: String, required: true, index: true },
    type: { type: String, enum: ['technical', 'soft', 'domain', 'tool'], default: 'technical' },
    aliases: { type: [String], default: [] },
    status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
  },
  { timestamps: true }
);

export const Skill = mongoose.model<ISkill>('Skill', skillSchema);
