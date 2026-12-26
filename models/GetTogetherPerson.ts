import mongoose, { Schema } from 'mongoose';
import type { Types } from 'mongoose';

export const GET_TOGETHER_GENDERS = ['Woman', 'Man', 'Non-binary', 'Prefer not to say'] as const;
export const GET_TOGETHER_RELATIONSHIP_STATUSES = ['Married', 'Not married'] as const;

export type GetTogetherPersonDoc = {
  userId: Types.ObjectId;
  groupId: Types.ObjectId;
  name: string;
  gender: (typeof GET_TOGETHER_GENDERS)[number];
  instagram: string;
  linkedin: string;
  contactEmail: string;
  emailConsent: boolean;
  passion: string;
  relationshipStatus: (typeof GET_TOGETHER_RELATIONSHIP_STATUSES)[number];
  image: string;
  favoriteSongTitle: string;
  favoriteSongUrl: string;
  favoriteSongAudio: string;
  pinyoSound: string;
  createdAt: Date;
  updatedAt: Date;
};

const getTogetherPersonSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    groupId: { type: Schema.Types.ObjectId, ref: 'GetTogetherGroup', required: true, index: true },
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 10 },
    gender: { type: String, required: true, enum: GET_TOGETHER_GENDERS },
    instagram: { type: String, required: false, trim: true, maxlength: 2048, default: '' },
    linkedin: { type: String, required: false, trim: true, maxlength: 2048, default: '' },
    contactEmail: { type: String, required: false, trim: true, lowercase: true, maxlength: 254, default: '' },
    emailConsent: { type: Boolean, required: true, default: false },
    passion: { type: String, required: true, trim: true, minlength: 1, maxlength: 250 },
    relationshipStatus: { type: String, required: true, enum: GET_TOGETHER_RELATIONSHIP_STATUSES },
    image: { type: String, required: false, default: '', maxlength: 3000000 },
    favoriteSongTitle: { type: String, trim: true, maxlength: 120, default: '' },
    favoriteSongUrl: { type: String, trim: true, maxlength: 2048, default: '' },
    favoriteSongAudio: { type: String, maxlength: 400000, default: '' },
    pinyoSound: { type: String, maxlength: 400000, default: '' },
  },
  { timestamps: true },
);

getTogetherPersonSchema.index({ userId: 1, groupId: 1, createdAt: 1 });

const GetTogetherPerson: mongoose.Model<GetTogetherPersonDoc> =
  (mongoose.models.GetTogetherPerson as mongoose.Model<GetTogetherPersonDoc>)
  || mongoose.model<GetTogetherPersonDoc>('GetTogetherPerson', getTogetherPersonSchema);

export default GetTogetherPerson;
