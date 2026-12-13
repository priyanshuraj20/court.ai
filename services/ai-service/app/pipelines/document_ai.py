from langchain_core.messages import HumanMessage, SystemMessage
from ..core.config import settings
from ..providers.gemini_provider import (
    extract_json_object,
    get_gemini_chat,
    get_gemini_embeddings,
)
from ..schemas.contracts import (
    CitationOut,
    CitizenAssistantRequest,
    CitizenAssistantResponse,
    CitizenExplainOrderRequest,
    CitizenExplainOrderResponse,
    DocumentExtractRequest,
    DocumentExtractResponse,
    DocumentSummaryRequest,
    DocumentSummaryResponse,
)
from .qdrant_repo import fetch_document_preview_chunks, search_allowed_chunks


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


def run_citizen_order_explanation(
    payload: CitizenExplainOrderRequest,
) -> CitizenExplainOrderResponse:
    context, citations = _load_doc_context(payload.document_id, payload.document_title)
    lang_label = "Hindi (Devanagari script)" if payload.language == "hi" else "simple plain English"
    disclaimer = (
        "यह जानकारी केवल समझने में सहायता के लिए है, कानूनी सलाह नहीं है। कृपया अपने अधिवक्ता से परामर्श करें।"
        if payload.language == "hi"
        else "This plain-language explanation is for informational understanding only and is not legal advice."
    )

    chat = get_gemini_chat(temperature=0.1)
    ai_msg = chat.invoke(
        [
            SystemMessage(
                content=(
                    f"You are a citizen-help assistant for COURT AI. Explain the court order or notice in {lang_label} "
                    "using ONLY the provided excerpts. Do NOT give legal advice, strategy, or predict case outcomes. "
                    'Return JSON only: {"plain_summary": string, "next_steps": string[], "important_dates": string[]}'
                )
            ),
            HumanMessage(content=f"Document: {payload.document_title}\n\n{context}"),
        ]
    )
    parsed = extract_json_object(str(ai_msg.content))
    return CitizenExplainOrderResponse(
        document_id=payload.document_id,
        document_title=payload.document_title,
        language=payload.language,
        plain_summary=str(parsed.get("plain_summary", "")).strip(),
        next_steps=[str(x) for x in (parsed.get("next_steps") or [])],
        important_dates=[str(x) for x in (parsed.get("important_dates") or [])],
        citations=citations,
        disclaimer=disclaimer,
        model=settings.gemini_llm_model,
    )


def run_citizen_assistant(payload: CitizenAssistantRequest) -> CitizenAssistantResponse:
    lang_label = "Hindi (Devanagari script)" if payload.language == "hi" else "simple plain English"
    citations: list[CitationOut] = []
    doc_context = ""

    if payload.document_id:
        query_vector = get_gemini_embeddings().embed_query(payload.message)
        hits = search_allowed_chunks(
            query_vector=query_vector,
            allowed_document_ids=[payload.document_id],
            limit=5,
        )
        if not hits:
            hits = fetch_document_preview_chunks(document_id=payload.document_id, limit=5)
        if hits:
            doc_title = payload.document_title or "Uploaded Document"
            doc_context = "\n\n".join([f"[p{h.page_number}] {h.content}" for h in hits])
            citations = [
                CitationOut(
                    source_type="document",
                    document_id=payload.document_id,
                    document_title=doc_title,
                    page_number=h.page_number,
                    snippet=h.content[:220],
                )
                for h in hits[:4]
            ]

    context_parts = []
    if payload.public_case_context:
        context_parts.append(f"Public Case Record:\n{payload.public_case_context}")
    if doc_context:
        context_parts.append(f"Uploaded Document Excerpts:\n{doc_context}")
    combined_context = "\n\n".join(context_parts) if context_parts else "No case or document attached."

    chat = get_gemini_chat(temperature=0.1)
    ai_msg = chat.invoke(
        [
            SystemMessage(
                content=(
                    f"You are the COURT AI Citizen Help Assistant. Reply in {lang_label}. "
                    "Answer ONLY from the provided public case record, uploaded document excerpts, or general court procedure facts. "
                    "STRICT GUARDRAIL: Never give legal advice, never recommend legal arguments, and never predict who will win or lose. "
                    "If asked for legal advice or outcome prediction, politely refuse and state you can only explain public case updates, court process, or uploaded document text. "
                    'Return JSON only: {"intent": "case_status|explain_order|procedure|out_of_scope", "answer": string}'
                )
            ),
            HumanMessage(content=f"Context:\n{combined_context}\n\nCitizen Question: {payload.message}"),
        ]
    )
    parsed = extract_json_object(str(ai_msg.content))
    return CitizenAssistantResponse(
        intent=str(parsed.get("intent", "procedure")).strip() or "procedure",
        answer=str(parsed.get("answer", "")).strip(),
        citations=citations,
        model=settings.gemini_llm_model,
    )
