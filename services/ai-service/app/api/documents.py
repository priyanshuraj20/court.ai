from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from ..core.auth import require_internal_token
from ..core.config import settings
from ..pipelines.pdf_ocr import OcrUnavailableError, chunk_pages, extract_pdf_pages
from ..pipelines.qdrant_repo import delete_document_vectors, upsert_document_vectors
from ..providers.gemini_provider import get_gemini_embeddings
from ..schemas.contracts import DocumentChunkSchema, DocumentIngestResponse

router = APIRouter(
    prefix="/internal/documents",
    tags=["documents"],
    dependencies=[Depends(require_internal_token)],
)


@router.post("/ingest", response_model=DocumentIngestResponse)
async def ingest_document(
    document_id: str = Form(...),
    court_id: str = Form(...),
    case_id: str = Form(...),
    extraction_version: int = Form(1),
    file: UploadFile = File(...),
) -> DocumentIngestResponse:
    pdf_bytes = await file.read()
    if not pdf_bytes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded PDF is empty.")

    try:
        pages = extract_pdf_pages(pdf_bytes)
    except OcrUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Unable to parse PDF: {exc}",
        ) from exc

    chunks = chunk_pages(pages)
    if not chunks:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="No extractable text found in PDF pages.",
        )

    try:
        embeddings_client = get_gemini_embeddings()
        vectors = embeddings_client.embed_documents([c.content for c in chunks])
        vector_ids = upsert_document_vectors(
            document_id=document_id,
            court_id=court_id,
            case_id=case_id,
            extraction_version=extraction_version,
            chunks=[(c.page_number, c.chunk_index, c.content) for c in chunks],
            vectors=vectors,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Embedding or Qdrant indexing failed: {exc}",
        ) from exc

    chunk_schemas = [
        DocumentChunkSchema(
            page_number=c.page_number,
            chunk_index=c.chunk_index,
            char_start=c.char_start,
            char_end=c.char_end,
            content=c.content,
            vector_id=vid,
        )
        for c, vid in zip(chunks, vector_ids, strict=True)
    ]

    return DocumentIngestResponse(
        page_count=len(pages),
        pages=pages,
        chunks=chunk_schemas,
        embedding_model=settings.gemini_embedding_model,
    )


@router.delete("/{document_id}/vectors")
async def remove_document_vectors(document_id: str) -> dict[str, bool]:
    try:
        delete_document_vectors(document_id)
        return {"deleted": True}
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to delete Qdrant vectors: {exc}",
        ) from exc
