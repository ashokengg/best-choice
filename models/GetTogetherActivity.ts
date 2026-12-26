import mongoose, { Schema } from 'mongoose';

const getTogetherActivitySchema = new Schema(
  {
    groupId: { type: Schema.Types.ObjectId, ref: 'GetTogetherGroup', required: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true, enum: ['DESTINATION_FINALIZED', 'DESTINATION_CHANGED', 'DESTINATION_SUGGESTED', 'DESTINATION_COMMENTED', 'GROUP_STATUS_CHANGED', 'GROUP_COMPLETED', 'INVITATION_CREATED', 'INVITATION_REVOKED', 'MEMBER_ROLE_CHANGED', 'MEMBER_REMOVED', 'MEMBER_JOINED'] },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true },
);

getTogetherActivitySchema.index({ groupId: 1, createdAt: -1 });

const GetTogetherActivity = mongoose.models.GetTogetherActivity
  || mongoose.model('GetTogetherActivity', getTogetherActivitySchema);

export default GetTogetherActivity;
