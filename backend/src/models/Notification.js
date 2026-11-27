import mongoose from 'mongoose';
const notificationSchema = new mongoose.Schema({
  recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, required: true, enum: ['claim_submitted', 'claim_approved', 'claim_rejected', 'potential_match', 'status_changed'] },
  message: { type: String, required: true, maxlength: 300 },
  read: { type: Boolean, default: false },
}, { timestamps: { createdAt: true, updatedAt: false } });
export default mongoose.model('Notification', notificationSchema);
