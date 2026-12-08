import { Schema, model } from 'mongoose';
import { AppSettings } from '../types';

interface SettingDocument extends Partial<AppSettings> {
  key: string;
}

const settingSchema = new Schema<SettingDocument>(
  {
    key: { type: String, required: true, unique: true },
    systemPrompt: { type: String },
    fallbackMessage: { type: String },
    chatModel: { type: String, trim: true },
    temperature: { type: Number },
    topK: { type: Number },
    chunkSize: { type: Number },
    chunkOverlap: { type: Number },
    dailyMessageLimit: { type: Number },
    dailyUploadLimit: { type: Number },
  },
  { timestamps: true }
);

const SettingCollection = model<SettingDocument>('Setting', settingSchema);

const SETTINGS_KEY = 'app';

export const settingModel = {
  get: async (): Promise<Partial<AppSettings>> => {
    const doc = await SettingCollection.findOne({ key: SETTINGS_KEY }).lean().exec();
    return (doc as Partial<AppSettings> | null) ?? {};
  },

  save: async (settings: AppSettings): Promise<void> => {
    await SettingCollection.updateOne({ key: SETTINGS_KEY }, { $set: settings }, { upsert: true }).exec();
  },
};
