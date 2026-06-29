import openai from '../config/openai.js';
import { semanticSearch } from '../services/qdrantService.js';

/**
 * Conducts conversational career coaching using semantic context retrieved from Qdrant
 * @param {string} userId - User ID
 * @param {Object} profile - User profile document
 * @param {string} userMessage - Chat message
 * @returns {Promise<string>} Career Coach response
 */
export const runCareerCoachChat = async (userId, profile, userMessage) => {
  // 1. Search Qdrant for relevant semantic context (e.g. matching resume info, advice, or applied jobs)
  console.log(`[Career Coach RAG] Retrieving context from Qdrant for query: "${userMessage.slice(0, 40)}..."`);
  const hits = await semanticSearch(userMessage, 4, {
    must: [
      { key: 'userId', match: { value: userId.toString() } }
    ]
  });

  const contextText = hits.map(hit => `- Retrieved context: ${hit.text}`).join('\n');

  // 2. Draft target prompt for OpenAI
  const prompt = `
    You are an expert executive Career Coach AI named Coach.
    You assist the user with resume improvements, job searches, skill roadmaps, cover letters, and professional growth.
    
    User Profile:
    - Current Title: "${profile?.personalInfo?.title || 'Not specified'}"
    - Skills: ${JSON.stringify(profile?.skills || [])}
    
    ${contextText ? `Semantic context retrieved from user files:\n${contextText}\n` : ''}
    
    User query: "${userMessage}"
    
    Provide a professional, motivating, and actionable advice response. Use markdown formatting. Keep the advice concise and clear.
  `;

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }]
    });

    return response.choices[0].message.content.trim();
  } catch (error) {
    console.error('Career Coach Agent Error:', error.message);
    return `Coach is currently offline. Please try again in a few moments. (Error: ${error.message})`;
  }
};
