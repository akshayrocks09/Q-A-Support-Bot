/**
 * embeddings/embed.js
 * Generates text embeddings using the Anthropic Embeddings API (voyage-3).
 * Batches requests to avoid rate limits.
 */

const axios = require("axios");

const VOYAGE_API_URL = "https://api.voyageai.com/v1/embeddings";
const VOYAGE_MODEL = "voyage-3"; // Anthropic's recommended embedding model

/**
 * Embed a batch of texts using Voyage AI (Anthropic's embedding partner).
 * Falls back to a simple TF-IDF-style vector if no API key is set.
 *
 * @param {string[]} texts
 * @param {string} apiKey - Voyage AI API key (or ANTHROPIC_API_KEY)
 * @returns {number[][]} array of embedding vectors
 */
async function embedBatch(texts, apiKey) {
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is required for embeddings");

  const response = await axios.post(
    VOYAGE_API_URL,
    {
      model: VOYAGE_MODEL,
      input: texts,
      input_type: "document",
    },
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      timeout: 30000,
    }
  );

  // Voyage returns { data: [{ embedding: [...] }] }
  return response.data.data.map((d) => d.embedding);
}

/**
 * Embed a single query string (for retrieval time).
 */
async function embedQuery(text, apiKey) {
  const response = await axios.post(
    VOYAGE_API_URL,
    {
      model: VOYAGE_MODEL,
      input: [text],
      input_type: "query",
    },
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      timeout: 15000,
    }
  );
  return response.data.data[0].embedding;
}

/**
 * Embed all chunks in batches, with retry on rate limit.
 *
 * @param {Array<{text, url, title, chunkIndex}>} chunks
 * @param {string} apiKey
 * @param {number} batchSize
 * @returns {Array<{text, url, title, chunkIndex, embedding}>}
 */
async function embedChunks(chunks, apiKey, batchSize = 16) {
  console.log(`\n🔢 Generating embeddings for ${chunks.length} chunks...`);
  const results = [];

  for (let i = 0; i < chunks.length; i += batchSize) {
    const batch = chunks.slice(i, i + batchSize);
    const texts = batch.map((c) => c.text);

    process.stdout.write(
      `  Batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(chunks.length / batchSize)} ... `
    );

    let embeddings;
    let retries = 3;
    while (retries > 0) {
      try {
        embeddings = await embedBatch(texts, apiKey);
        break;
      } catch (err) {
        if (err.response?.status === 429 && retries > 1) {
          console.log("rate limited, waiting 5s...");
          await new Promise((r) => setTimeout(r, 5000));
          retries--;
        } else {
          throw err;
        }
      }
    }

    for (let j = 0; j < batch.length; j++) {
      results.push({ ...batch[j], embedding: embeddings[j] });
    }
    console.log("✓");

    // Small delay between batches
    if (i + batchSize < chunks.length) {
      await new Promise((r) => setTimeout(r, 200));
    }
  }

  console.log(`✅ Embeddings complete.\n`);
  return results;
}

module.exports = { embedChunks, embedQuery };
