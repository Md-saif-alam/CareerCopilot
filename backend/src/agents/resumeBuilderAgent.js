import openai from '../config/openai.js';

/**
 * Optimizes the user's resume experience description and achievements
 * @param {Object} profile - User profile document
 * @returns {Promise<Object>} Optimized profile properties
 */
export const optimizeResume = async (profile) => {
  const prompt = `
    You are an expert resume builder and executive career agent.
    Optimize the user's professional summary, experience description/achievements, and projects.
    Improve grammar, use strong action verbs, quantify achievements (e.g. increase performance by X%, reduce time by Y%), and optimize for ATS keyword indexing.
    
    Current Profile Data:
    ${JSON.stringify({
      personalInfo: profile.personalInfo,
      skills: profile.skills,
      experience: profile.experience,
      projects: profile.projects,
      careerGoals: profile.careerGoals
    }, null, 2)}

    Format the output as a valid JSON object matching this schema structure:
    {
      "experience": [
        {
          "company": "string",
          "role": "string",
          "location": "string",
          "startDate": "string",
          "endDate": "string",
          "description": "string",
          "achievements": ["string"]
        }
      ],
      "projects": [
        {
          "title": "string",
          "description": "string",
          "technologies": ["string"],
          "githubLink": "string",
          "liveLink": "string"
        }
      ],
      "careerGoals": {
        "summary": "string"
      }
    }
  `;

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' }
    });

    const optimizedData = JSON.parse(response.choices[0].message.content.trim());
    return {
      experience: optimizedData.experience || profile.experience,
      projects: optimizedData.projects || profile.projects,
      'careerGoals.summary': optimizedData.careerGoals?.summary || profile.careerGoals.summary
    };
  } catch (error) {
    console.error('Resume Builder Agent Error:', error.message);
    throw new Error('Failed to optimize resume.');
  }
};
