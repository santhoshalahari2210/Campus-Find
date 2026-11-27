import mongoose from 'mongoose';
export const CATEGORIES = ['Bags', 'Electronics', 'Keys', 'Bottles', 'Headphones', 'ID Cards', 'Books', 'Clothing', 'Other'];
const itemSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, minlength: 3, maxlength: 100 },
  category: { type: String, required: true, enum: CATEGORIES },
  description: { type: String, required: true, trim: true, maxlength: 1000 },
  location: { type: String, required: true, trim: true, maxlength: 100 },
  eventDate: { type: Date, required: true },
  imageUrl: { type: String, default: '' },
  listingType: { type: String, required: true, enum: ['lost', 'found'] },
  status: { type: String, enum: ['open', 'claim_pending', 'resolved'], default: 'open' },
  isSample: { type: Boolean, default: false }, // true for seeded demo records
  reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
}, { timestamps: true });
itemSchema.index({ listingType: 1, status: 1, createdAt: -1 });
itemSchema.index({ title: 'text', description: 'text' });
export default mongoose.model('Item', itemSchema);
