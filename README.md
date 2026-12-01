# Agentic Harness – Multi-Document AI Assistant

Agentic Harness is a modular Retrieval-Augmented Generation (RAG) web application that lets users upload multiple PDF documents, inspect uploaded document details, ask questions (including follow-ups), and receive grounded answers with document name and page number citations.

## Architecture Overview

```
┌──────────────────────┐      HTTP/JSON + Multipart      ┌───────────────────────────┐
│   Frontend (Next.js) │ ──────────────────────────────▶ │   Backend (Node/Express)  │
│   Port 3000          │ ◀────────────────────────────── │   Port 4000               │
└──────────────────────┘                                 └─────────────┬─────────────┘
                                                                       │
                                           ┌───────────────────────────┴───────────────────────────┐
                                           │                                                       │
                                           ▼                                                       ▼
                            ┌─────────────────────────────┐                         ┌─────────────────────────────┐
                            │  AI Service (FastAPI/Python)│                         │   PostgreSQL + pgvector     │
                            │  Port 8000                  │                         │   Port 5432                 │
                            │  - PDF text extraction      │                         │  - documents                │
                            │  - Chunking                 │                         │  - document_chunks (vector) │
                            │  - Embeddings & LLM calls   │                         │  - chat_messages            │
                            └──────────────┬──────────────┘                         └─────────────────────────────┘
                                           │
                                           ▼
                            ┌─────────────────────────────┐
                            │ Configurable AI API         │
                            │ (OpenAI / Compatible API)   │
                            └─────────────────────────────┘
```

### Module Responsibilities

1. **`frontend/` (Next.js + TypeScript + Tailwind CSS)**
   - Multi-PDF drag-and-drop & file picker upload.
   - Document management sidebar showing uploaded document names, sizes, page counts, chunk counts, and delete controls.
   - Clean conversational chat interface supporting follow-up questions and clickable source citations (`documentName`, `pageNumber`, and retrieved text snippet).

2. **`backend/` (Node.js + Express.js)**
   - REST API gateway and input validation (`multer` for multi-PDF uploads, JSON validation for chat).
   - Coordinates PDF ingestion with `ai-service` and stores document metadata, chunks, and embeddings in PostgreSQL.
   - Performs vector similarity search via `pgvector` (`<=>` cosine distance) and maintains conversation history for follow-up questions.

3. **`ai-service/` (Python + FastAPI)**
   - Extracts text page-by-page from PDFs using `pypdf` while preserving page numbers.
   - Splits extracted text into overlapping character chunks per page.
   - Calls configurable OpenAI-compatible APIs for embeddings and grounded chat completions.

4. **`database/` (PostgreSQL + pgvector)**
   - `init.sql` enables the `vector` extension and defines `documents`, `document_chunks`, and `chat_messages` tables.

## Project Structure

```text
.
├── .env.example
├── docker-compose.yml
├── README.md
├── database/
│   └── init.sql
├── ai-service/
│   ├── .env.example
│   ├── Dockerfile
│   ├── requirements.txt
│   └── app/
│       ├── __init__.py
│       ├── config.py
│       ├── pdf_processor.py
│       ├── ai_client.py
│       └── main.py
├── backend/
│   ├── .env.example
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       ├── config.js
│       ├── db.js
│       ├── index.js
│       ├── middleware/
│       │   └── errorHandler.js
│       ├── routes/
│       │   ├── documents.js
│       │   └── chat.js
│       └── services/
│           └── aiService.js
└── frontend/
    ├── .env.example
    ├── Dockerfile
    ├── package.json
    ├── next.config.ts
    ├── tsconfig.json
    ├── postcss.config.mjs
    └── src/
        ├── app/
        │   ├── globals.css
        │   ├── layout.tsx
        │   └── page.tsx
        ├── components/
        │   ├── ChatInterface.tsx
        │   ├── CitationBadge.tsx
        │   └── DocumentSidebar.tsx
        └── lib/
            └── api.ts
```

## Quick Start (Docker Compose)

1. Copy `.env.example` to `.env` and set your `AI_API_KEY` (and optionally `AI_BASE_URL`, `LLM_MODEL`, `EMBEDDING_MODEL`):
   ```bash
   cp .env.example .env
   ```
2. Start all services:
   ```bash
   docker compose up --build
   ```
3. Open `http://localhost:3000`.

## Local Development (Without Docker for App Services)

1. **Database:** Start PostgreSQL with `pgvector` (e.g. `docker compose up -d postgres`) and ensure `database/init.sql` is applied.
2. **AI Service (`ai-service/`):**
   ```bash
   cd ai-service
   cp .env.example .env
   python -m venv .venv
   # Activate venv, then:
   pip install -r requirements.txt
   uvicorn app.main:app --reload --port 8000
   ```
3. **Backend (`backend/`):**
   ```bash
   cd backend
   cp .env.example .env
   npm install
   npm run dev
   ```
4. **Frontend (`frontend/`):**
   ```bash
   cd frontend
   cp .env.example .env.local
   npm install
   npm run dev
   ```

## Configurable AI Providers

`ai-service` uses the official `openai` Python SDK with configurable `AI_BASE_URL`, `AI_API_KEY`, `LLM_MODEL`, and `EMBEDDING_MODEL`, so it works with:
- **OpenAI:** `AI_BASE_URL=https://api.openai.com/v1`, `LLM_MODEL=gpt-4o-mini`, `EMBEDDING_MODEL=text-embedding-3-small`
- **Google Gemini (OpenAI-compatible endpoint):** `AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/`, `LLM_MODEL=gemini-2.5-flash`, `EMBEDDING_MODEL=text-embedding-004`
- **Local Ollama:** `AI_BASE_URL=http://localhost:11434/v1`, `AI_API_KEY=ollama`, `LLM_MODEL=llama3.1`, `EMBEDDING_MODEL=nomic-embed-text`

