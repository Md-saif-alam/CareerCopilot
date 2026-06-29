import Application from '../models/Application.js';
import Job from '../models/Job.js';
import Profile from '../models/Profile.js';
import { generateCoverLetter } from '../agents/coverLetterAgent.js';
import { makeApplicationDecision } from '../agents/applicationDecisionAgent.js';
import { runBrowserAutomation } from '../agents/browserAutomationAgent.js';
import { optimizeResume } from '../agents/resumeBuilderAgent.js';
import { analyzeATS } from '../agents/atsAnalyzerAgent.js';
import { runJobSearchWorkflow } from '../agents/jobSearchAgent.js';
import { runJobRankingWorkflow } from '../agents/jobRankingAgent.js';
import { analyzeProfileWorkflow } from '../agents/profileAnalyzerAgent.js';


export const getApplications = async (req, res) => {
  try {
    const apps = await Application.find({ userId: req.user.id })
      .populate('jobId')
      .sort({ createdAt: -1 });
    res.json(apps);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createApplication = async (req, res) => {
  try {
    const { jobId, notes, status } = req.body;
    const app = await Application.create({
      jobId,
      userId: req.user.id,
      notes,
      status: status || 'ready_to_apply',
      timeline: [{ status: 'Created', description: 'Application tracker initialized.' }]
    });
    
    // Update Job status to 'applied' if applied immediately, or let status sync
    if (status === 'applied') {
      await Job.findByIdAndUpdate(jobId, { status: 'applied' });
    }
    
    res.status(201).json(app);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateApplicationStatus = async (req, res) => {
  try {
    const { status, description } = req.body;
    const app = await Application.findOne({ _id: req.params.id, userId: req.user.id });
    if (!app) return res.status(404).json({ message: 'Application not found' });
    
    app.status = status;
    app.timeline.push({ status, description: description || `Status updated to ${status}` });
    await app.save();

    // Also update associated Job status
    if (['applied', 'failed'].includes(status)) {
      await Job.findByIdAndUpdate(app.jobId, { status: status === 'applied' ? 'applied' : 'saved' });
    }

    res.json(app);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const triggerAutoApply = async (req, res) => {
  const { jobId } = req.body;
  try {
    const job = await Job.findOne({ _id: jobId, userId: req.user.id });
    const profile = await Profile.findOne({ userId: req.user.id });
    
    if (!job) return res.status(404).json({ message: 'Job not found' });
    if (!profile) return res.status(400).json({ message: 'Profile not found' });

    // 1. Application Decision Agent
    console.log(`Running Decision Agent for Job: ${job.title}...`);
    const decision = await makeApplicationDecision(profile, job);
    
    if (decision.action === 'skip') {
      return res.json({
        success: false,
        action: 'skip',
        reason: decision.reason,
        message: `Decision Agent chose to skip: ${decision.reason}`
      });
    }

    // 2. Cover Letter Agent
    console.log('Generating customized cover letter...');
    const coverLetterText = await generateCoverLetter(profile, job);

    // Create application log
    let app = await Application.findOne({ jobId, userId: req.user.id });
    if (!app) {
      app = new Application({
        jobId,
        userId: req.user.id,
        status: 'applying',
        coverLetterText,
        timeline: [{ status: 'applying', description: 'Auto-apply sequence initiated.' }]
      });
    } else {
      app.status = 'applying';
      app.coverLetterText = coverLetterText;
      app.timeline.push({ status: 'applying', description: 'Retriggered auto-apply sequence.' });
    }
    await app.save();

    // 3. Browser Automation Agent (Playwright)
    console.log('Starting Playwright automation...');
    
    // We launch this asynchronously so the server doesn't hold the HTTP request open indefinitely
    runBrowserAutomation(req.user.id, job, coverLetterText)
      .then(async (result) => {
        if (result.success) {
          app.status = 'applied';
          app.appliedAt = new Date();
          app.timeline.push({ status: 'applied', description: `Successfully submitted: ${result.message}` });
          await app.save();
          await Job.findByIdAndUpdate(jobId, { status: 'applied' });
        } else {
          app.status = 'failed';
          app.timeline.push({ status: 'failed', description: `Submission failed: ${result.error}` });
          await app.save();
        }
      })
      .catch(async (err) => {
        app.status = 'failed';
        app.timeline.push({ status: 'failed', description: `Automation error: ${err.message}` });
        await app.save();
      });

    res.json({
      success: true,
      action: 'applying',
      message: 'Auto-application process started in the background using Playwright automation.',
      coverLetter: coverLetterText,
      decisionReason: decision.reason
    });
  } catch (error) {
    console.error('Auto-apply trigger error:', error);
    res.status(500).json({ message: error.message });
  }
};

export const runAutopilotPipeline = async (req, res) => {
  try {
    let profile = await Profile.findOne({ userId: req.user.id });
    if (!profile) return res.status(404).json({ message: 'Profile not found. Please register first.' });

    console.log('[Autopilot] Starting Autopilot Pipeline...');

    // Step 1: Optimize Resume (Resume Builder Agent)
    console.log('[Autopilot Step 1] Optimizing resume achievements...');
    const optimizedFields = await optimizeResume(profile);
    profile = await Profile.findOneAndUpdate(
      { userId: req.user.id },
      { $set: optimizedFields },
      { new: true }
    );

    // Step 2: Recalculate ATS (ATS Analyzer Agent)
    console.log('[Autopilot Step 2] Scoring resume ATS match...');
    const atsResult = await analyzeATS(profile);
    profile.atsScore = atsResult.score;
    profile.atsSuggestions = atsResult.suggestions;
    await profile.save();

    // Step 3: Job Search Strategy & Fetch (Job Search Planner & Search Agent)
    console.log('[Autopilot Step 3] Searching job matches...');
    const foundJobs = await runJobSearchWorkflow(req.user.id, profile);
    const savedJobs = [];
    for (const j of foundJobs) {
      const exists = await Job.findOne({ userId: req.user.id, title: j.title, company: j.company });
      if (!exists) {
        const newJ = await Job.create({ ...j, userId: req.user.id });
        savedJobs.push(newJ);
      } else {
        savedJobs.push(exists);
      }
    }

    // Step 4: Rank Jobs (Job Ranking Agent)
    console.log('[Autopilot Step 4] Ranking job listings...');
    const rankedJobs = await runJobRankingWorkflow(req.user.id, profile, savedJobs);
    if (rankedJobs.length === 0) {
      return res.json({ message: 'Autopilot completed. No matching job opportunities found.' });
    }

    // Step 5: Decision Agent evaluates the top matching job
    const topJob = rankedJobs[0];
    console.log(`[Autopilot Step 5] Evaluating top match: ${topJob.title} at ${topJob.company}`);
    const decision = await makeApplicationDecision(profile, topJob);

    if (decision.action === 'skip') {
      return res.json({
        message: `Autopilot completed. Top job (${topJob.title} at ${topJob.company}) was skipped by Decision Agent. Reason: ${decision.reason}`,
        job: topJob
      });
    }

    // Step 6: Cover Letter Agent drafts tailored cover letter
    console.log('[Autopilot Step 6] Generating Cover Letter...');
    const coverLetterText = await generateCoverLetter(profile, topJob);

    // Step 7: Create Application with status "pending_approval"
    let app = await Application.findOne({ jobId: topJob._id, userId: req.user.id });
    if (!app) {
      app = await Application.create({
        jobId: topJob._id,
        userId: req.user.id,
        status: 'pending_approval',
        coverLetterText,
        timeline: [{ status: 'pending_approval', description: 'Autopilot drafted cover letter and paused for human approval.' }]
      });
    } else {
      app.status = 'pending_approval';
      app.coverLetterText = coverLetterText;
      app.timeline.push({ status: 'pending_approval', description: 'Autopilot updated draft cover letter for review.' });
      await app.save();
    }

    // Update job status
    topJob.status = 'matching';
    await topJob.save();

    res.json({
      message: 'Autopilot workflow successfully completed! Draft cover letter and job fit details are pending your approval.',
      application: app,
      job: topJob,
      decisionReason: decision.reason
    });
  } catch (error) {
    console.error('Autopilot error:', error);
    res.status(500).json({ message: error.message });
  }
};

export const approveApplication = async (req, res) => {
  try {
    const app = await Application.findOne({ _id: req.params.id, userId: req.user.id }).populate('jobId');
    if (!app) return res.status(404).json({ message: 'Application tracker not found.' });

    if (app.status !== 'pending_approval') {
      return res.status(400).json({ message: 'Application is not in pending approval state.' });
    }

    app.status = 'applying';
    app.timeline.push({ status: 'applying', description: 'Application approved by user. Initiating Playwright submission...' });
    await app.save();

    // Trigger Playwright browser automation
    runBrowserAutomation(req.user.id, app.jobId, app.coverLetterText)
      .then(async (result) => {
        if (result.success) {
          app.status = 'applied';
          app.appliedAt = new Date();
          app.timeline.push({ status: 'applied', description: `Playwright submission success: ${result.message}` });
          await app.save();
          await Job.findByIdAndUpdate(app.jobId._id, { status: 'applied' });
        } else {
          app.status = 'failed';
          app.timeline.push({ status: 'failed', description: `Playwright automation failure: ${result.error}` });
          await app.save();
        }
      })
      .catch(async (err) => {
        app.status = 'failed';
        app.timeline.push({ status: 'failed', description: `Automation exception: ${err.message}` });
        await app.save();
      });

    res.json({
      message: 'Application approved. Playwright automation is submitting the form in the background.',
      application: app
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

