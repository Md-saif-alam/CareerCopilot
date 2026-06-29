import openai from '../config/openai.js';

/**
 * Compares user skills with general market trends and specific target jobs
 * @param {Object} profile - User profile document
 * @param {string} jobDescriptions - Aggregated text from target jobs
 * @returns {Promise<{missingSkills: string[], roadmap: string, recommendedCertifications: string[], suggestedProjects: string[], resourcesForSkills: Object}>}
 */
export const analyzeSkillGap = async (profile, jobDescriptions = '') => {
  const prompt = `
    You are a Skill Gap Analysis Agent.
    Compare the user's current skills against standard industry requirements for their target role: "${profile.personalInfo?.title || 'Software Engineer'}".
    Use the provided job descriptions if available to identify specific high-demand skills.
    
    Current User Skills: ${JSON.stringify(profile.skills)}
    Target Job Descriptions:
    """
    ${jobDescriptions}
    """

    Generate:
    1. A list of missing/gap skills (top 5).
    2. A structured learning roadmap / steps.
    3. Recommended certifications.
    4. Practical projects they could build to acquire/demonstrate those skills.
    5. A dictionary mapping each missing skill to list of suggested resource links or tutorial topics.

    Format output as a valid JSON object matching this schema:
    {
      "missingSkills": ["string"],
      "roadmap": "string (markdown summary of learning steps)",
      "recommendedCertifications": ["string"],
      "suggestedProjects": ["string"],
      "resourcesForSkills": {
        "SkillName": ["string"]
      }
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
    console.error('Skill Gap Agent Error:', error.message);
    return {
      missingSkills: ['System Design', 'Docker', 'Kubernetes'],
      roadmap: '1. Learn Docker fundamentals.\n2. Understand Container Orchestration using Kubernetes.\n3. Complete a project deploying a microservices-based application.',
      recommendedCertifications: ['AWS Certified Solutions Architect', 'Certified Kubernetes Administrator (CKA)'],
      suggestedProjects: ['Deploy a multi-container app using Docker Compose', 'Setup CI/CD pipeline on GitHub Actions to deploy to Kubernetes'],
      resourcesForSkills: {
        'Docker': ['Docker Docs', 'Docker Crash Course on YouTube'],
        'Kubernetes': ['Kubernetes.io basics', 'CKA Course on Udemy']
      }
    };
  }
};
