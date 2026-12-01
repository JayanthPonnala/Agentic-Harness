import io
import re
from pypdf import PdfReader


class PdfExtractionError(ValueError):
    """Raised when a PDF cannot be parsed or contains no extractable text."""


def _clean_text(text: str) -> str:
    """Normalize excessive whitespace while preserving readable paragraph breaks."""
    text = text.replace("\x00", "")
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.splitlines()]
    cleaned = "\n".join(lines)
    return re.sub(r"\n{3,}", "\n\n", cleaned).strip()


def extract_pages(pdf_bytes: bytes) -> tuple[int, list[tuple[int, str]]]:
    """Extract 1-indexed (page_number, text) pairs from raw PDF bytes."""
    try:
        reader = PdfReader(io.BytesIO(pdf_bytes))
    except Exception as exc:
        raise PdfExtractionError(f"Invalid or corrupted PDF file: {exc}") from exc

    if reader.is_encrypted:
        try:
            decrypt_result = reader.decrypt("")
            if decrypt_result == 0:
                raise PdfExtractionError("Password-protected PDF files are not supported.")
        except PdfExtractionError:
            raise
        except Exception as exc:
            raise PdfExtractionError("Unable to decrypt PDF file.") from exc

    total_pages = len(reader.pages)
    if total_pages == 0:
        raise PdfExtractionError("The PDF file has zero pages.")

    extracted: list[tuple[int, str]] = []
    for index, page in enumerate(reader.pages, start=1):
        raw_text = page.extract_text() or ""
        cleaned = _clean_text(raw_text)
        if cleaned:
            extracted.append((index, cleaned))

    if not extracted:
        raise PdfExtractionError(
            "No extractable text found in PDF. Scanned or image-only PDFs are not supported yet."
        )

    return total_pages, extracted


def _split_text(text: str, chunk_size: int, chunk_overlap: int) -> list[str]:
    """Split a page of text into overlapping chunks, preferring natural boundaries."""
    if len(text) <= chunk_size:
        return [text]

    safe_overlap = min(max(chunk_overlap, 0), max(chunk_size - 1, 0))
    chunks: list[str] = []
    start = 0
    text_len = len(text)

    while start < text_len:
        end = min(start + chunk_size, text_len)
        if end < text_len:
            # Prefer breaking near a paragraph, sentence, or word boundary in the second half.
            search_floor = start + chunk_size // 2
            split_at = -1
            for sep in ("\n\n", "\n", ". ", " "):
                candidate = text.rfind(sep, search_floor, end)
                if candidate != -1:
                    split_at = candidate + len(sep)
                    break
            if split_at > start:
                end = split_at

        chunk = text[start:end].strip()
        if chunk:
            chunks.append(chunk)

        if end >= text_len:
            break

        next_start = max(end - safe_overlap, start + 1)
        start = next_start

    return chunks


def chunk_pages(
    pages: list[tuple[int, str]],
    chunk_size: int = 1000,
    chunk_overlap: int = 200,
) -> list[dict[str, int | str]]:
    """Convert extracted (page_number, text) tuples into indexed chunk records."""
    chunks: list[dict[str, int | str]] = []
    chunk_index = 0

    for page_number, page_text in pages:
        for piece in _split_text(page_text, chunk_size, chunk_overlap):
            chunks.append(
                {
                    "page_number": page_number,
                    "chunk_index": chunk_index,
                    "content": piece,
                }
            )
            chunk_index += 1

    return chunks

