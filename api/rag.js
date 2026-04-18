/**
 * api/rag.js
 * Generates answers using Groq (llama-3.3-70b-versatile) with retrieved context.
 * Strictly grounds the answer in the provided chunks only.
 */

const Groq = require("groq-sdk");

const MODEL = "llama-3.3-70b-versatile";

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
        `<context index="${i + 1}" source="${chunk.parentUrl || chunk.url}" title="${chunk.pageTitle || chunk.title}">\n${chunk.text}\n</context>`
    )
    .join("\n\n");
}

/**
 * Call Groq to generate an answer grounded in the context chunks.
 *
 * @param {string} question - the user's question
 * @param {Array<{text, url, title, score}>} chunks - retrieved context
 * @param {string} apiKey - Groq API key
 * @returns {{ answer: string }}
 */
async function generateAnswer(question, chunks, apiKey) {
  if (!apiKey) throw new Error("GROQ_API_KEY is required");

  const groq = new Groq({ apiKey });
  const context = formatContext(chunks);

  const userMessage = `Here is the relevant context from our knowledge base:

${context}

---

User question: ${question}

Please answer the question using only the information in the context above.`;

  const chatCompletion = await groq.chat.completions.create({
    messages: [
      { role: "system", content: buildSystemPrompt() },
      { role: "user", content: userMessage },
    ],
    model: MODEL,
    temperature: 0.1, // Low temperature for groundedness
    max_tokens: 1024,
  });

  const answer = chatCompletion.choices[0]?.message?.content || "No answer generated.";

  return { answer };
}

module.exports = { generateAnswer };
