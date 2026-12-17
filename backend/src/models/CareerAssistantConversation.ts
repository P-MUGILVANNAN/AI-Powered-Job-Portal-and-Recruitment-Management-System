import mongoose, { Document, Schema } from 'mongoose';

export interface ICareerAssistantConversation extends Document {
  candidateId: mongoose.Types.ObjectId;
  messages: Array<{
    role: 'user' | 'assistant';
    content: string;
    timestamp: Date;
    suggestedActions?: Array<{ label: string; route: string }>;
  }>;
  status: 'active' | 'cleared';
  createdAt: Date;
  updatedAt: Date;
}

const careerAssistantConversationSchema = new Schema<ICareerAssistantConversation>(
  {
    candidateId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    messages: [
      {
        role: { type: String, enum: ['user', 'assistant'], required: true },
        content: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
        suggestedActions: [
          {
            label: String,
            route: String,
          },
        ],
      },
    ],
    status: { type: String, enum: ['active', 'cleared'], default: 'active' },
  },
  { timestamps: true }
);

export const CareerAssistantConversation = mongoose.model<ICareerAssistantConversation>(
  'CareerAssistantConversation',
  careerAssistantConversationSchema
);
