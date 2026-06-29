import OpenAI from 'openai';
import dotenv from 'dotenv';

dotenv.config();

const apiKey = process.env.OPENAI_API_KEY;

if (!apiKey) {
  console.warn("WARNING: OPENAI_API_KEY is not defined in the environment. AI features will fail.");
}

const openai = new OpenAI({
  apiKey: apiKey || 'DUMMY_KEY',
});

export default openai;
