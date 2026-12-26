import mongoose, { Schema } from 'mongoose';

const getTogetherDeletionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    groupId: { type: Schema.Types.ObjectId, ref: 'GetTogetherGroup', required: true },
    personId: { type: Schema.Types.ObjectId, required: true },
    personName: { type: String, required: true, trim: true, maxlength: 80 },
    reason: { type: String, required: true, trim: true, minlength: 1, maxlength: 250 },
  },
  { timestamps: true },
);

getTogetherDeletionSchema.index({ userId: 1, createdAt: -1 });

const GetTogetherDeletion = mongoose.models.GetTogetherDeletion || mongoose.model('GetTogetherDeletion', getTogetherDeletionSchema);

export default GetTogetherDeletion;
