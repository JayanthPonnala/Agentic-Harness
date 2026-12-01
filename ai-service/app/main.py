from fastapi import FastAPI, File, HTTPException, UploadFile
from pydantic import BaseModel, Field

from .ai_client import (
    AIConfigurationError,
    AIProviderError,
    ContextChunk,
    HistoryMessage,
    create_embeddings,
    generate_answer,
)
from .config import settings
from .pdf_processor import PdfExtractionError, chunk_pages, extract_pages

app = FastAPI(
    title="Agentic Harness AI Service",
    description="PDF extraction, chunking, embedding, and grounded RAG generation service.",
    version="0.1.0",
)


class EmbedRequest(BaseModel):
    text: str = Field(..., min_length=1)


class EmbedResponse(BaseModel):
    embedding: list[float]


class IngestChunk(BaseModel):
    page_number: int
    chunk_index: int
    content: str
    embedding: list[float]


class IngestResponse(BaseModel):
    filename: str
    page_count: int
    chunks: list[IngestChunk]


class GenerateRequest(BaseModel):
    question: str = Field(..., min_length=1)
    contexts: list[ContextChunk] = Field(..., min_length=1)
    history: list[HistoryMessage] = Field(default_factory=list)


class GenerateResponse(BaseModel):
    answer: str


@app.get("/health")
def health_check() -> dict[str, str | bool]:
    api_key = settings.ai_api_key.strip()
    configured = bool(api_key and api_key != "your_api_key_here")
    return {
        "status": "ok",
        "ai_configured": configured,
        "llm_model": settings.llm_model,
        "embedding_model": settings.embedding_model,
    }


@app.post("/ingest", response_model=IngestResponse)
async def ingest_pdf(file: UploadFile = File(...)) -> IngestResponse:
    filename = (file.filename or "document.pdf").strip()
    if not filename.lower().endswith(".pdf") and file.content_type != "application/pdf":
        raise HTTPException(status_code=400, detail="Only PDF files are supported.")

    pdf_bytes = await file.read()
    if not pdf_bytes:
        raise HTTPException(status_code=400, detail="Uploaded PDF file is empty.")

    try:
        page_count, pages = extract_pages(pdf_bytes)
        raw_chunks = chunk_pages(
            pages,
            chunk_size=settings.chunk_size,
            chunk_overlap=settings.chunk_overlap,
        )
        embeddings = create_embeddings([str(c["content"]) for c in raw_chunks])
    except PdfExtractionError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except AIConfigurationError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except AIProviderError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    ingest_chunks = [
        IngestChunk(
            page_number=int(chunk["page_number"]),
            chunk_index=int(chunk["chunk_index"]),
            content=str(chunk["content"]),
            embedding=embedding,
        )
        for chunk, embedding in zip(raw_chunks, embeddings, strict=True)
    ]

    return IngestResponse(
        filename=filename,
        page_count=page_count,
        chunks=ingest_chunks,
    )


@app.post("/embed", response_model=EmbedResponse)
def embed_text(payload: EmbedRequest) -> EmbedResponse:
    text = payload.text.strip()
    if not text:
        raise HTTPException(status_code=400, detail="Text must not be empty.")

    try:
        vectors = create_embeddings([text])
    except AIConfigurationError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except AIProviderError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    return EmbedResponse(embedding=vectors[0])


@app.post("/generate", response_model=GenerateResponse)
def generate_rag_answer(payload: GenerateRequest) -> GenerateResponse:
    question = payload.question.strip()
    if not question:
        raise HTTPException(status_code=400, detail="Question must not be empty.")

    try:
        answer = generate_answer(
            question=question,
            contexts=payload.contexts,
            history=payload.history,
        )
    except AIConfigurationError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except AIProviderError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    return GenerateResponse(answer=answer)

