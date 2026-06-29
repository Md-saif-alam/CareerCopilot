import Job from '../models/Job.js';
import Profile from '../models/Profile.js';
import { runJobSearchWorkflow } from '../agents/jobSearchAgent.js';
import { runJobRankingWorkflow } from '../agents/jobRankingAgent.js';

export const getJobs = async (req, res) => {
  try {
    const jobs = await Job.find({ userId: req.user.id }).sort({ aiRating: -1, createdAt: -1 });
    res.json(jobs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getJobById = async (req, res) => {
  try {
    const job = await Job.findOne({ _id: req.params.id, userId: req.user.id });
    if (!job) return res.status(404).json({ message: 'Job not found' });
    res.json(job);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createJob = async (req, res) => {
  try {
    const jobData = { ...req.body, userId: req.user.id };
    const job = await Job.create(jobData);
    res.status(201).json(job);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateJobStatus = async (req, res) => {
  try {
    const job = await Job.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      { status: req.body.status },
      { new: true }
    );
    if (!job) return res.status(404).json({ message: 'Job not found' });
    res.json(job);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const searchJobs = async (req, res) => {
  try {
    const profile = await Profile.findOne({ userId: req.user.id });
    if (!profile || !profile.skills || profile.skills.length === 0) {
      return res.status(400).json({ message: 'Please upload your resume and complete your profile first' });
    }

    // 1. Run Job Search Workflow (Job Search Planning Agent + Job Search Agent)
    console.log(`Starting job search workflow for user ${req.user.id}...`);
    const foundJobs = await runJobSearchWorkflow(req.user.id, profile);
    
    // Save found jobs to DB if not already existing
    const savedJobs = [];
    for (const j of foundJobs) {
      const exists = await Job.findOne({ userId: req.user.id, title: j.title, company: j.company });
      if (!exists) {
        const newJob = new Job({
          userId: req.user.id,
          title: j.title,
          company: j.company,
          salary: j.salary,
          location: j.location,
          description: j.description,
          url: j.url,
          platform: j.platform,
          remoteStatus: j.remoteStatus || 'unknown',
          skillsRequired: j.skillsRequired || [],
          experienceRequired: j.experienceRequired || ''
        });
        await newJob.save();
        savedJobs.push(newJob);
      } else {
        savedJobs.push(exists);
      }
    }

    // 2. Rank all "matching" status jobs using the Job Ranking Agent
    console.log(`Ranking jobs for user ${req.user.id}...`);
    const rankedJobs = await runJobRankingWorkflow(req.user.id, profile, savedJobs);

    // Return the top matched list
    res.json({
      message: `Successfully searched and ranked jobs. Found ${foundJobs.length} new opportunities.`,
      jobs: rankedJobs
    });
  } catch (error) {
    console.error('Job search API error:', error);
    res.status(500).json({ message: error.message });
  }
};
