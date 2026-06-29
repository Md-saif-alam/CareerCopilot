import openai from '../config/openai.js';

/**
 * Evaluates the profile's ATS compatability
 * @param {Object} profile - User profile document
 * @returns {Promise<{score: number, suggestions: string[]}>}
 */
export const analyzeATS = async (profile) => {
  const prompt = `
    You are an ATS (Applicant Tracking System) Analyzer.
    Analyze the following user profile and resume data.
    Determine:
    1. Overall ATS Score (0 to 100).
    2. Readability & Formatting evaluation.
    3. Missing critical skills based on the profile title.
    4. Actionable improvement suggestions.

    Profile Data:
    ${JSON.stringify({
      title: profile.personalInfo?.title,
      skills: profile.skills,
      experience: profile.experience?.map(e => ({ role: e.role, desc: e.description, achievements: e.achievements })),
      projects: profile.projects?.map(p => ({ title: p.title, desc: p.description, tech: p.technologies }))
    }, null, 2)}

    Format output as a valid JSON object:
    {
      "score": number,
      "suggestions": ["string"]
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
    console.error('ATS Analyzer Agent Error:', error.message);
    return {
      score: 65,
      suggestions: [
        'Ensure experience sections have quantified metrics.',
        'Add more keywords related to your target job title.',
        'Include a clear professional summary section.'
      ]
    };
  }
};
