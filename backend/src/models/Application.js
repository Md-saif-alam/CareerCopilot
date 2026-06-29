import mongoose from 'mongoose';

const timelineEventSchema = new mongoose.Schema({
  status: String,
  description: String,
  timestamp: { type: Date, default: Date.now }
});

const applicationSchema = new mongoose.Schema({
  jobId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Job',
    required: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  resumePath: String,
  coverLetterText: String,
  status: {
    type: String,
    enum: ['pending_approval', 'ready_to_apply', 'applying', 'applied', 'failed'],
    default: 'pending_approval'
  },
  appliedAt: Date,
  notes: String,
  timeline: [timelineEventSchema],
  createdAt: {
    type: Date,
    default: Date.now
  }
});

export default mongoose.model('Application', applicationSchema);
