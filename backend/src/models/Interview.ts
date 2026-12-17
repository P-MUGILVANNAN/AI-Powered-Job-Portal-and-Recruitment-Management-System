import mongoose, { Document, Schema } from 'mongoose';

export type InterviewType = 'hr' | 'technical' | 'managerial' | 'final';
export type InterviewMode = 'online' | 'offline' | 'telephonic';
export type InterviewStatus =
  | 'scheduled'
  | 'confirmed'
  | 'rescheduled'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export interface IInterview extends Document {
  applicationId: mongoose.Types.ObjectId;
  jobId: mongoose.Types.ObjectId;
  companyId: mongoose.Types.ObjectId;
  candidateId: mongoose.Types.ObjectId;
  interviewerId: mongoose.Types.ObjectId;
  interviewerName: string;
  interviewType: InterviewType;
  interviewMode: InterviewMode;
  interviewDate: Date;
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  startDateTime: Date;
  endDateTime: Date;
  timeZone: string;
  meetingLink?: string;
  location?: string;
  instructions?: string;
  candidateConfirmation: 'pending' | 'confirmed' | 'declined';
  status: InterviewStatus;
  cancellationReason?: string;
  reminderSent: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const interviewSchema = new Schema<IInterview>(
  {
    applicationId: { type: Schema.Types.ObjectId, ref: 'Application', required: true, index: true },
    jobId: { type: Schema.Types.ObjectId, ref: 'Job', required: true, index: true },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    candidateId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    interviewerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    interviewerName: { type: String, required: true },
    interviewType: {
      type: String,
      enum: ['hr', 'technical', 'managerial', 'final'],
      default: 'technical',
    },
    interviewMode: {
      type: String,
      enum: ['online', 'offline', 'telephonic'],
      default: 'online',
    },
    interviewDate: { type: Date, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    startDateTime: { type: Date, required: true, index: true },
    endDateTime: { type: Date, required: true, index: true },
    timeZone: { type: String, default: 'UTC' },
    meetingLink: String,
    location: String,
    instructions: String,
    candidateConfirmation: {
      type: String,
      enum: ['pending', 'confirmed', 'declined'],
      default: 'pending',
    },
    status: {
      type: String,
      enum: ['scheduled', 'confirmed', 'rescheduled', 'completed', 'cancelled', 'no_show'],
      default: 'scheduled',
      index: true,
    },
    cancellationReason: String,
    reminderSent: { type: Boolean, default: false },
  },
  { timestamps: true }
);

interviewSchema.index({ interviewerId: 1, startDateTime: 1, endDateTime: 1 });

export const Interview = mongoose.model<IInterview>('Interview', interviewSchema);
