import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  message: { type: String, required: true },
  type: {
    type: String,
    enum: ['email', 'system', 'both'],
    default: 'system'
  },
  readStatus: { type: Boolean, default: false },
  sentAt: {
    type: Date,
    default: Date.now
  }
});

export default mongoose.model('Notification', notificationSchema);
