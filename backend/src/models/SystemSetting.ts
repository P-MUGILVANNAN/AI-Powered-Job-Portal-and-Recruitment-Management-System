import mongoose, { Document, Schema } from 'mongoose';

export interface ISystemSetting extends Document {
  key: string;
  value: unknown;
  category: string;
  description?: string;
  updatedBy?: mongoose.Types.ObjectId;
  status: 'active';
  createdAt: Date;
  updatedAt: Date;
}

const systemSettingSchema = new Schema<ISystemSetting>(
  {
    key: { type: String, required: true, unique: true, trim: true, index: true },
    value: { type: Schema.Types.Mixed, required: true },
    category: { type: String, default: 'general', index: true },
    description: String,
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    status: { type: String, enum: ['active'], default: 'active' },
  },
  { timestamps: true }
);

export const SystemSetting = mongoose.model<ISystemSetting>('SystemSetting', systemSettingSchema);
