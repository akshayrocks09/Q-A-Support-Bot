# RAG Support Bot (Java Spring Boot) 🤖

A Q&A support bot that answers questions **strictly from crawled website content**, built using Retrieval Augmented Generation (RAG). Now powered by **Java Spring Boot**.

## Project Overview
This project crawls a target website, cleans the text content, generates mathematical vector embeddings, and stores them in a local vector database. When a user asks a question, the bot retrieves the most relevant snippets from the website and generates a grounded answer using **Groq (Llama-3)**.

### Key Features
- **Java Spring Boot Backend**: Robust and scalable architecture.
- **End-to-End API**: One endpoint to crawl and index, another to ask questions.
- **Fast Inference**: Powered by Groq's low-latency Llama-3 models.
- **Free Local Embeddings**: Uses LangChain4j and `all-MiniLM-L6-v2` to generate vectors locally—no extra API keys needed.
- **Strict Grounding**: The LLM is instructed to answer *only* using crawled data to prevent hallucinations.

---

## Prerequisites
- **JDK 17+** (Java 21 recommended)
- **Maven** 3.8+
- A **Groq API Key**

---

## Setup & Installation

1. **Build the Project**:
```bash
mvn clean install
```

2. **Configure Environment**:
The application reads settings from `src/main/resources/application.properties` or environment variables:
```env
GROQ_API_KEY=gsk_...
PORT=3000
DATA_DIR=./data
```

---

## How to Run

### 1. Start the Server
```bash
mvn spring-boot:run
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
**A:** According to the documentation, users are limited to 50 requests per minute on the free tier.

**Q: How do I rotate my API keys?**
**A:** You can rotate your keys by visiting the Settings > Security dashboard and clicking "Rotate Key".

---

## Limitations & Future Improvements
- **Local Storage**: Currently uses a JSON-based vector store. For production, consider Qdrant or Chroma via LangChain4j.
- **Dynamic Content**: The crawler does not execute JavaScript; it only reads static HTML via Jsoup.
- **Future Improvement**: Add support for PDF or Markdown file ingestion.
- **Future Improvement**: Implement a web-based dashboard for real-time monitoring.
