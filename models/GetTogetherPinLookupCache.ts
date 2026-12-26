import mongoose, { Schema } from 'mongoose';

const placeSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  address: { type: String, required: true, trim: true, maxlength: 300 },
}, { _id: false });

const getTogetherPinLookupCacheSchema = new Schema({
  pinCode: { type: String, required: true, unique: true, match: /^[1-9]\d{5}$/ },
  summary: { type: String, required: true, trim: true, maxlength: 1000 },
  places: { type: [placeSchema], default: [] },
  sourceLabel: { type: String, required: true, trim: true, maxlength: 120 },
  expiresAt: { type: Date, required: true },
}, { timestamps: true });

getTogetherPinLookupCacheSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const GetTogetherPinLookupCache = mongoose.models.GetTogetherPinLookupCache
  || mongoose.model('GetTogetherPinLookupCache', getTogetherPinLookupCacheSchema);

export default GetTogetherPinLookupCache;
