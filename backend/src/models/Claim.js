import mongoose from 'mongoose';
const claimSchema = new mongoose.Schema({
  itemId: { type: mongoose.Schema.Types.ObjectId, ref: 'Item', required: true, index: true },
  claimantId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  ownershipExplanation: { type: String, required: true, trim: true, minlength: 20, maxlength: 1500 },
  identifyingDetails: { type: String, required: true, trim: true, maxlength: 500 },
  supportingInfo: { type: String, trim: true, maxlength: 500, default: '' },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  reviewedAt: Date,
  adminNote: { type: String, maxlength: 300, default: '' },
}, { timestamps: { createdAt: true, updatedAt: false } });
claimSchema.index({ itemId: 1, claimantId: 1 }, { unique: true }); // one claim per student per item
// Safety net against races: at most ONE approved claim can ever exist for an item.
claimSchema.index({ itemId: 1 }, { unique: true, partialFilterExpression: { status: 'approved' }, name: 'one_approved_claim_per_item' });
export default mongoose.model('Claim', claimSchema);
