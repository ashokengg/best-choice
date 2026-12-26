import mongoose, { Schema } from 'mongoose';
import type { Types } from 'mongoose';

export type GetTogetherMemoryMemberSnapshot = {
  personId: Types.ObjectId;
  displayName: string;
  description: string;
  photoPersonId: Types.ObjectId;
  favoriteSongTitle: string;
  favoriteSongAudio: string;
  sequence: number;
};

export type GetTogetherMemoryDoc = {
  groupId: Types.ObjectId;
  createdBy: Types.ObjectId;
  title: string;
  closingMessage: string;
  memberSnapshots: GetTogetherMemoryMemberSnapshot[];
  endingSongPersonId: Types.ObjectId | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
};

const memberSnapshotSchema = new Schema(
  {
    personId: { type: Schema.Types.ObjectId, ref: 'GetTogetherPerson', required: true },
    displayName: { type: String, required: true, trim: true, maxlength: 10 },
    description: { type: String, required: true, trim: true, maxlength: 250 },
    photoPersonId: { type: Schema.Types.ObjectId, ref: 'GetTogetherPerson', required: true },
    favoriteSongTitle: { type: String, trim: true, maxlength: 120, default: '' },
    favoriteSongAudio: { type: String, maxlength: 400000, default: '' },
    sequence: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const getTogetherMemorySchema = new Schema(
  {
    groupId: { type: Schema.Types.ObjectId, ref: 'GetTogetherGroup', required: true, unique: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    closingMessage: { type: String, trim: true, maxlength: 1000, default: '' },
    memberSnapshots: { type: [memberSnapshotSchema], default: [] },
    endingSongPersonId: { type: Schema.Types.ObjectId, ref: 'GetTogetherPerson', default: null },
    version: { type: Number, required: true, default: 1 },
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true },
);

const GetTogetherMemory: mongoose.Model<GetTogetherMemoryDoc> =
  (mongoose.models.GetTogetherMemory as mongoose.Model<GetTogetherMemoryDoc>)
  || mongoose.model<GetTogetherMemoryDoc>('GetTogetherMemory', getTogetherMemorySchema);

export default GetTogetherMemory;
