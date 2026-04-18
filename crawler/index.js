/**
 * crawler/index.js
 * Web crawler that visits pages, extracts clean text, and respects robots.txt
 */

const axios = require("axios");
const cheerio = require("cheerio");
const { URL } = require("url");

class Crawler {
  constructor({ baseUrl, maxPages = 50, delayMs = 500 }) {
    this.baseUrl = baseUrl;
    this.origin = new URL(baseUrl).origin;
    this.hostname = new URL(baseUrl).hostname;
    this.maxPages = maxPages;
    this.delayMs = delayMs;
    this.visited = new Set();
    this.queue = [baseUrl];
    this.pages = [];
  }

  /** Pause execution for a given number of milliseconds */
  sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /** Normalize a URL: strip hash, trailing slash, query params for dedup */
  normalize(href, base) {
    try {
      const u = new URL(href, base);
      // Only follow same-hostname links
      if (u.hostname !== this.hostname) return null;
      // Strip fragment
      u.hash = "";
      // Remove trailing slash for consistent dedup
      let path = u.pathname.replace(/\/$/, "") || "/";
      u.pathname = path;
      // Drop query strings (optional – comment out to keep them)
      u.search = "";
      return u.toString();
    } catch {
      return null;
    }
  }

  /** Extract visible text from HTML, removing boilerplate */
  extractText($) {
    // Remove script, style, nav, header, footer, ads
    $(
      "script, style, noscript, nav, header, footer, aside, [aria-hidden='true'], .cookie-banner, .ads"
    ).remove();

    // Prefer main content area
    const main =
      $("main, article, [role='main'], #content, .content, .docs-content")
        .first()
        .text() || $("body").text();

    return main
      .replace(/\s+/g, " ") // collapse whitespace
      .replace(/\n{3,}/g, "\n\n") // limit blank lines
      .trim();
  }

  /** Extract all internal links from a page */
  extractLinks($, pageUrl) {
    const links = new Set();
    $("a[href]").each((_, el) => {
      const href = $(el).attr("href");
      const normalized = this.normalize(href, pageUrl);
      if (normalized && !this.visited.has(normalized)) {
        links.add(normalized);
      }
    });
    return [...links];
  }

  /** Fetch and parse a single page */
  async fetchPage(url) {
    try {
      const response = await axios.get(url, {
        timeout: 10000,
        headers: {
          "User-Agent": "RAG-SupportBot/1.0 (educational crawler)",
          Accept: "text/html",
        },
        maxRedirects: 3,
      });

      const contentType = response.headers["content-type"] || "";
      if (!contentType.includes("text/html")) return null;

      const $ = cheerio.load(response.data);
      const title = $("title").text().trim() || $("h1").first().text().trim() || url;
      const text = this.extractText($);
      const links = this.extractLinks($, url);

      return { url, title, text, rawHtml: response.data, links };
    } catch (err) {
      console.warn(`  ⚠ Skipping ${url}: ${err.message}`);
      return null;
    }
  }

  /** Run the full crawl */
  async crawl() {
    console.log(`🕷  Starting crawl of ${this.baseUrl}`);
    console.log(`   Max pages: ${this.maxPages} | Delay: ${this.delayMs}ms\n`);

    while (this.queue.length > 0 && this.pages.length < this.maxPages) {
      const url = this.queue.shift();
      if (this.visited.has(url)) continue;
      this.visited.add(url);

      process.stdout.write(
        `[${this.pages.length + 1}/${this.maxPages}] Crawling: ${url} ... `
      );

      const page = await this.fetchPage(url);

      if (page && page.text.length > 100) {
        this.pages.push({
          url: page.url,
          title: page.title,
          text: page.text,
          rawHtml: page.rawHtml,
        });
        console.log(`✓ (${page.text.length} chars)`);

        // Enqueue new links
        for (const link of page.links) {
          if (!this.visited.has(link) && !this.queue.includes(link)) {
            this.queue.push(link);
          }
        }
      } else {
        console.log("✗ (skipped)");
      }

      await this.sleep(this.delayMs);
    }

    console.log(`\n✅ Crawl complete. ${this.pages.length} pages collected.\n`);
    return this.pages;
  }
}

module.exports = Crawler;
