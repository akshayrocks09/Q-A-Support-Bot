/**
 * embeddings/embed.js
 * Generates text embeddings locally using Transformers.js (all-MiniLM-L6-v2).
 * No external API key required for search/retrieval.
 */

let extractor = null;

/**
 * Initialize the embedding pipeline (singleton) using dynamic import for ESM.
 */
async function getExtractor() {
  if (!extractor) {
    console.log("📥 Loading local embedding model (Xenova/all-MiniLM-L6-v2)...");
    const { pipeline } = await import("@xenova/transformers");
    extractor = await pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2");
    console.log("✅ Model loaded.");
  }
  return extractor;
}

/**
 * Embed a single text string using local model.
 *
 * @param {string} text
 * @returns {number[]} embedding vector
 */
async function embedText(text) {
  const model = await getExtractor();
  const output = await model(text, { pooling: "mean", normalize: true });
  return Array.from(output.data);
}

/**
 * Embed a batch of texts for indexing.
 *
 * @param {string[]} texts
 * @returns {number[][]} array of embedding vectors
 */
async function embedBatch(texts) {
  const model = await getExtractor();
  const results = [];
  
  for (const text of texts) {
    const output = await model(text, { pooling: "mean", normalize: true });
    results.push(Array.from(output.data));
  }
  
  return results;
}

/**
 * Embed a single query string (for retrieval time).
 */
async function embedQuery(text) {
  return await embedText(text);
}

/**
 * Embed all chunks in batches.
 *
 * @param {Array<{text, url, title, chunkIndex}>} chunks
 * @returns {Array<{text, url, title, chunkId, parentUrl, pageTitle, embedding}>}
 */
async function embedChunks(chunks) {
  console.log(`\n🔢 Generating local embeddings for ${chunks.length} chunks...`);
  const results = [];

  for (let i = 0; i < chunks.length; i++) {
    process.stdout.write(`  Processing chunk ${i + 1}/${chunks.length} ... `);
    
    // As per brief requirements, ensure local metadata structure matches exactly
    const embedding = await embedText(chunks[i].text);
    
    results.push({
      chunkId: `chunk-${i}`,
      parentUrl: chunks[i].url,
      pageTitle: chunks[i].title,
      text: chunks[i].text,
      embedding: embedding
    });
    
    console.log("✓");
  }

  console.log(`✅ Embeddings complete.\n`);
  return results;
}

module.exports = { embedChunks, embedQuery, embedText };
