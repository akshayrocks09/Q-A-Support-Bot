#!/usr/bin/env node
/**
 * scripts/crawl.js
 * Step 1: Crawl the target website and save pages to disk.
 *
 * Usage: npm run crawl
 *        CRAWL_URL=https://example.com npm run crawl
 */

require("dotenv").config();
const fs = require("fs");
const path = require("path");
const Crawler = require("../crawler");

async function main() {
  const baseUrl = process.env.CRAWL_URL || "https://docs.anthropic.com";
  const maxPages = parseInt(process.env.MAX_PAGES || "50", 10);
  const dataDir = process.env.DATA_DIR || "./data";
  const outputPath = path.join(dataDir, "pages.json");

  console.log("=".repeat(60));
  console.log("RAG Support Bot — Step 1: Web Crawl");
  console.log("=".repeat(60));
  console.log(`Target URL : ${baseUrl}`);
  console.log(`Max pages  : ${maxPages}`);
  console.log(`Output     : ${outputPath}`);
  console.log("=".repeat(60) + "\n");

  const crawler = new Crawler({ baseUrl, maxPages, delayMs: 600 });
  const pages = await crawler.crawl();

  if (pages.length === 0) {
    console.error("❌ No pages crawled. Check the URL and try again.");
    process.exit(1);
  }

  // Save to disk
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(pages, null, 2), "utf-8");

  console.log(`\n📦 Saved ${pages.length} pages to ${outputPath}`);
  console.log("\nNext step: npm run embed");
}

main().catch((err) => {
  console.error("Fatal error:", err.message);
  process.exit(1);
});
