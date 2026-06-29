import mongoose from 'mongoose';

const interviewQuestionSchema = new mongoose.Schema({
  question: String,
  type: { type: String, enum: ['technical', 'behavioral', 'hr', 'coding'] },
  suggestedAnswer: String,
  userAnswer: String,
  feedback: String
});

const interviewSchema = new mongoose.Schema({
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
  title: { type: String, required: true },
  date: { type: Date, required: true },
  location: String,
  remindersSent: { type: Boolean, default: false },
  notes: String,
  questions: [interviewQuestionSchema],
  feedback: String,
  createdAt: {
    type: Date,
    default: Date.now
  }
});

export default mongoose.model('Interview', interviewSchema);
