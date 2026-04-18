# RAG Support Bot 🤖

A Q&A support bot that answers questions **only from crawled website content**, built on Retrieval Augmented Generation (RAG).

---

## Architecture

```
Website → Crawler → Chunker → Embedding Model → Vector Store
                                                      ↓
User Question → Embed Query → Similarity Search → Top-K Chunks
                                                      ↓
                                             Claude (answer generation)
                                                      ↓
                                               Grounded Answer
```

### Components

| File | Role |
|---|---|
| `crawler/index.js` | Crawls a website, extracts clean text, follows internal links |
| `embeddings/chunker.js` | Splits page text into overlapping chunks (paragraph → sentence aware) |
| `embeddings/embed.js` | Calls Voyage AI to generate vector embeddings |
| `embeddings/vectorStore.js` | Persists vectors to JSON, runs cosine similarity search |
| `api/rag.js` | Formats context + calls Claude to generate a grounded answer |
| `api/server.js` | Express server exposing `POST /ask` and `GET /health` |
| `scripts/crawl.js` | CLI: runs the crawler, saves `data/pages.json` |
| `scripts/embed.js` | CLI: chunks + embeds pages, saves `data/vector-store.json` |

---

## Prerequisites

- Node.js 18+
- An **Anthropic API key** (used for both embeddings via Voyage AI and answer generation via Claude)

---

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env`:

```env
ANTHROPIC_API_KEY=sk-ant-...    # Your Anthropic API key
CRAWL_URL=https://docs.example.com  # Website to crawl
MAX_PAGES=50                    # How many pages to crawl
CHUNK_SIZE=1000                 # Characters per chunk
CHUNK_OVERLAP=200               # Overlap between chunks
PORT=3000
DATA_DIR=./data
```

### 3. Crawl the website

```bash
npm run crawl
```

This visits up to `MAX_PAGES` pages starting from `CRAWL_URL` and saves them to `data/pages.json`.

### 4. Generate embeddings

```bash
npm run embed
```

This chunks the pages and generates vector embeddings, saving them to `data/vector-store.json`.

### 5. Start the API server

```bash
npm start
```

The server starts at `http://localhost:3000`.

---

## API Reference

### `POST /ask`

Ask a question answered from the crawled content.

**Request**
```json
{
  "question": "How do I get started?",
  "top_k": 5
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `question` | string | ✅ | The user's question |
| `top_k` | number | ❌ | Number of context chunks to retrieve (default: 5) |

**Response**
```json
{
  "answer": "To get started, you need to...",
  "sources": [
    { "url": "https://docs.example.com/quickstart", "title": "Quickstart Guide" }
  ],
  "chunks_used": 3
}
```

**Error Response**
```json
{ "error": "question is required" }
```

---

### `GET /health`

Check server status.

**Response**
```json
{
  "status": "ok",
  "indexed_chunks": 342,
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

---

## Testing with curl

```bash
# Health check
curl http://localhost:3000/health

# Ask a question
curl -X POST http://localhost:3000/ask \
  -H "Content-Type: application/json" \
  -d '{"question": "What is the pricing?"}'

# With custom top_k
curl -X POST http://localhost:3000/ask \
  -H "Content-Type: application/json" \
  -d '{"question": "How do I authenticate?", "top_k": 8}'
```

## Testing with Postman

1. Import a new request → `POST http://localhost:3000/ask`
2. Set **Body** → **raw** → **JSON**
3. Paste: `{ "question": "Your question here" }`
4. Click Send

---

## RAG Workflow Explained

### 1. Crawling
The crawler starts at `CRAWL_URL`, fetches HTML, strips boilerplate (nav, scripts, ads), extracts clean text, and follows internal links. It respects a configurable delay between requests.

### 2. Chunking
Each page is split into overlapping chunks. Chunking respects paragraph and sentence boundaries so context stays coherent. Overlap ensures that information spanning chunk boundaries is not lost.

### 3. Embedding
Text chunks are converted to dense vectors using Voyage AI's `voyage-3` model (Anthropic's recommended embedding model). These vectors capture semantic meaning, so similar content has similar vectors.

### 4. Vector Store
Embeddings are stored in a JSON file alongside their source metadata (URL, title, chunk index). At query time, cosine similarity finds the closest chunks to the query.

### 5. Retrieval
The user's question is embedded with the same model (using `input_type: "query"` for better retrieval performance). The top-k most similar chunks are retrieved.

### 6. Answer Generation
The retrieved chunks are injected into Claude's context window with a strict system prompt: answer *only* from this context, cite sources, do not hallucinate. Claude returns a grounded answer.

---

## Configuration Reference

| Variable | Default | Description |
|---|---|---|
| `ANTHROPIC_API_KEY` | — | Required. Your Anthropic API key |
| `CRAWL_URL` | `https://docs.anthropic.com` | Root URL to start crawling |
| `MAX_PAGES` | `50` | Max pages to crawl |
| `CHUNK_SIZE` | `1000` | Target chars per chunk |
| `CHUNK_OVERLAP` | `200` | Overlap chars between chunks |
| `PORT` | `3000` | API server port |
| `DATA_DIR` | `./data` | Directory for `pages.json` and `vector-store.json` |

---

## Project Structure

```
rag-support-bot/
├── .env.example          # Environment template
├── package.json
├── README.md
├── crawler/
│   └── index.js          # Web crawler
├── embeddings/
│   ├── chunker.js        # Text chunking
│   ├── embed.js          # Voyage AI embeddings
│   └── vectorStore.js    # In-memory vector DB with cosine search
├── api/
│   ├── server.js         # Express API server
│   └── rag.js            # Context formatting + Claude generation
├── scripts/
│   ├── crawl.js          # npm run crawl
│   └── embed.js          # npm run embed
└── data/                 # Generated (git-ignored)
    ├── pages.json        # Crawled pages
    └── vector-store.json # Embedded chunks
```

---

## Design Decisions

- **No external vector DB**: A JSON-backed store is sufficient for ~10,000 chunks and simplifies local setup. Swap `vectorStore.js` for Pinecone/Qdrant for production scale.
- **Voyage AI embeddings**: Anthropic recommends Voyage AI for retrieval tasks with Claude. The same API key works.
- **Strict grounding**: The system prompt prohibits Claude from using prior knowledge, ensuring answers come only from crawled content.
- **Chunking strategy**: Paragraph-first chunking respects natural boundaries; sentence splitting handles oversized paragraphs; overlap prevents context loss at chunk boundaries.
