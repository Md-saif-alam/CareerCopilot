import Interview from '../models/Interview.js';
import Job from '../models/Job.js';
import Profile from '../models/Profile.js';
import { prepareInterviewQuestions } from '../agents/interviewPrepAgent.js';

export const getInterviews = async (req, res) => {
  try {
    const interviews = await Interview.find({ userId: req.user.id })
      .populate('jobId')
      .sort({ date: 1 });
    res.json(interviews);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createInterview = async (req, res) => {
  try {
    const { jobId, title, date, location, notes } = req.body;
    const interview = await Interview.create({
      jobId,
      userId: req.user.id,
      title,
      date,
      location,
      notes
    });
    res.status(201).json(interview);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const prepareInterview = async (req, res) => {
  try {
    const interview = await Interview.findOne({ _id: req.params.id, userId: req.user.id });
    if (!interview) return res.status(404).json({ message: 'Interview not found' });

    const job = await Job.findById(interview.jobId);
    const profile = await Profile.findOne({ userId: req.user.id });

    if (!job || !profile) {
      return res.status(400).json({ message: 'Associated job or profile not found.' });
    }

    console.log(`Generating interview prep material for ${interview.title}...`);
    const questions = await prepareInterviewQuestions(profile, job);
    
    interview.questions = questions;
    await interview.save();

    res.json(interview);
  } catch (error) {
    console.error('Interview preparation error:', error);
    res.status(500).json({ message: error.message });
  }
};

export const updateInterview = async (req, res) => {
  try {
    const interview = await Interview.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      { $set: req.body },
      { new: true }
    );
    if (!interview) return res.status(404).json({ message: 'Interview not found' });
    res.json(interview);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
