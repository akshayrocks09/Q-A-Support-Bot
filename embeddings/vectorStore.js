/**
 * embeddings/vectorStore.js
 * Lightweight in-process vector store backed by a JSON file.
 *
 * In production you'd use Pinecone, Qdrant, pgvector, etc.
 * Here we persist to disk and search with cosine similarity in JS —
 * sufficient for up to ~10 000 chunks without performance issues.
 */

const fs = require("fs");
const path = require("path");

/** Cosine similarity between two vectors */
function cosineSimilarity(a, b) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

class VectorStore {
  constructor(storePath) {
    this.storePath = storePath;
    this.chunks = []; // [{ text, url, title, chunkIndex, embedding }]
  }

  /** Persist chunks to disk */
  save() {
    fs.mkdirSync(path.dirname(this.storePath), { recursive: true });
    fs.writeFileSync(this.storePath, JSON.stringify(this.chunks), "utf-8");
    console.log(
      `💾 Vector store saved: ${this.chunks.length} vectors → ${this.storePath}`
    );
  }

  /** Load chunks from disk */
  load() {
    if (!fs.existsSync(this.storePath)) {
      throw new Error(
        `Vector store not found at ${this.storePath}. Run "npm run setup" first.`
      );
    }
    this.chunks = JSON.parse(fs.readFileSync(this.storePath, "utf-8"));
    console.log(
      `📂 Vector store loaded: ${this.chunks.length} vectors from ${this.storePath}`
    );
  }

  /** Add an array of embedded chunks */
  addChunks(chunks) {
    this.chunks.push(...chunks);
  }

  /**
   * Find the top-k most similar chunks to a query embedding.
   *
   * @param {number[]} queryEmbedding
   * @param {number} k - number of results
   * @param {number} minScore - minimum cosine similarity threshold
   * @returns {Array<{text, url, title, chunkIndex, score}>}
   */
  search(queryEmbedding, k = 5, minScore = 0.3) {
    const scored = this.chunks
      .map((chunk) => ({
        text: chunk.text,
        url: chunk.url,
        title: chunk.title,
        chunkIndex: chunk.chunkIndex,
        score: cosineSimilarity(queryEmbedding, chunk.embedding),
      }))
      .filter((c) => c.score >= minScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, k);

    return scored;
  }

  get size() {
    return this.chunks.length;
  }
}

module.exports = VectorStore;
