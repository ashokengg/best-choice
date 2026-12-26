import mongoose, { Schema } from 'mongoose';

const getTogetherDestinationSchema = new Schema(
  {
    groupId: { type: Schema.Types.ObjectId, ref: 'GetTogetherGroup', required: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    address: { type: String, required: true, trim: true, maxlength: 400 },
    latitude: { type: Number, min: -90, max: 90, default: null },
    longitude: { type: Number, min: -180, max: 180, default: null },
    placeId: { type: String, trim: true, maxlength: 200, default: '' },
    notes: { type: String, trim: true, maxlength: 500, default: '' },
    suggestedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

getTogetherDestinationSchema.index({ groupId: 1, createdAt: 1 });

const GetTogetherDestination = mongoose.models.GetTogetherDestination
  || mongoose.model('GetTogetherDestination', getTogetherDestinationSchema);

export default GetTogetherDestination;
