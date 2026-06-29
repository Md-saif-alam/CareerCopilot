import openai from '../config/openai.js';

/**
 * Decides whether to auto-apply, skip, or ask user for confirmation
 * @param {Object} profile - User profile document
 * @param {Object} job - Job document
 * @returns {Promise<{action: 'apply' | 'skip' | 'ask', reason: string}>}
 */
export const makeApplicationDecision = async (profile, job) => {
  const prompt = `
    You are an Application Decision Agent.
    Evaluate the compatibility of the user profile with the job description.
    Decide the action to take:
    - 'apply': If matching rating and skills match is highly compatible.
    - 'skip': If the job has clear mismatching requirements (e.g. requires visa sponsorship, completely different language stack, mismatching seniority level).
    - 'ask': If it is a decent match but has some questionable elements (e.g., location is slightly far, or missing 1 core technology).

    User Skills: ${JSON.stringify(profile.skills)}
    User Title: "${profile.personalInfo?.title}"
    User Remote Preference: "${profile.careerGoals?.remotePreference}"

    Job Details:
    - Title: "${job.title}"
    - Company: "${job.company}"
    - Remote Status: "${job.remoteStatus}"
    - Required Skills: ${JSON.stringify(job.skillsRequired)}
    - Description: "${job.description}"

    Format output as a valid JSON object:
    {
      "action": "apply" | "skip" | "ask",
      "reason": "string explaining the decision detail"
    }
  `;

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' }
    });

    return JSON.parse(response.choices[0].message.content.trim());
  } catch (error) {
    console.error('Application Decision Agent Error:', error.message);
    return {
      action: 'ask',
      reason: 'Decision agent fallback due to processing timeout.'
    };
  }
};
