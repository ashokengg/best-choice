import mongoose, { Schema } from 'mongoose';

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

const GetTogetherMemory = mongoose.models.GetTogetherMemory
  || mongoose.model('GetTogetherMemory', getTogetherMemorySchema);

export default GetTogetherMemory;
