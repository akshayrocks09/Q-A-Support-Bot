/**
 * api/server.js
 * Express API server with a single /ask endpoint.
 *
 * POST /ask
 *   Body: { "question": "What is Claude?" }
 *   Returns: { "answer": "...", "sources": [...], "chunks_used": 3 }
 */

require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");

const { embedQuery } = require("../embeddings/embed");
const VectorStore = require("../embeddings/vectorStore");
const { generateAnswer } = require("./rag");

// ── Bootstrap ──────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || "./data";
const STORE_PATH = path.join(DATA_DIR, "vector-store.json");

const app = express();
app.use(cors());
app.use(express.json());

// Load vector store once at startup
const store = new VectorStore(STORE_PATH);
try {
  store.load();
} catch (err) {
  console.error(`\n❌ ${err.message}`);
  console.error('Run "npm run setup" to crawl and embed the site first.\n');
  process.exit(1);
}

// ── Routes ─────────────────────────────────────────────────────

/** Health check */
app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    indexed_chunks: store.size,
    timestamp: new Date().toISOString(),
  });
});

/**
 * POST /ask
 * Body: { question: string, top_k?: number }
 */
app.post("/ask", async (req, res) => {
  try {
    const { question, top_k = 5 } = req.body;

    if (!question || typeof question !== "string" || question.trim() === "") {
      return res.status(400).json({ error: "question is required" });
    }

    const trimmedQuestion = question.trim();
    console.log(`\n❓ Question: "${trimmedQuestion}"`);

    // 1. Embed the query
    const apiKey = process.env.ANTHROPIC_API_KEY;
    const queryEmbedding = await embedQuery(trimmedQuestion, apiKey);

    // 2. Retrieve top-k relevant chunks
    const topChunks = store.search(queryEmbedding, top_k, 0.25);

    if (topChunks.length === 0) {
      return res.json({
        answer:
          "I don't have enough information in my knowledge base to answer that question.",
        sources: [],
        chunks_used: 0,
      });
    }

    console.log(
      `📚 Retrieved ${topChunks.length} chunks (top score: ${topChunks[0].score.toFixed(3)})`
    );

    // 3. Generate answer with Claude
    const { answer } = await generateAnswer(trimmedQuestion, topChunks, apiKey);

    // 4. Deduplicate sources
    const sources = [
      ...new Map(topChunks.map((c) => [c.url, { url: c.url, title: c.title }])).values(),
    ];

    console.log(`✅ Answer generated (${answer.length} chars)`);

    res.json({
      answer,
      sources,
      chunks_used: topChunks.length,
    });
  } catch (err) {
    console.error("Error in /ask:", err.message);
    res.status(500).json({ error: "Internal server error", detail: err.message });
  }
});

/** 404 handler */
app.use((_req, res) => {
  res.status(404).json({ error: "Not found. Available endpoints: POST /ask, GET /health" });
});

// ── Start ───────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀 RAG Support Bot running on http://localhost:${PORT}`);
  console.log(`   Indexed chunks : ${store.size}`);
  console.log(`   POST /ask      : answer questions from crawled content`);
  console.log(`   GET  /health   : health check\n`);
});

module.exports = app; // for testing
