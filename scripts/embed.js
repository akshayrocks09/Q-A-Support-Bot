#!/usr/bin/env node
/**
 * scripts/embed.js
 * Step 2: Chunk the crawled pages, generate embeddings, save vector store.
 *
 * Usage: npm run embed
 */

require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { chunkPages } = require("../embeddings/chunker");
const { embedChunks } = require("../embeddings/embed");
const VectorStore = require("../embeddings/vectorStore");

async function main() {
  const dataDir = process.env.DATA_DIR || "./data";
  const pagesPath = path.join(dataDir, "pages.json");
  const storePath = path.join(dataDir, "vector-store.json");
  const chunkSize = parseInt(process.env.CHUNK_SIZE || "1000", 10);
  const chunkOverlap = parseInt(process.env.CHUNK_OVERLAP || "200", 10);
  const apiKey = process.env.ANTHROPIC_API_KEY;

  console.log("=".repeat(60));
  console.log("RAG Support Bot — Step 2: Embed & Index");
  console.log("=".repeat(60));

  // Load crawled pages
  if (!fs.existsSync(pagesPath)) {
    console.error(`❌ ${pagesPath} not found. Run "npm run crawl" first.`);
    process.exit(1);
  }

  const pages = JSON.parse(fs.readFileSync(pagesPath, "utf-8"));
  console.log(`📄 Loaded ${pages.length} pages from ${pagesPath}`);

  // Chunk
  const chunks = chunkPages(pages, chunkSize, chunkOverlap);

  // Embed
  if (!apiKey) {
    console.error("❌ ANTHROPIC_API_KEY not set in .env");
    process.exit(1);
  }
  const embeddedChunks = await embedChunks(chunks, apiKey);

  // Save to vector store
  const store = new VectorStore(storePath);
  store.addChunks(embeddedChunks);
  store.save();

  console.log(`\n✅ Done! Vector store has ${store.size} entries.`);
  console.log("\nNext step: npm start");
}

main().catch((err) => {
  console.error("Fatal error:", err.message);
  process.exit(1);
});
