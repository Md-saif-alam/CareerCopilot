import openai from '../config/openai.js';

/**
 * Generates custom interview preparation questions
 * @param {Object} profile - User profile document
 * @param {Object} job - Job document
 * @returns {Promise<Array>} List of questions objects
 */
export const prepareInterviewQuestions = async (profile, job) => {
  const prompt = `
    You are an Interview Preparation Agent.
    Generate a set of 8 highly targeted interview questions for the following job role, tailored to the applicant's experience.
    Include:
    - 2 Coding questions (relevant to user skills)
    - 2 System Design / Technical questions
    - 2 Behavioral questions (STAR method based)
    - 2 General HR questions

    Applicant Profile:
    - Title: "${profile.personalInfo?.title}"
    - Skills: ${JSON.stringify(profile.skills)}
    - Experience: ${JSON.stringify(profile.experience?.map(e => ({ role: e.role, company: e.company })))}

    Job Details:
    - Title: "${job.title}"
    - Company: "${job.company}"
    - Description: "${job.description}"

    Format output as a valid JSON object:
    {
      "questions": [
        {
          "question": "string",
          "type": "technical" | "behavioral" | "hr" | "coding",
          "suggestedAnswer": "string detailing the key points to cover in response"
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

    // OpenAI json_object always returns an object, so ensure it parses the root structure correctly
    const parsed = JSON.parse(response.choices[0].message.content.trim());
    return Array.isArray(parsed) ? parsed : (parsed.questions || Object.values(parsed)[0] || []);
  } catch (error) {
    console.error('Interview Prep Agent Error:', error.message);
    return [
      {
        question: 'Explain your experience with React and Node.js backend development.',
        type: 'technical',
        suggestedAnswer: 'Explain event loop, asynchronous operations, state management in React, and API integration.'
      },
      {
        question: 'Describe a time you faced a difficult coding bug. How did you resolve it?',
        type: 'behavioral',
        suggestedAnswer: 'Use the STAR method: Describe the Situation, the Task, your Action (debugging, logs, stack overflow, test cases), and the Result.'
      }
    ];
  }
};
