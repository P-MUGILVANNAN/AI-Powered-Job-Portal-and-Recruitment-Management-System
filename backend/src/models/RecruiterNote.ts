import mongoose, { Document, Schema } from 'mongoose';

export interface IRecruiterNote extends Document {
  applicationId: mongoose.Types.ObjectId;
  companyId: mongoose.Types.ObjectId;
  authorId: mongoose.Types.ObjectId;
  content: string;
  previousStatus?: string;
  updatedStatus?: string;
  nextAction?: string;
  followUpDate?: Date;
  isPinned: boolean;
  status: 'active' | 'deleted';
  createdAt: Date;
  updatedAt: Date;
}

const recruiterNoteSchema = new Schema<IRecruiterNote>(
  {
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: 'Application',
      required: true,
      index: true,
    },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: String, required: true, trim: true },
    previousStatus: String,
    updatedStatus: String,
    nextAction: String,
    followUpDate: Date,
    isPinned: { type: Boolean, default: false },
    status: { type: String, enum: ['active', 'deleted'], default: 'active' },
  },
  { timestamps: true }
);

export const RecruiterNote = mongoose.model<IRecruiterNote>('RecruiterNote', recruiterNoteSchema);
