from openai import OpenAI, OpenAIError
from pydantic import BaseModel

from .config import settings


class ContextChunk(BaseModel):
    document_name: str
    page_number: int
    content: str
    similarity: float | None = None


class HistoryMessage(BaseModel):
    role: str
    content: str


class AIConfigurationError(RuntimeError):
    """Raised when the AI provider API key or configuration is missing."""


class AIProviderError(RuntimeError):
    """Raised when the upstream AI provider returns an error."""


def _get_client() -> OpenAI:
    api_key = settings.ai_api_key.strip()
    if not api_key or api_key == "your_api_key_here":
        raise AIConfigurationError(
            "AI_API_KEY is not configured. Set AI_API_KEY in your environment before uploading or asking questions."
        )
    return OpenAI(api_key=api_key, base_url=settings.ai_base_url.strip())


def create_embeddings(texts: list[str]) -> list[list[float]]:
    """Generate embedding vectors for a list of strings in configurable batches."""
    if not texts:
        return []

    client = _get_client()
    batch_size = max(1, settings.embedding_batch_size)
    vectors: list[list[float]] = []

    try:
        for i in range(0, len(texts), batch_size):
            batch = texts[i : i + batch_size]
            response = client.embeddings.create(
                model=settings.embedding_model,
                input=batch,
            )
            sorted_data = sorted(response.data, key=lambda item: item.index)
            vectors.extend(item.embedding for item in sorted_data)
    except OpenAIError as exc:
        raise AIProviderError(f"Embedding generation failed: {exc}") from exc

    return vectors


def generate_answer(
    question: str,
    contexts: list[ContextChunk],
    history: list[HistoryMessage],
) -> str:
    """Generate a grounded RAG answer from retrieved document chunks and chat history."""
    client = _get_client()

    formatted_contexts = "\n\n".join(
        f"[Source {idx}: {ctx.document_name}, Page {ctx.page_number}]\n{ctx.content}"
        for idx, ctx in enumerate(contexts, start=1)
    )

    system_prompt = (
        "You are Agentic Harness, a helpful document question-answering assistant.\n"
        "Answer the user's question using ONLY the provided document excerpts below.\n"
        "Guidelines:\n"
        "- Be clear, accurate, and concise.\n"
        "- When referencing facts from the excerpts, cite the document name and page number "
        "inline like [DocumentName.pdf, p. 3].\n"
        "- If the excerpts do not contain enough information to answer the question, state that clearly "
        "without guessing or inventing facts.\n"
        "- Use the prior conversation messages only to resolve follow-up references (like 'it', 'that section', etc.), "
        "while keeping factual claims grounded in the provided document excerpts.\n\n"
        f"Document Excerpts:\n{formatted_contexts}"
    )

    messages: list[dict[str, str]] = [{"role": "system", "content": system_prompt}]

    for msg in history[-8:]:
        role = msg.role if msg.role in ("user", "assistant") else "user"
        if msg.content.strip():
            messages.append({"role": role, "content": msg.content})

    messages.append({"role": "user", "content": question})

    try:
        completion = client.chat.completions.create(
            model=settings.llm_model,
            messages=messages,
            temperature=settings.llm_temperature,
        )
    except OpenAIError as exc:
        raise AIProviderError(f"Answer generation failed: {exc}") from exc

    answer = completion.choices[0].message.content if completion.choices else None
    if not answer or not answer.strip():
        raise AIProviderError("The AI model returned an empty response.")

    return answer.strip()

