import mongoose, { Schema } from 'mongoose';
import type { Types } from 'mongoose';

export const GET_TOGETHER_MEMBERSHIP_ROLES = ['ADMIN', 'MEMBER'] as const;
export const GET_TOGETHER_MEMBERSHIP_STATES = ['ACTIVE', 'PENDING'] as const;

export type GetTogetherMembershipDoc = {
  groupId: Types.ObjectId;
  userId: Types.ObjectId;
  role: (typeof GET_TOGETHER_MEMBERSHIP_ROLES)[number];
  state: (typeof GET_TOGETHER_MEMBERSHIP_STATES)[number];
  invitedBy: Types.ObjectId | null;
  joinedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

const getTogetherMembershipSchema = new Schema(
  {
    groupId: { type: Schema.Types.ObjectId, ref: 'GetTogetherGroup', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: GET_TOGETHER_MEMBERSHIP_ROLES, required: true, default: 'MEMBER' },
    state: { type: String, enum: GET_TOGETHER_MEMBERSHIP_STATES, required: true, default: 'ACTIVE' },
    invitedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    joinedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

getTogetherMembershipSchema.index({ groupId: 1, userId: 1 }, { unique: true });
getTogetherMembershipSchema.index({ userId: 1, state: 1, groupId: 1 });

const GetTogetherMembership: mongoose.Model<GetTogetherMembershipDoc> =
  (mongoose.models.GetTogetherMembership as mongoose.Model<GetTogetherMembershipDoc>)
  || mongoose.model<GetTogetherMembershipDoc>('GetTogetherMembership', getTogetherMembershipSchema);

export default GetTogetherMembership;
