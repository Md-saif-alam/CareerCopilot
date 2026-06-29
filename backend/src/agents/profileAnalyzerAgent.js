import openai from '../config/openai.js';
import Profile from '../models/Profile.js';

/**
 * Analyzes raw resume text and populates the user profile in MongoDB
 * @param {string} userId - User ID
 * @param {string} resumeText - Raw text from resume
 * @returns {Promise<Object>} The updated Profile document
 */
export const analyzeProfileWorkflow = async (userId, resumeText) => {
  const prompt = `
    Analyze the following raw resume text and extract the details as structured JSON.
    Do your best to infer the fields accurately. Format the output as a valid JSON object matching this schema:
    {
      "personalInfo": {
        "name": "string",
        "title": "string",
        "phone": "string",
        "email": "string",
        "location": "string",
        "website": "string",
        "github": "string",
        "linkedin": "string"
      },
      "skills": ["string"],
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
      "education": [
        {
          "school": "string",
          "degree": "string",
          "fieldOfStudy": "string",
          "startDate": "string",
          "endDate": "string"
        }
      ],
      "certifications": [
        {
          "name": "string",
          "issuer": "string",
          "date": "string",
          "link": "string"
        }
      ],
      "careerGoals": {
        "summary": "string"
      }
    }

    Resume Text:
    """
    ${resumeText}
    """
  `;

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' }
    });

    const parsedData = JSON.parse(response.choices[0].message.content.trim());

    // Update the profile in the database
    const updatedProfile = await Profile.findOneAndUpdate(
      { userId },
      {
        $set: {
          personalInfo: parsedData.personalInfo || {},
          skills: parsedData.skills || [],
          experience: parsedData.experience || [],
          projects: parsedData.projects || [],
          education: parsedData.education || [],
          certifications: parsedData.certifications || [],
          'careerGoals.summary': parsedData.careerGoals?.summary || ''
        }
      },
      { new: true }
    );

    return updatedProfile;
  } catch (error) {
    console.log('Profile Analyzer Agent Error:', error.message);
    throw new Error(`Failed to analyze resume structure: ${error.message}`);
  }
};
