import Profile from '../models/Profile.js';
import { parseResume } from '../services/parserService.js';
import { upsertDocument } from '../services/qdrantService.js';
import { analyzeProfileWorkflow } from '../agents/profileAnalyzerAgent.js';
import { analyzeATS } from '../agents/atsAnalyzerAgent.js';

export const getProfile = async (req, res) => {
  try {
    let profile = await Profile.findOne({ userId: req.user.id });
    if (!profile) {
      profile = await Profile.create({
        userId: req.user.id,
        personalInfo: {
          email: req.user.email,
          name: req.user.email ? req.user.email.split('@')[0] : 'Candidate'
        }
      });
    } else {
      let updated = false;
      if (!profile.personalInfo.email && req.user.email) {
        profile.personalInfo.email = req.user.email;
        updated = true;
      }
      if (!profile.personalInfo.name && req.user.email) {
        profile.personalInfo.name = req.user.email.split('@')[0];
        updated = true;
      }
      if (updated) {
        await profile.save();
      }
    }
    res.json(profile);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateProfile = async (req, res) => {
  try {
    const profile = await Profile.findOneAndUpdate(
      { userId: req.user.id },
      { $set: req.body },
      { new: true, runValidators: true }
    );
    res.json(profile);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const uploadResume = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'No resume file uploaded' });
  }

  try {
    // 1. Parse text from file
    const parsedText = await parseResume(req.file.buffer, req.file.mimetype);
    
    if (!parsedText.trim()) {
      return res.status(400).json({ message: 'Failed to extract text from resume' });
    }

    // 2. Save raw text to Profile
    let profile = await Profile.findOne({ userId: req.user.id });
    if (!profile) {
      profile = new Profile({ userId: req.user.id });
    }
    profile.resumeText = parsedText;
    await profile.save();

    // 3. Index resume text in Qdrant (RAG Pipeline)
    // Chunk resume text by lines or double newlines
    const chunks = parsedText.split(/\n\s*\n/).filter(c => c.trim().length > 10);
    for (let i = 0; i < chunks.length; i++) {
      const chunkId = `${req.user.id.toString().slice(0, 18)}${String(i).padStart(6, '0')}`;
      await upsertDocument(chunkId, chunks[i], {
        userId: req.user.id.toString(),
        type: 'resume',
        chunkIndex: i
      });
    }

    // 4. Trigger Profile Analyzer Agent to parse structure
    const structuredProfile = await analyzeProfileWorkflow(req.user.id, parsedText);

    // 5. Calculate and save initial ATS score & suggestions
    const atsResult = await analyzeATS(structuredProfile);
    structuredProfile.atsScore = atsResult.score;
    structuredProfile.atsSuggestions = atsResult.suggestions;
    await structuredProfile.save();

    res.json({
      message: 'Resume uploaded and analyzed successfully',
      profile: structuredProfile
    });
  } catch (error) {
    console.error('Resume upload error:', error);
    res.status(500).json({ message: error.message });
  }
};
