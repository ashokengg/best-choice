import mongoose, { Schema } from 'mongoose';

export const GET_TOGETHER_EMAIL_JOB_STATUSES = ['PENDING', 'PROCESSING', 'SENT', 'FAILED'] as const;

const getTogetherEmailJobSchema = new Schema({
  groupId: { type: Schema.Types.ObjectId, ref: 'GetTogetherGroup', required: true },
  sourcePersonId: { type: Schema.Types.ObjectId, ref: 'GetTogetherPerson', required: true },
  recipientEmail: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
  displayName: { type: String, trim: true, maxlength: 10, default: '' },
  groupName: { type: String, required: true, trim: true, maxlength: 80 },
  closingMessage: { type: String, trim: true, maxlength: 1000, default: '' },
  memoryUrl: { type: String, required: true, trim: true, maxlength: 500 },
  status: { type: String, enum: GET_TOGETHER_EMAIL_JOB_STATUSES, required: true, default: 'PENDING' },
  attemptCount: { type: Number, min: 0, max: 5, required: true, default: 0 },
  nextAttemptAt: { type: Date, required: true, default: Date.now },
  lockedUntil: { type: Date, default: null },
  lastError: { type: String, trim: true, maxlength: 500, default: '' },
  sentAt: { type: Date, default: null },
}, { timestamps: true });

getTogetherEmailJobSchema.index({ groupId: 1, recipientEmail: 1 }, { unique: true });
getTogetherEmailJobSchema.index({ groupId: 1, status: 1, nextAttemptAt: 1 });

const GetTogetherEmailJob = mongoose.models.GetTogetherEmailJob
  || mongoose.model('GetTogetherEmailJob', getTogetherEmailJobSchema);

export default GetTogetherEmailJob;
