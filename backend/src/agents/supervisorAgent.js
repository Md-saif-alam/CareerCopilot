import openai from '../config/openai.js';
import Profile from '../models/Profile.js';
import Job from '../models/Job.js';
import AgentLog from '../models/AgentLog.js';

// Agent imports to dispatch
import { analyzeProfileWorkflow } from './profileAnalyzerAgent.js';
import { optimizeResume } from './resumeBuilderAgent.js';
import { analyzeATS } from './atsAnalyzerAgent.js';
import { runJobSearchWorkflow } from './jobSearchAgent.js';
import { runJobRankingWorkflow } from './jobRankingAgent.js';
import { generateCoverLetter } from './coverLetterAgent.js';
import { makeApplicationDecision } from './applicationDecisionAgent.js';
import { prepareInterviewQuestions } from './interviewPrepAgent.js';
import { runCareerCoachChat } from './careerCoachAgent.js';

/**
 * Supervisor Agent coordinates all sub-agents
 * @param {string} userId - User ID
 * @param {string} commandText - Natural language user request
 * @returns {Promise<{agentCalled: string, response: any}>}
 */
export const runSupervisorAgent = async (userId, commandText) => {
  const profile = await Profile.findOne({ userId });

  // 1. Plan and reason about user request to decide which agent to run
  const planningPrompt = `
    You are the Supervisor Agent for an AI Career Assistant.
    Analyze the user request and decide which specialized agent workflow is required.
    
    Choose exactly one of the following agent targets:
    - 'profile_analyzer': Only if the user explicitly wants to parse, upload, analyze, or save their resume/profile details into the database.
    - 'resume_builder': Only if the user explicitly wants to rewrite, improve, optimize, or format their resume documents.
    - 'ats_analyzer': Only if the user wants to score, test, or check ATS compatibility of their resume.
    - 'job_search': if the user wants to search, crawl, look up, or plan job listings.
    - 'cover_letter': if the user wants to write, draft, or generate a cover letter.
    - 'interview_prep': if the user wants questions, preparations, HR training, or practice coding problems.
    - 'career_coach': if the user is asking a conversational question, requesting recommendations (like "what is the best job for me"), asking for career advice, chatting, or standard inquiries.

    IMPORTANT: If the user is asking a general or advice-seeking question (e.g. starting with "how", "what", "why", "suggest", "recommend", "advice about"), you must route it to 'career_coach'. Transactional agents like 'profile_analyzer' or 'resume_builder' only modify database records and do not return conversational advice text to the user.

    User Request: "${commandText}"

    Format output as a valid JSON object:
    {
      "selectedAgent": "profile_analyzer" | "resume_builder" | "ats_analyzer" | "job_search" | "cover_letter" | "interview_prep" | "career_coach",
      "reason": "short explanation of why this agent was chosen"
    }
  `;

  let decision = { selectedAgent: 'career_coach', reason: 'Fallback to coach' };
  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: planningPrompt }],
      response_format: { type: 'json_object' }
    });
    decision = JSON.parse(response.choices[0].message.content.trim());
    console.log(`[Supervisor Agent] Decision: ${decision.selectedAgent}. Reason: ${decision.reason}`);
  } catch (error) {
    console.error('[Supervisor Planning Error]:', error.message);
  }

  // Log execution plan in MongoDB
  await AgentLog.create({
    userId,
    agentName: 'Supervisor Agent',
    actionTaken: 'plan_routing',
    details: { commandText, selectedAgent: decision.selectedAgent, reason: decision.reason }
  });

  // 2. Dispatch to the selected agent
  let output;
  switch (decision.selectedAgent) {
    case 'profile_analyzer':
      if (profile && profile.resumeText) {
        output = await analyzeProfileWorkflow(userId, profile.resumeText);
      } else {
        output = 'Please upload a resume first so the profile analyzer can parse it.';
      }
      break;
      
    case 'resume_builder':
      if (!profile) return 'Profile not found. Please register first.';
      const optResult = await optimizeResume(profile);
      const updatedProfile = await Profile.findOneAndUpdate(
        { userId },
        { $set: optResult },
        { new: true }
      );
      output = {
        message: 'Resume optimized successfully by Resume Builder Agent!',
        profile: updatedProfile
      };
      break;

    case 'ats_analyzer':
      if (!profile) return 'Profile not found. Please upload a resume first.';
      const scoreResult = await analyzeATS(profile);
      profile.atsScore = scoreResult.score;
      profile.atsSuggestions = scoreResult.suggestions;
      await profile.save();
      output = {
        message: 'ATS score computed by ATS Analyzer Agent.',
        atsScore: scoreResult.score,
        suggestions: scoreResult.suggestions
      };
      break;

    case 'job_search':
      if (!profile || !profile.skills || profile.skills.length === 0) {
        return 'Please complete your profile or upload a resume to plan a job search.';
      }
      const foundJobs = await runJobSearchWorkflow(userId, profile);
      const saved = [];
      for (const j of foundJobs) {
        const exists = await Job.findOne({ userId, title: j.title, company: j.company });
        if (!exists) {
          const newJ = await Job.create({ ...j, userId });
          saved.push(newJ);
        } else {
          saved.push(exists);
        }
      }
      const ranked = await runJobRankingWorkflow(userId, profile, saved);
      output = {
        message: `Found and ranked ${ranked.length} jobs.`,
        jobs: ranked.slice(0, 5)
      };
      break;

    case 'cover_letter':
      const defaultJob = await Job.findOne({ userId }).sort({ createdAt: -1 });
      if (!profile || !defaultJob) {
        return 'Need a profile and at least one saved job to generate a cover letter.';
      }
      const coverLetter = await generateCoverLetter(profile, defaultJob);
      output = {
        message: `Cover letter generated for ${defaultJob.title} at ${defaultJob.company}.`,
        coverLetter
      };
      break;

    case 'interview_prep':
      const targetJob = await Job.findOne({ userId }).sort({ createdAt: -1 });
      if (!profile || !targetJob) {
        return 'Need a profile and at least one saved job to prepare interview questions.';
      }
      const questions = await prepareInterviewQuestions(profile, targetJob);
      output = {
        message: `Interview questions generated for ${targetJob.title} at ${targetJob.company}.`,
        questions
      };
      break;

    case 'career_coach':
    default:
      output = await runCareerCoachChat(userId, profile, commandText);
      break;
  }

  return {
    agentCalled: decision.selectedAgent,
    reason: decision.reason,
    result: output
  };
};
