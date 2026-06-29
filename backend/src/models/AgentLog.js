import mongoose from 'mongoose';

const agentLogSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  agentName: { type: String, required: true },
  actionTaken: { type: String, required: true },
  details: mongoose.Schema.Types.Mixed,
  timestamp: {
    type: Date,
    default: Date.now
  }
});

export default mongoose.model('AgentLog', agentLogSchema);
