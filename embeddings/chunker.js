/**
 * embeddings/chunker.js
 * Splits long text into overlapping chunks suitable for embedding.
 *
 * Strategy:
 *  1. Split on paragraph breaks first (respects natural boundaries)
 *  2. If a paragraph is too long, split on sentence boundaries
 *  3. Slide a window with `overlap` chars to preserve context across chunks
 */

/**
 * Split text into sentences (simple regex-based splitter)
 */
function splitSentences(text) {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Split a single paragraph into chunks of at most `maxSize` chars.
 */
function splitParagraph(text, maxSize, overlap) {
  if (text.length <= maxSize) return [text];

  const sentences = splitSentences(text);
  const chunks = [];
  let current = "";

  for (const sentence of sentences) {
    if ((current + " " + sentence).trim().length > maxSize) {
      if (current) chunks.push(current.trim());
      // Start new chunk with overlap from the end of previous chunk
      const words = current.split(" ");
      let overlapText = "";
      for (let i = words.length - 1; i >= 0; i--) {
        const candidate = words.slice(i).join(" ");
        if (candidate.length <= overlap) overlapText = candidate;
        else break;
      }
      current = overlapText ? overlapText + " " + sentence : sentence;
    } else {
      current = current ? current + " " + sentence : sentence;
    }
  }

  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

/**
 * Main chunker: splits a page's text into overlapping chunks.
 * Each chunk carries metadata (url, title, chunkIndex).
 *
 * @param {Object} page - { url, title, text }
 * @param {number} chunkSize - target max chars per chunk
 * @param {number} overlap   - overlap chars between consecutive chunks
 * @returns {Array<{ text, url, title, chunkIndex }>}
 */
function chunkPage(page, chunkSize = 1000, overlap = 200) {
  const { url, title, text } = page;

  // Split into paragraphs
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter((p) => p.length > 30); // drop very short fragments

  const rawChunks = [];
  let current = "";

  for (const para of paragraphs) {
    if ((current + "\n\n" + para).trim().length <= chunkSize) {
      current = current ? current + "\n\n" + para : para;
    } else {
      if (current) rawChunks.push(current.trim());
      // If single paragraph is too large, break it further
      if (para.length > chunkSize) {
        const subChunks = splitParagraph(para, chunkSize, overlap);
        rawChunks.push(...subChunks.slice(0, -1));
        current = subChunks[subChunks.length - 1];
      } else {
        current = para;
      }
    }
  }
  if (current.trim()) rawChunks.push(current.trim());

  // Add metadata to each chunk
  return rawChunks.map((chunkText, idx) => ({
    text: chunkText,
    url,
    title,
    chunkIndex: idx,
  }));
}

/**
 * Chunk an array of pages into a flat array of chunk objects.
 */
function chunkPages(pages, chunkSize = 1000, overlap = 200) {
  const all = [];
  for (const page of pages) {
    const chunks = chunkPage(page, chunkSize, overlap);
    all.push(...chunks);
  }
  console.log(
    `📄 Chunked ${pages.length} pages → ${all.length} chunks (size=${chunkSize}, overlap=${overlap})`
  );
  return all;
}

module.exports = { chunkPages, chunkPage };
