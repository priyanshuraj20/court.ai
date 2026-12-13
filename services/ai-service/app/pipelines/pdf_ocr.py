import io
from dataclasses import dataclass
import fitz  # PyMuPDF
from PIL import Image
import pytesseract
from ..core.config import settings
from ..schemas.contracts import ExtractedPageSchema


class OcrUnavailableError(RuntimeError):
    """Raised when a scanned PDF page requires Tesseract OCR but the binary is unavailable."""


@dataclass
class TextChunk:
    page_number: int
    chunk_index: int
    char_start: int
    char_end: int
    content: str


def _run_tesseract_on_page(page: fitz.Page) -> str:
    if settings.tesseract_cmd:
        pytesseract.pytesseract.tesseract_cmd = settings.tesseract_cmd

    pix = page.get_pixmap(dpi=200)
    image = Image.open(io.BytesIO(pix.tobytes("png")))
    try:
        return pytesseract.image_to_string(image, lang="eng").strip()
    except pytesseract.TesseractNotFoundError as exc:
        raise OcrUnavailableError(
            "Scanned PDF page requires Tesseract OCR, but the tesseract binary is not installed on this host."
        ) from exc


def extract_pdf_pages(pdf_bytes: bytes) -> list[ExtractedPageSchema]:
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    if doc.page_count == 0:
        raise ValueError("PDF contains zero pages.")

    pages: list[ExtractedPageSchema] = []
    for idx in range(doc.page_count):
        page = doc.load_page(idx)
        selectable_text = page.get_text("text").strip()
        if len(selectable_text) >= 20:
            pages.append(
                ExtractedPageSchema(
                    page_number=idx + 1,
                    extracted_text=selectable_text,
                    extraction_method="selectable",
                    confidence=1.0,
                )
            )
            continue

        ocr_text = _run_tesseract_on_page(page)
        method = "mixed" if selectable_text and ocr_text else "ocr"
        combined = f"{selectable_text}\n{ocr_text}".strip() if selectable_text else ocr_text
        pages.append(
            ExtractedPageSchema(
                page_number=idx + 1,
                extracted_text=combined,
                extraction_method=method,
                confidence=0.8 if ocr_text else 0.0,
            )
        )

    return pages


def chunk_pages(
    pages: list[ExtractedPageSchema],
    chunk_size: int = 900,
    overlap: int = 150,
) -> list[TextChunk]:
    chunks: list[TextChunk] = []
    global_idx = 0

    for page in pages:
        text = page.extracted_text.strip()
        if not text:
            continue

        start = 0
        text_len = len(text)
        while start < text_len:
            end = min(text_len, start + chunk_size)
            slice_text = text[start:end].strip()
            if slice_text:
                chunks.append(
                    TextChunk(
                        page_number=page.page_number,
                        chunk_index=global_idx,
                        char_start=start,
                        char_end=end,
                        content=slice_text,
                    )
                )
                global_idx += 1
            if end >= text_len:
                break
            start = max(start + 1, end - overlap)

    return chunks
