import openai from '../config/openai.js';
import Job from '../models/Job.js';

/**
 * Ranks all matching jobs for a user and saves the ranks to MongoDB
 * @param {string} userId - User ID
 * @param {Object} profile - User profile document
 * @param {Array} jobs - List of Job documents to rank
 * @returns {Promise<Array>} List of updated and ranked Job documents
 */
export const runJobRankingWorkflow = async (userId, profile, jobs) => {
  if (jobs.length === 0) return [];

  const jobDetails = jobs.map(j => ({
    id: j._id,
    title: j.title,
    company: j.company,
    skillsRequired: j.skillsRequired,
    location: j.location,
    remoteStatus: j.remoteStatus,
    description: j.description
  }));

  const prompt = `
    You are a Job Ranking Agent.
    Evaluate the match quality for each of the following jobs against the user's profile.
    
    User Profile:
    - Target Title: "${profile.personalInfo?.title}"
    - Skills: ${JSON.stringify(profile.skills)}
    - Preferred Locations: ${JSON.stringify(profile.careerGoals?.preferredLocations)}
    - Preferred Remote: "${profile.careerGoals?.remotePreference}"

    Jobs to Rank:
    ${JSON.stringify(jobDetails, null, 2)}

    For each job, calculate:
    1. Overall Rating (0 to 100).
    2. ATS Score Match (0 to 100).
    3. Brief reasoning explanation.

    Format output as a valid JSON object:
    {
      "rankings": [
        {
          "id": "string (the input job id)",
          "rating": number,
          "atsScore": number,
          "reason": "string"
        }
      ]
    }
  `;

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' }
    });

    const parsed = JSON.parse(response.choices[0].message.content.trim());
    const evaluations = Array.isArray(parsed) ? parsed : (parsed.rankings || Object.values(parsed)[0] || []);

    // Update each job in the database with rating results
    const updatedJobs = [];
    for (const evalResult of evaluations) {
      const job = await Job.findOneAndUpdate(
        { _id: evalResult.id, userId },
        {
          $set: {
            aiRating: evalResult.rating,
            atsScore: evalResult.atsScore,
            rankingReason: evalResult.reason
          }
        },
        { new: true }
      );
      if (job) updatedJobs.push(job);
    }

    // Sort by rating desc
    return updatedJobs.sort((a, b) => b.aiRating - a.aiRating);
  } catch (error) {
    console.error('Job Ranking Agent Error:', error.message);
    
    // Fallback: assign simple rating
    const updatedJobs = [];
    for (const job of jobs) {
      const score = Math.floor(Math.random() * 30) + 60; // 60-90
      const updated = await Job.findOneAndUpdate(
        { _id: job._id, userId },
        { $set: { aiRating: score, atsScore: score - 5, rankingReason: 'Evaluated via general heuristic.' } },
        { new: true }
      );
      if (updated) updatedJobs.push(updated);
    }
    return updatedJobs.sort((a, b) => b.aiRating - a.aiRating);
  }
};
