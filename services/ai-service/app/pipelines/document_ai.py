from langchain_core.messages import HumanMessage, SystemMessage
from ..core.config import settings
from ..providers.gemini_provider import extract_json_object, get_gemini_chat
from ..schemas.contracts import (
    CitationOut,
    DocumentExtractRequest,
    DocumentExtractResponse,
    DocumentSummaryRequest,
    DocumentSummaryResponse,
)
from .qdrant_repo import fetch_document_preview_chunks


def _load_doc_context(document_id: str, document_title: str):
    chunks = fetch_document_preview_chunks(document_id=document_id, limit=10)
    if not chunks:
        raise ValueError("No indexed chunks found for this document.")
    blocks = [f"[p{ch.page_number}] {ch.content}" for ch in chunks]
    citations = [
        CitationOut(
            source_type="document",
            document_id=document_id,
            document_title=document_title,
            page_number=ch.page_number,
            snippet=ch.content[:220],
        )
        for ch in chunks[:5]
    ]
    return "\n\n".join(blocks), citations


def run_document_summary(payload: DocumentSummaryRequest) -> DocumentSummaryResponse:
    context, citations = _load_doc_context(payload.document_id, payload.document_title)
    chat = get_gemini_chat(temperature=0.1)
    ai_msg = chat.invoke(
        [
            SystemMessage(
                content=(
                    "You are a legal document assistant for COURT AI. Summarize ONLY what appears in "
                    "the provided document excerpts. Do NOT give legal advice or predict outcomes. "
                    'Return JSON only: {"summary": string, "key_points": string[]}'
                )
            ),
            HumanMessage(content=f"Document: {payload.document_title}\n\n{context}"),
        ]
    )
    parsed = extract_json_object(str(ai_msg.content))
    return DocumentSummaryResponse(
        document_id=payload.document_id,
        document_title=payload.document_title,
        summary=str(parsed.get("summary", "")).strip(),
        key_points=[str(x) for x in (parsed.get("key_points") or [])],
        citations=citations,
        model=settings.gemini_llm_model,
    )


def run_document_extraction(payload: DocumentExtractRequest) -> DocumentExtractResponse:
    context, citations = _load_doc_context(payload.document_id, payload.document_title)
    chat = get_gemini_chat(temperature=0.1)
    ai_msg = chat.invoke(
        [
            SystemMessage(
                content=(
                    "You are a legal document extraction assistant for COURT AI. Extract structured fields "
                    "ONLY from the provided excerpts. Leave arrays empty if not present. "
                    'Return JSON only: {"parties": string[], "key_dates": string[], "relief_sought": string[], "key_clauses": string[]}'
                )
            ),
            HumanMessage(content=f"Document: {payload.document_title}\n\n{context}"),
        ]
    )
    parsed = extract_json_object(str(ai_msg.content))
    return DocumentExtractResponse(
        document_id=payload.document_id,
        document_title=payload.document_title,
        parties=[str(x) for x in (parsed.get("parties") or [])],
        key_dates=[str(x) for x in (parsed.get("key_dates") or [])],
        relief_sought=[str(x) for x in (parsed.get("relief_sought") or [])],
        key_clauses=[str(x) for x in (parsed.get("key_clauses") or [])],
        citations=citations,
        model=settings.gemini_llm_model,
    )
