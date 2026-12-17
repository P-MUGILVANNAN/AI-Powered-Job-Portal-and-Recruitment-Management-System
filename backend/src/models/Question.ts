import mongoose, { Document, Schema } from 'mongoose';
import { AssessmentCategory } from './Assessment';

export type QuestionType = 'single_choice' | 'multiple_choice' | 'true_false' | 'descriptive';
export type DifficultyLevel = 'easy' | 'medium' | 'hard';

export interface IQuestion extends Document {
  companyId?: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  category: AssessmentCategory;
  questionType: QuestionType;
  difficulty: DifficultyLevel;
  prompt: string;
  options: Array<{ id: string; text: string }>;
  correctAnswers: string[];
  marks: number;
  explanation?: string;
  tags: string[];
  status: 'active' | 'archived';
  createdAt: Date;
  updatedAt: Date;
}

const questionSchema = new Schema<IQuestion>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    category: {
      type: String,
      enum: [
        'aptitude',
        'logical_reasoning',
        'technical_skills',
        'communication',
        'general_employability',
        'job_specific',
      ],
      required: true,
      index: true,
    },
    questionType: {
      type: String,
      enum: ['single_choice', 'multiple_choice', 'true_false', 'descriptive'],
      required: true,
      index: true,
    },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium', index: true },
    prompt: { type: String, required: true },
    options: [
      {
        id: { type: String, required: true },
        text: { type: String, required: true },
      },
    ],
    correctAnswers: { type: [String], default: [] },
    marks: { type: Number, default: 1, min: 1 },
    explanation: String,
    tags: { type: [String], default: [] },
    status: { type: String, enum: ['active', 'archived'], default: 'active', index: true },
  },
  { timestamps: true }
);

export const Question = mongoose.model<IQuestion>('Question', questionSchema);
