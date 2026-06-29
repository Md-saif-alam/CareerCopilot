import { QdrantClient } from '@qdrant/js-client-rest';
import dotenv from 'dotenv';

dotenv.config();

const qdrantUrl = process.env.QDRANT_URL || 'http://127.0.0.1:6333';
const apiKey = process.env.QDRANT_API_KEY;

console.log(`Initializing Qdrant Client at ${qdrantUrl}`);

const qdrantClient = new QdrantClient({
  url: qdrantUrl,
  ...(apiKey && { apiKey })
});

export default qdrantClient;
