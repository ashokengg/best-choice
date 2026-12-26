import mongoose, { Schema } from 'mongoose';
import type { Types } from 'mongoose';

export const GET_TOGETHER_GROUP_STATUSES = ['ACTIVE', 'ON_HOLD', 'COMPLETED'] as const;
export type GetTogetherGroupStatus = (typeof GET_TOGETHER_GROUP_STATUSES)[number];

export type GetTogetherGroupStatusHistoryEntry = {
  fromStatus: GetTogetherGroupStatus;
  toStatus: GetTogetherGroupStatus;
  reason: string;
  changedBy: Types.ObjectId;
  changedAt: Date;
};

export type GetTogetherGroupFinalDestinationHistoryEntry = {
  previousDestinationId: Types.ObjectId | null;
  destinationId: Types.ObjectId;
  reason: string;
  changedBy: Types.ObjectId;
  changedAt: Date;
};

export type GetTogetherGroupDoc = {
  userId: Types.ObjectId;
  name: string;
  eventDate: Date | null;
  eventLocation: string;
  eventNotes: string;
  status: GetTogetherGroupStatus;
  onHoldReason: string;
  statusChangedAt: Date | null;
  statusChangedBy: Types.ObjectId | null;
  statusHistory: GetTogetherGroupStatusHistoryEntry[];
  completedAt: Date | null;
  completedBy: Types.ObjectId | null;
  closingMessage: string;
  closeIdempotencyKey: string;
  memoryId: Types.ObjectId | null;
  pinyoEnabled: boolean;
  finalDestinationId: Types.ObjectId | null;
  finalDestinationHistory: GetTogetherGroupFinalDestinationHistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
};

const statusHistorySchema = new Schema(
  {
    fromStatus: { type: String, enum: GET_TOGETHER_GROUP_STATUSES, required: true },
    toStatus: { type: String, enum: GET_TOGETHER_GROUP_STATUSES, required: true },
    reason: { type: String, trim: true, maxlength: 250, default: '' },
    changedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    changedAt: { type: Date, required: true, default: Date.now },
  },
  { _id: false },
);

const finalDestinationHistorySchema = new Schema(
  {
    previousDestinationId: { type: Schema.Types.ObjectId, ref: 'GetTogetherDestination', default: null },
    destinationId: { type: Schema.Types.ObjectId, ref: 'GetTogetherDestination', required: true },
    reason: { type: String, trim: true, maxlength: 250, default: '' },
    changedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    changedAt: { type: Date, required: true, default: Date.now },
  },
  { _id: false },
);

const getTogetherGroupSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 80 },
    eventDate: { type: Date, default: null },
    eventLocation: { type: String, trim: true, maxlength: 160, default: '' },
    eventNotes: { type: String, trim: true, maxlength: 500, default: '' },
    status: { type: String, enum: GET_TOGETHER_GROUP_STATUSES, required: true, default: 'ACTIVE', index: true },
    onHoldReason: { type: String, trim: true, maxlength: 250, default: '' },
    statusChangedAt: { type: Date, default: Date.now },
    statusChangedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    statusHistory: { type: [statusHistorySchema], default: [] },
    completedAt: { type: Date, default: null },
    completedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    closingMessage: { type: String, trim: true, maxlength: 1000, default: '' },
    closeIdempotencyKey: { type: String, trim: true, maxlength: 128, default: '' },
    memoryId: { type: Schema.Types.ObjectId, ref: 'GetTogetherMemory', default: null },
    pinyoEnabled: { type: Boolean, default: false },
    finalDestinationId: { type: Schema.Types.ObjectId, ref: 'GetTogetherDestination', default: null },
    finalDestinationHistory: { type: [finalDestinationHistorySchema], default: [] },
  },
  { timestamps: true },
);

getTogetherGroupSchema.index({ userId: 1, createdAt: 1 });
getTogetherGroupSchema.index({ userId: 1, status: 1 });

const GetTogetherGroup: mongoose.Model<GetTogetherGroupDoc> =
  (mongoose.models.GetTogetherGroup as mongoose.Model<GetTogetherGroupDoc>)
  || mongoose.model<GetTogetherGroupDoc>('GetTogetherGroup', getTogetherGroupSchema);

export default GetTogetherGroup;
