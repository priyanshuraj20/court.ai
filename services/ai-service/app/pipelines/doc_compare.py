from typing import TypedDict
from langchain_core.messages import HumanMessage, SystemMessage
from langgraph.graph import END, StateGraph
from ..core.config import settings
from ..providers.gemini_provider import extract_json_object, get_gemini_chat, get_gemini_embeddings
from ..schemas.contracts import CitationOut, DocumentCompareRequest, DocumentCompareResponse
from .qdrant_repo import fetch_document_preview_chunks, search_allowed_chunks


class CompareState(TypedDict):
    document_ids: list[str]
    document_titles: dict[str, str]
    focus_question: str | None
    step_count: int
    doc_notes: list[dict[str, object]]
    citations: list[CitationOut]
    comparison_summary: str
    agreements: list[str]
    discrepancies: list[str]


def _gather_doc_notes(state: CompareState) -> CompareState:
    doc_ids = state["document_ids"][: settings.max_compare_docs]
    notes: list[dict[str, object]] = []
    citations: list[CitationOut] = []

    query_vec: list[float] | None = None
    if state.get("focus_question"):
        query_vec = get_gemini_embeddings().embed_query(str(state["focus_question"]))

    for doc_id in doc_ids:
        chunks = (
            search_allowed_chunks(query_vector=query_vec, allowed_document_ids=[doc_id], limit=4)
            if query_vec is not None
            else fetch_document_preview_chunks(document_id=doc_id, limit=4)
        )
        title = state["document_titles"].get(doc_id, doc_id)
        excerpts = []
        for ch in chunks:
            excerpts.append(f"[p{ch.page_number}] {ch.content}")
            citations.append(
                CitationOut(
                    source_type="document",
                    document_id=doc_id,
                    document_title=title,
                    page_number=ch.page_number,
                    snippet=ch.content[:240],
                )
            )
        notes.append({"document_id": doc_id, "title": title, "excerpts": excerpts})

    return {
        **state,
        "step_count": state["step_count"] + 1,
        "doc_notes": notes,
        "citations": citations,
    }


def _synthesize_comparison(state: CompareState) -> CompareState:
    if state["step_count"] >= settings.max_graph_steps:
        raise RuntimeError("Comparison graph exceeded bounded step limit.")

    non_empty = [n for n in state["doc_notes"] if n["excerpts"]]
    if len(non_empty) < 2:
        return {
            **state,
            "step_count": state["step_count"] + 1,
            "comparison_summary": "At least two indexed documents with extracted content are required for comparison.",
            "agreements": [],
            "discrepancies": [],
        }

    blocks = []
    for note in non_empty:
        excerpts_text = "\n".join(str(e) for e in note["excerpts"])  # type: ignore[union-attr]
        blocks.append(f"Document: {note['title']} (id={note['document_id']})\n{excerpts_text}")

    focus = state.get("focus_question") or "Compare material facts, claims, dates, and relief sought."
    chat = get_gemini_chat(temperature=0.1)
    ai_msg = chat.invoke(
        [
            SystemMessage(
                content=(
                    "You are a judicial document comparison assistant for COURT AI. "
                    "Compare ONLY what appears in the provided document excerpts. "
                    "Do NOT decide the case. Cite document titles and page numbers [pX]. "
                    'Return JSON only: {"comparison_summary": string, "agreements": string[], "discrepancies": string[]}'
                )
            ),
            HumanMessage(content=f"Focus: {focus}\n\n" + "\n\n===\n\n".join(blocks)),
        ]
    )

    parsed = extract_json_object(str(ai_msg.content))
    return {
        **state,
        "step_count": state["step_count"] + 1,
        "comparison_summary": str(parsed.get("comparison_summary", "")).strip(),
        "agreements": [str(x) for x in (parsed.get("agreements") or [])],
        "discrepancies": [str(x) for x in (parsed.get("discrepancies") or [])],
    }


def _build_compare_graph():
    graph = StateGraph(CompareState)
    graph.add_node("gather_doc_notes", _gather_doc_notes)
    graph.add_node("synthesize_comparison", _synthesize_comparison)
    graph.set_entry_point("gather_doc_notes")
    graph.add_edge("gather_doc_notes", "synthesize_comparison")
    graph.add_edge("synthesize_comparison", END)
    return graph.compile()


_COMPARE_GRAPH = _build_compare_graph()


def run_document_comparison(payload: DocumentCompareRequest) -> DocumentCompareResponse:
    if len(payload.document_ids) > settings.max_compare_docs:
        raise ValueError(f"Comparison is bounded to at most {settings.max_compare_docs} documents.")

    result = _COMPARE_GRAPH.invoke(
        {
            "document_ids": payload.document_ids,
            "document_titles": payload.document_titles,
            "focus_question": payload.focus_question,
            "step_count": 0,
            "doc_notes": [],
            "citations": [],
            "comparison_summary": "",
            "agreements": [],
            "discrepancies": [],
        },
        config={"recursion_limit": settings.max_graph_steps},
    )

    return DocumentCompareResponse(
        comparison_summary=result["comparison_summary"],
        agreements=result["agreements"],
        discrepancies=result["discrepancies"],
        citations=result["citations"],
        model=settings.gemini_llm_model,
    )
