import mongoose, { Schema } from 'mongoose';

export const GET_TOGETHER_GROUP_STATUSES = ['ACTIVE', 'ON_HOLD', 'COMPLETED'] as const;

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

const GetTogetherGroup = mongoose.models.GetTogetherGroup || mongoose.model('GetTogetherGroup', getTogetherGroupSchema);

export default GetTogetherGroup;
