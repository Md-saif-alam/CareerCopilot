import Profile from '../models/Profile.js';
import Job from '../models/Job.js';
import Application from '../models/Application.js';
import Interview from '../models/Interview.js';
import AgentLog from '../models/AgentLog.js';
import { runCareerCoachChat } from '../agents/careerCoachAgent.js';
import { optimizeResume } from '../agents/resumeBuilderAgent.js';
import { analyzeATS } from '../agents/atsAnalyzerAgent.js';
import { analyzeSkillGap } from '../agents/skillGapAgent.js';
import { generateResumePDF } from '../services/pdfService.js';
import { runSupervisorAgent } from '../agents/supervisorAgent.js';


export const careerCoachChat = async (req, res) => {
  const { message } = req.body;
  if (!message) return res.status(400).json({ message: 'Message is required' });

  try {
    const profile = await Profile.findOne({ userId: req.user.id });
    const reply = await runCareerCoachChat(req.user.id, profile, message);
    
    // Log Agent action
    await AgentLog.create({
      userId: req.user.id,
      agentName: 'Career Coach Agent',
      actionTaken: 'chat_response',
      details: { query: message, length: reply.length }
    });

    res.json({ reply });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const triggerSupervisor = async (req, res) => {
  const { message } = req.body;
  if (!message) return res.status(400).json({ message: 'Command message is required' });

  try {
    const response = await runSupervisorAgent(req.user.id, message);
    res.json(response);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const optimizeUserResume = async (req, res) => {
  try {
    let profile = await Profile.findOne({ userId: req.user.id });
    if (!profile) return res.status(404).json({ message: 'Profile not found' });

    console.log('Optimizing resume achievements and layout...');
    const optimizedProfileData = await optimizeResume(profile);

    // Save optimized profile
    profile = await Profile.findOneAndUpdate(
      { userId: req.user.id },
      { $set: optimizedProfileData },
      { new: true }
    );

    // Calculate updated ATS score
    console.log('Re-analyzing ATS match...');
    const atsResult = await analyzeATS(profile);
    profile.atsScore = atsResult.score;
    profile.atsSuggestions = atsResult.suggestions;
    await profile.save();

    await AgentLog.create({
      userId: req.user.id,
      agentName: 'Resume Builder + ATS Analyzer',
      actionTaken: 'optimize_resume',
      details: { atsScore: atsResult.score }
    });

    res.json({
      message: 'Resume optimized successfully',
      profile
    });
  } catch (error) {
    console.error('Resume optimization error:', error);
    res.status(500).json({ message: error.message });
  }
};

export const getResumePDF = async (req, res) => {
  try {
    const profile = await Profile.findOne({ userId: req.user.id });
    if (!profile) return res.status(404).json({ message: 'Profile not found' });

    const pdfBuffer = await generateResumePDF(profile);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=resume.pdf');
    res.send(pdfBuffer);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getSkillGapAnalysis = async (req, res) => {
  try {
    const profile = await Profile.findOne({ userId: req.user.id });
    if (!profile) return res.status(404).json({ message: 'Profile not found' });

    // Find any saved jobs to check standard market skills
    const jobs = await Job.find({ userId: req.user.id }).limit(10);
    const jobDescriptions = jobs.map(j => j.description || '').join('\n');

    console.log('Performing skill gap analysis...');
    const gapAnalysis = await analyzeSkillGap(profile, jobDescriptions);

    // Update profile learning progress with missing skills if not already there
    const currentProgressSkills = profile.learningProgress.map(p => p.skill.toLowerCase());
    gapAnalysis.missingSkills.forEach(skill => {
      if (!currentProgressSkills.includes(skill.toLowerCase())) {
        profile.learningProgress.push({
          skill,
          status: 'Not Started',
          resources: gapAnalysis.resourcesForSkills[skill] || ['Online Documentation']
        });
      }
    });
    await profile.save();

    await AgentLog.create({
      userId: req.user.id,
      agentName: 'Skill Gap Analysis Agent',
      actionTaken: 'skill_gap_analysis',
      details: { missingSkillsCount: gapAnalysis.missingSkills.length }
    });

    res.json({
      gapAnalysis,
      learningProgress: profile.learningProgress
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getDashboardAnalytics = async (req, res) => {
  try {
    const profile = await Profile.findOne({ userId: req.user.id });
    const jobs = await Job.find({ userId: req.user.id });
    const apps = await Application.find({ userId: req.user.id });
    const interviews = await Interview.find({ userId: req.user.id });

    // Applications status aggregates
    const appStats = {
      ready_to_apply: 0,
      applying: 0,
      applied: 0,
      failed: 0
    };
    apps.forEach(a => {
      if (appStats[a.status] !== undefined) {
        appStats[a.status]++;
      }
    });

    // Learning progress aggregates
    const skillStats = {
      completed: 0,
      in_progress: 0,
      not_started: 0
    };
    if (profile && profile.learningProgress) {
      profile.learningProgress.forEach(p => {
        const s = p.status.toLowerCase().replace(' ', '_');
        if (skillStats[s] !== undefined) {
          skillStats[s]++;
        }
      });
    }

    res.json({
      atsScore: profile ? profile.atsScore : 0,
      totalJobsMatched: jobs.length,
      applications: appStats,
      interviewsCount: interviews.length,
      skills: skillStats
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
