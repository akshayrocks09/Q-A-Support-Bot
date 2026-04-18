/**
 * api/rag.js
 * Generates answers using Claude claude-sonnet-4-20250514 with retrieved context.
 * Strictly grounds the answer in the provided chunks only.
 */

const axios = require("axios");

const CLAUDE_API_URL = "https://api.anthropic.com/v1/messages";
const MODEL = "claude-sonnet-4-20250514";

/**
 * Build a grounded system prompt that forces the model to answer
 * only from the provided context.
 */
function buildSystemPrompt() {
  return `You are a helpful support assistant. Your job is to answer user questions accurately and concisely.

CRITICAL RULES:
1. Answer ONLY using the information provided in the <context> blocks below.
2. If the answer is not found in the context, say: "I don't have information about that in my knowledge base."
3. Do NOT use any prior knowledge or make up information.
4. Cite which page(s) the information came from when relevant.
5. Keep answers clear, structured, and helpful.
6. If the user's question is ambiguous, answer the most likely interpretation and ask for clarification.`;
}

/**
 * Format retrieved chunks into a context string for the prompt.
 */
function formatContext(chunks) {
  return chunks
    .map(
      (chunk, i) =>
        `<context index="${i + 1}" source="${chunk.url}" title="${chunk.title}">\n${chunk.text}\n</context>`
    )
    .join("\n\n");
}

/**
 * Call Claude to generate an answer grounded in the context chunks.
 *
 * @param {string} question - the user's question
 * @param {Array<{text, url, title, score}>} chunks - retrieved context
 * @param {string} apiKey - Anthropic API key
 * @returns {{ answer: string }}
 */
async function generateAnswer(question, chunks, apiKey) {
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is required");

  const context = formatContext(chunks);

  const userMessage = `Here is the relevant context from our knowledge base:

${context}

---

User question: ${question}

Please answer the question using only the information in the context above.`;

  const response = await axios.post(
    CLAUDE_API_URL,
    {
      model: MODEL,
      max_tokens: 1024,
      system: buildSystemPrompt(),
      messages: [{ role: "user", content: userMessage }],
    },
    {
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      timeout: 30000,
    }
  );

  const answer = response.data.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("\n");

  return { answer };
}

module.exports = { generateAnswer };
