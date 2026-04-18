/**
 * api/server.js
 * Express API server with /crawl and /ask endpoints.
 */

// Node 18 polyfill for undici/transformers.js
if (typeof global.File === "undefined") {
  global.File = class { constructor() { throw new Error("File polyfill: Not implemented"); } };
}

require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");

const Crawler = require("../crawler");
const { chunkPages } = require("../embeddings/chunker");
const { embedQuery, embedChunks } = require("../embeddings/embed");
const VectorStore = require("../embeddings/vectorStore");
const { generateAnswer } = require("./rag");

// ── Bootstrap ──────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || "./data";
const STORE_PATH = path.join(DATA_DIR, "vector-store.json");

const app = express();
app.use(cors());
app.use(express.json());

// Load vector store
const store = new VectorStore(STORE_PATH);
if (fs.existsSync(STORE_PATH)) {
  try {
    store.load();
  } catch (err) {
    console.warn("⚠️ Could not load existing vector store:", err.message);
  }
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
 * POST /crawl
 * Inputs: { baseUrl: string, maxPages?: number }
 */
app.post("/crawl", async (req, res) => {
  try {
    const { baseUrl, maxPages = 50 } = req.body;
    if (!baseUrl) return res.status(400).json({ error: "baseUrl is required" });

    console.log(`\n🕸 Initializing crawl for: ${baseUrl}`);
    
    // 1. Crawl (Captures raw HTML, URL, Title)
    const crawler = new Crawler({ baseUrl, maxPages, delayMs: 500 });
    const pages = await crawler.crawl();

    if (pages.length === 0) {
      return res.status(400).json({ error: "No pages could be crawled from the provided URL." });
    }

    // 2. Extraction & Chunking
    // The crawler already cleans text via extractText ($), matching requirements.
    const chunks = chunkPages(pages, 1000, 200);

    // 3. Embedding (Local Transformers)
    const embeddedChunks = await embedChunks(chunks);

    // 4. Update Vector Store
    // Clear old data for a fresh crawl as per implementation plan
    store.chunks = []; 
    store.addChunks(embeddedChunks);
    store.save();

    res.json({
      message: "Crawling and indexing complete.",
      pages_crawled: pages.length,
      chunks_indexed: embeddedChunks.length
    });
  } catch (err) {
    console.error("Error in /crawl:", err);
    res.status(500).json({ error: "Internal server error during crawl", detail: err.message });
  }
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

    if (store.size === 0) {
      return res.status(400).json({ error: "No content indexed. Please run /crawl first." });
    }

    const trimmedQuestion = question.trim();
    console.log(`\n❓ Question: "${trimmedQuestion}"`);

    // 1. Embed the query (Local Transformers)
    const queryEmbedding = await embedQuery(trimmedQuestion);

    // 2. Retrieve top-k relevant chunks
    const topChunks = store.search(queryEmbedding, top_k, 0.1); // Lower threshold for local model

    if (topChunks.length === 0) {
      return res.json({
        answer: "I don't have information about that in my knowledge base.",
        sources: [],
      });
    }

    // 3. Generate answer with Groq (llama-3.3-70b-versatile)
    const apiKey = process.env.GROQ_API_KEY;
    const { answer } = await generateAnswer(trimmedQuestion, topChunks, apiKey);

    // 4. Extract sources (matching metadata names)
    const sources = [
      ...new Set(topChunks.map((c) => c.parentUrl || c.url))
    ];

    console.log(`✅ AI Response generated.`);

    res.json({
      answer,
      sources
    });
  } catch (err) {
    console.error("Error in /ask:", err.message);
    res.status(500).json({ error: "Internal server error", detail: err.message });
  }
});

/** 404 handler */
app.use((_req, res) => {
  res.status(404).json({ error: "Not found. Available endpoints: POST /crawl, POST /ask, GET /health" });
});

// ── Start ───────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀 RAG Support Bot (Groq + Local Embeddings) running on http://localhost:${PORT}`);
  console.log(`   POST /crawl    : Index a website`);
  console.log(`   POST /ask      : Ask questions`);
  console.log(`   GET  /health   : Server status\n`);
});

module.exports = app;
