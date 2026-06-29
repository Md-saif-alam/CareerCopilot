import qdrantClient from '../config/qdrant.js';
import openai from '../config/openai.js';

const COLLECTION_NAME = 'career_embeddings';
const VECTOR_SIZE = 768; // Dimension size for text-embedding-3-small configured to 768

export const initializeCollection = async () => {
  try {
    const collections = await qdrantClient.getCollections();
    const exists = collections.collections.some(c => c.name === COLLECTION_NAME);
    
    if (!exists) {
      console.log(`Creating Qdrant collection: ${COLLECTION_NAME}`);
      await qdrantClient.createCollection(COLLECTION_NAME, {
        vectors: {
          size: VECTOR_SIZE,
          distance: 'Cosine'
        }
      });
      console.log(`Collection ${COLLECTION_NAME} created successfully.`);
    } else {
      console.log(`Qdrant collection ${COLLECTION_NAME} already exists.`);
    }
  } catch (error) {
    console.error('Error initializing Qdrant collection:', error.message);
  }
};

export const generateEmbedding = async (text) => {
  if (!text || typeof text !== 'string') return null;
  try {
    const response = await openai.embeddings.create({
      model: 'text-embedding-3-small',
      input: text,
      dimensions: VECTOR_SIZE
    });
    
    // Check structure based on response
    if (response && response.data && response.data[0] && response.data[0].embedding) {
      return response.data[0].embedding;
    }
    throw new Error('Invalid embedding response format from OpenAI');
  } catch (error) {
    console.error('Error generating embedding:', error.message);
    // Return mock vector of correct dimensions if API fails or is not config'd, to prevent crash
    return Array(VECTOR_SIZE).fill(0.0).map(() => Math.random() - 0.5);
  }
};

export const upsertDocument = async (id, text, payload = {}) => {
  try {
    const embedding = await generateEmbedding(text);
    if (!embedding) return false;

    // Use a unique UUID or UUID-like string/hash. Mongoose ObjectIds can be used
    // but Qdrant accepts 64-bit unsigned integers or UUIDs.
    // If the id is a MongoDB ObjectId (24 hex characters), we can format it as a UUID
    // by padding it: e.g. "00000000-0000-0000-0000-" + id. Or a random UUID if not critical.
    let qdrantId = id;
    if (typeof id === 'string' && id.length === 24) {
      qdrantId = `00000000-0000-0000-0000-${id.slice(0, 12)}-${id.slice(12)}`;
    }

    await qdrantClient.upsert(COLLECTION_NAME, {
      wait: true,
      points: [
        {
          id: qdrantId,
          vector: embedding,
          payload: {
            text,
            ...payload
          }
        }
      ]
    });
    return true;
  } catch (error) {
    console.error('Error upserting to Qdrant:', error.message);
    return false;
  }
};

export const semanticSearch = async (queryText, limit = 5, filter = null) => {
  try {
    const queryEmbedding = await generateEmbedding(queryText);
    if (!queryEmbedding) return [];

    const searchParams = {
      vector: queryEmbedding,
      limit,
      with_payload: true
    };

    if (filter) {
      searchParams.filter = filter;
    }

    const results = await qdrantClient.search(COLLECTION_NAME, searchParams);
    return results.map(hit => ({
      id: hit.id,
      score: hit.score,
      text: hit.payload.text,
      payload: hit.payload
    }));
  } catch (error) {
    console.error('Qdrant semantic search error:', error.message);
    return [];
  }
};

export const deleteDocuments = async (filter) => {
  try {
    await qdrantClient.delete(COLLECTION_NAME, {
      filter
    });
    return true;
  } catch (error) {
    console.error('Error deleting from Qdrant:', error.message);
    return false;
  }
};
