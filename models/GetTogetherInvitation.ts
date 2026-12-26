import mongoose, { Schema } from 'mongoose';

const getTogetherInvitationSchema = new Schema(
  {
    groupId: { type: Schema.Types.ObjectId, ref: 'GetTogetherGroup', required: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    tokenHash: { type: String, required: true, unique: true, select: false },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    acceptedAt: { type: Date, default: null },
    acceptedByUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
);

getTogetherInvitationSchema.index({ groupId:  1, createdAt: -1 });

const GetTogetherInvitation = mongoose.models.GetTogetherInvitation
  || mongoose.model('GetTogetherInvitation', getTogetherInvitationSchema);

export default GetTogetherInvitation;
