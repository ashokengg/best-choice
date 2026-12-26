import mongoose, { Schema } from 'mongoose';

const getTogetherDestinationCommentSchema = new Schema(
  {
    groupId: { type: Schema.Types.ObjectId, ref: 'GetTogetherGroup', required: true },
    destinationId: { type: Schema.Types.ObjectId, ref: 'GetTogetherDestination', required: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true, trim: true, minlength: 1, maxlength: 500 },
  },
  { timestamps: true },
);

getTogetherDestinationCommentSchema.index({ groupId: 1, destinationId: 1, createdAt: 1 });

const GetTogetherDestinationComment = mongoose.models.GetTogetherDestinationComment
  || mongoose.model('GetTogetherDestinationComment', getTogetherDestinationCommentSchema);

export default GetTogetherDestinationComment;
