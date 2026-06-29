import mongoose from 'mongoose';

const jobSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  title: { type: String, required: true },
  company: { type: String, required: true },
  salary: String,
  experienceRequired: String,
  skillsRequired: [String],
  description: String,
  location: String,
  remoteStatus: {
    type: String,
    enum: ['remote', 'hybrid', 'onsite', 'any', 'unknown'],
    default: 'unknown'
  },
  url: String,
  platform: String,
  status: {
    type: String,
    enum: ['matching', 'saved', 'applied', 'rejected', 'offered', 'skipped'],
    default: 'matching'
  },
  atsScore: { type: Number, default: 0 },
  aiRating: { type: Number, default: 0 }, // Rating out of 100
  rankingReason: String,
  createdAt: {
    type: Date,
    default: Date.now
  }
});

export default mongoose.model('Job', jobSchema);
