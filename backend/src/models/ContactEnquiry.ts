import mongoose, { Document, Schema } from 'mongoose';

export interface IEnquiryNoteEntry {
  adminId?: mongoose.Types.ObjectId;
  adminName: string;
  note?: string;
  previousStatus?: string;
  updatedStatus?: string;
  nextAction?: string;
  followUpDate?: Date;
  updatedAt: Date;
}

export interface IContactEnquiry extends Document {
  name: string;
  email: string;
  phone?: string;
  enquiryType?: string;
  subject: string;
  message: string;
  status: 'new' | 'in_progress' | 'resolved' | 'archived';
  adminNotes?: string;
  assignedTo?: mongoose.Types.ObjectId;
  followUpDate?: Date;
  nextAction?: string;
  notesHistory: IEnquiryNoteEntry[];
  resolvedBy?: mongoose.Types.ObjectId;
  resolvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const contactEnquirySchema = new Schema<IContactEnquiry>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: String,
    enquiryType: { type: String, default: 'General' },
    subject: { type: String, required: true, trim: true },
    message: { type: String, required: true },
    status: {
      type: String,
      enum: ['new', 'in_progress', 'resolved', 'archived'],
      default: 'new',
      index: true,
    },
    adminNotes: String,
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User' },
    followUpDate: Date,
    nextAction: String,
    notesHistory: {
      type: [
        {
          adminId: { type: Schema.Types.ObjectId, ref: 'User' },
          adminName: String,
          note: String,
          previousStatus: String,
          updatedStatus: String,
          nextAction: String,
          followUpDate: Date,
          updatedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    resolvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    resolvedAt: Date,
  },
  { timestamps: true }
);

export const ContactEnquiry = mongoose.model<IContactEnquiry>(
  'ContactEnquiry',
  contactEnquirySchema
);
