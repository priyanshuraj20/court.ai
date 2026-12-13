import fitz
from fastapi.testclient import TestClient
from app.core.config import settings
from app.main import app
from app.pipelines.pdf_ocr import chunk_pages, extract_pdf_pages
from app.providers.gemini_provider import extract_json_object


def _make_sample_pdf(text: str) -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((72, 72), text)
    return doc.tobytes()


def test_health_endpoint() -> None:
    client = TestClient(app)
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_internal_token_enforced() -> None:
    original = settings.internal_service_token
    settings.internal_service_token = "super-secret-internal-token-123456"
    try:
        client = TestClient(app)
        res = client.post(
            "/internal/rag/qa",
            json={"question": "What happened?", "allowed_document_ids": ["doc-1"]},
        )
        assert res.status_code == 401
    finally:
        settings.internal_service_token = original


def test_pymupdf_extract_and_chunk_real_pdf() -> None:
    sample_text = (
        "IN THE DISTRICT COURT OF BENGALURU. "
        "The petitioner filed an application seeking interim relief regarding property boundaries. "
        "Hearing adjourned to 15 July 2026 for filing of counter-affidavit."
    )
    pdf_bytes = _make_sample_pdf(sample_text)
    pages = extract_pdf_pages(pdf_bytes)
    assert len(pages) == 1
    assert pages[0].extraction_method == "selectable"
    assert "interim relief" in pages[0].extracted_text

    chunks = chunk_pages(pages, chunk_size=90, overlap=20)
    assert len(chunks) >= 2
    assert all(c.page_number == 1 for c in chunks)


def test_extract_json_object_handles_fenced_json() -> None:
    parsed = extract_json_object('```json\n{"answer": "ok", "abstained": false}\n```')
    assert parsed["answer"] == "ok"
    assert parsed["abstained"] is False
