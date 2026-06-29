import mongoose from 'mongoose';

const experienceSchema = new mongoose.Schema({
  company: { type: String, required: true },
  role: { type: String, required: true },
  location: String,
  startDate: String,
  endDate: String, // "Present" or Date string
  description: String,
  achievements: [String]
});

const projectSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: String,
  technologies: [String],
  githubLink: String,
  liveLink: String
});

const educationSchema = new mongoose.Schema({
  school: { type: String, required: true },
  degree: String,
  fieldOfStudy: String,
  startDate: String,
  endDate: String
});

const certificationSchema = new mongoose.Schema({
  name: { type: String, required: true },
  issuer: String,
  date: String,
  link: String
});

const profileSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  personalInfo: {
    name: { type: String, default: '' },
    title: { type: String, default: '' },
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
    location: { type: String, default: '' },
    website: { type: String, default: '' },
    github: { type: String, default: '' },
    linkedin: { type: String, default: '' }
  },
  skills: [String],
  experience: [experienceSchema],
  projects: [projectSchema],
  education: [educationSchema],
  certifications: [certificationSchema],
  careerGoals: {
    preferredRoles: [String],
    preferredSalary: { type: String, default: '' },
    preferredLocations: [String],
    remotePreference: {
      type: String,
      enum: ['remote', 'hybrid', 'onsite', 'any'],
      default: 'any'
    },
    summary: { type: String, default: '' }
  },
  resumeText: { type: String, default: '' },
  atsScore: { type: Number, default: 0 },
  atsSuggestions: [String],
  learningProgress: [{
    skill: String,
    status: { type: String, enum: ['Not Started', 'In Progress', 'Completed'], default: 'Not Started' },
    resources: [String]
  }],
  createdAt: {
    type: Date,
    default: Date.now
  }
});

export default mongoose.model('Profile', profileSchema);
