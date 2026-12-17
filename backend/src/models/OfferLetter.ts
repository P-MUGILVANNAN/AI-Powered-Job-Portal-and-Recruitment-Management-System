import mongoose, { Document, Schema } from 'mongoose';

export type OfferStatus =
  | 'draft'
  | 'sent'
  | 'accepted'
  | 'rejected'
  | 'expired'
  | 'withdrawn'
  | 'joined';

export interface IOfferLetter extends Document {
  applicationId: mongoose.Types.ObjectId;
  jobId: mongoose.Types.ObjectId;
  companyId: mongoose.Types.ObjectId;
  candidateId: mongoose.Types.ObjectId;
  issuedBy: mongoose.Types.ObjectId;
  candidateName: string;
  companyName: string;
  designation: string;
  department?: string;
  salaryPackage: {
    amount: number;
    currency: string;
    period: 'annual' | 'monthly';
    breakdown?: string;
  };
  joiningDate: Date;
  employmentType: string;
  workLocation: string;
  offerValidityDate: Date;
  termsAndConditions: string;
  status: OfferStatus;
  sentAt?: Date;
  respondedAt?: Date;
  candidateRemarks?: string;
  joinedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const offerLetterSchema = new Schema<IOfferLetter>(
  {
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: 'Application',
      required: true,
      unique: true,
      index: true,
    },
    jobId: { type: Schema.Types.ObjectId, ref: 'Job', required: true },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    candidateId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    issuedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    candidateName: { type: String, required: true },
    companyName: { type: String, required: true },
    designation: { type: String, required: true },
    department: String,
    salaryPackage: {
      amount: { type: Number, required: true },
      currency: { type: String, default: 'USD' },
      period: { type: String, enum: ['annual', 'monthly'], default: 'annual' },
      breakdown: String,
    },
    joiningDate: { type: Date, required: true },
    employmentType: { type: String, required: true },
    workLocation: { type: String, required: true },
    offerValidityDate: { type: Date, required: true },
    termsAndConditions: { type: String, required: true },
    status: {
      type: String,
      enum: ['draft', 'sent', 'accepted', 'rejected', 'expired', 'withdrawn', 'joined'],
      default: 'draft',
      index: true,
    },
    sentAt: Date,
    respondedAt: Date,
    candidateRemarks: String,
    joinedAt: Date,
  },
  { timestamps: true }
);

export const OfferLetter = mongoose.model<IOfferLetter>('OfferLetter', offerLetterSchema);
