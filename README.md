# RAG Support Bot 🤖

A Q&A support bot that answers questions **strictly from crawled website content**, built using Retrieval Augmented Generation (RAG).

## Project Overview
This project crawls a target website, cleans the text content, generates mathematical vector embeddings, and stores them in a local vector database. When a user asks a question, the bot retrieves the most relevant snippets from the website and generates a grounded answer using **Groq (Llama-3)**.

### Key Features
- **End-to-End API**: One endpoint to crawl and index, another to ask questions.
- **Fast Inference**: Powered by Groq's low-latency Llama-3 models.
- **Free Local Embeddings**: Uses Transformers.js (`all-MiniLM-L6-v2`) to generate vectors locally—no extra API keys needed.
- **Strict Grounding**: Claude/Llama is instructed to answer *only* using crawled data to prevent hallucinations.

---

## Prerequisites
- Node.js 18.20+
- A **Groq API Key**

---

## Setup & Installation

1. **Clone and Install**:
```bash
npm install
```

2. **Configure Environment**:
Create a `.env` file in the root:
```env
GROQ_API_KEY=gsk_...
PORT=3000
DATA_DIR=./data
```

---

## How to Run

### 1. Start the Server
```bash
npm start
```
The server will be available at `http://localhost:3000`.

### 2. Crawl and Index a Website
Use the `POST /crawl` endpoint to index a website.
```bash
curl -X POST http://localhost:3000/crawl \
  -H "Content-Type: application/json" \
  -d '{"baseUrl": "https://docs.anthropic.com", "maxPages": 10}'
```
*This will crawl the site, extract text, chunk it, and generate embeddings.*

### 3. Ask a Question
Use the `POST /ask` endpoint to get answers.
```bash
curl -X POST http://localhost:3000/ask \
  -H "Content-Type: application/json" \
  -d '{"question": "What is Claude?"}'
```

---

## Example Questions & Answers

**Q: What is the rate limit for the API?**
**A:** According to the documentation, users are limited to 50 requests per minute on the free tier. (Source: https://docs.example.com/limits)

**Q: How do I rotate my API keys?**
**A:** You can rotate your keys by visiting the Settings > Security dashboard and clicking "Rotate Key". (Source: https://docs.example.com/security)

---

## Limitations & Future Improvements
- **Local Storage**: Currently uses a JSON-based vector store. For production, consider Pinecone or PostgreSQL with pgvector.
- **Dynamic Content**: The crawler does not execute JavaScript; it only reads static HTML.
- **Future Improvement**: Add support for PDF or Markdown file ingestion.
- **Future Improvement**: Implement a frontend dashboard for real-time crawl monitoring.
