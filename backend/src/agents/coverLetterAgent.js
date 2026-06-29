import openai from '../config/openai.js';

/**
 * Generates a tailored cover letter for a job description
 * @param {Object} profile - User profile document
 * @param {Object} job - Job document
 * @returns {Promise<string>} Cover letter text
 */
export const generateCoverLetter = async (profile, job) => {
  const prompt = `
    You are a professional Cover Letter Writer.
    Write a highly tailored, persuasive, and professional cover letter.
    Align the user's specific experience and skills with the job description.
    Ensure it starts with standard cover letter greetings, addresses the company name if available, and highlights the user's fit for the role.

    User Profile:
    - Name: "${profile.personalInfo?.name}"
    - Current Title: "${profile.personalInfo?.title}"
    - Skills: ${JSON.stringify(profile.skills)}
    - Key Achievements: ${JSON.stringify(profile.experience?.map(e => e.achievements || []).flat() || [])}

    Job Posting:
    - Title: "${job.title}"
    - Company: "${job.company}"
    - Location: "${job.location}"
    - Description: "${job.description}"

    Output only the plain-text cover letter. Do not add markdown blocks (like \`\`\`text) around it.
  `;

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }]
    });

    return response.choices[0].message.content.trim();
  } catch (error) {
    console.error('Cover Letter Agent Error:', error.message);
    return `Dear Hiring Team at ${job.company},\n\nI am writing to express my strong interest in the ${job.title} position. With my background in software development and skills including ${profile.skills.slice(0, 5).join(', ')}, I am confident I would be a great fit for your team.\n\nSincerely,\n${profile.personalInfo?.name || 'Applicant'}`;
  }
};
