import mongoose, { Document, Schema } from 'mongoose';

export interface IRecruitmentTeam extends Document {
  companyId: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId;
  invitedBy: mongoose.Types.ObjectId;
  name: string;
  email: string;
  roleTitle: string;
  permissions: string[];
  inviteStatus: 'pending' | 'accepted' | 'revoked';
  status: 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

const recruitmentTeamSchema = new Schema<IRecruitmentTeam>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    invitedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    roleTitle: { type: String, required: true, trim: true },
    permissions: {
      type: [String],
      default: ['view_applications', 'manage_pipeline', 'schedule_interviews'],
    },
    inviteStatus: {
      type: String,
      enum: ['pending', 'accepted', 'revoked'],
      default: 'accepted',
    },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  },
  { timestamps: true }
);

recruitmentTeamSchema.index({ companyId: 1, email: 1 }, { unique: true });

export const RecruitmentTeam = mongoose.model<IRecruitmentTeam>(
  'RecruitmentTeam',
  recruitmentTeamSchema
);
