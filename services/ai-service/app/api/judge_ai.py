from fastapi import APIRouter, Depends, HTTPException, status
from ..core.auth import require_internal_token
from ..pipelines.doc_compare import run_document_comparison
from ..pipelines.document_ai import (
    run_citizen_assistant,
    run_citizen_order_explanation,
    run_document_extraction,
    run_document_summary,
)
from ..pipelines.rag_qa import run_rag_qa
from ..pipelines.transcript_summary import run_transcript_summary
from ..schemas.contracts import (
    CitizenAssistantRequest,
    CitizenAssistantResponse,
    CitizenExplainOrderRequest,
    CitizenExplainOrderResponse,
    DocumentCompareRequest,
    DocumentCompareResponse,
    DocumentExtractRequest,
    DocumentExtractResponse,
    DocumentSummaryRequest,
    DocumentSummaryResponse,
    RagQaRequest,
    RagQaResponse,
    TranscriptSummaryRequest,
    TranscriptSummaryResponse,
)

router = APIRouter(
    prefix="/internal",
    tags=["judge-ai"],
    dependencies=[Depends(require_internal_token)],
)


@router.post("/rag/qa", response_model=RagQaResponse)
def rag_qa(payload: RagQaRequest) -> RagQaResponse:
    try:
        return run_rag_qa(payload)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"RAG Q&A failed: {exc}",
        ) from exc


@router.post("/workflows/compare", response_model=DocumentCompareResponse)
def compare_documents(payload: DocumentCompareRequest) -> DocumentCompareResponse:
    try:
        return run_document_comparison(payload)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Document comparison failed: {exc}",
        ) from exc


@router.post("/summaries/transcript", response_model=TranscriptSummaryResponse)
def summarize_transcript(payload: TranscriptSummaryRequest) -> TranscriptSummaryResponse:
    try:
        return run_transcript_summary(payload)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Transcript summarization failed: {exc}",
        ) from exc


@router.post("/summaries/document", response_model=DocumentSummaryResponse)
def summarize_document(payload: DocumentSummaryRequest) -> DocumentSummaryResponse:
    try:
        return run_document_summary(payload)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Document summarization failed: {exc}",
        ) from exc


@router.post("/documents/extract", response_model=DocumentExtractResponse)
def extract_document(payload: DocumentExtractRequest) -> DocumentExtractResponse:
    try:
        return run_document_extraction(payload)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Document extraction failed: {exc}",
        ) from exc


@router.post("/citizen/explain-order", response_model=CitizenExplainOrderResponse)
def explain_order_for_citizen(
    payload: CitizenExplainOrderRequest,
) -> CitizenExplainOrderResponse:
    try:
        return run_citizen_order_explanation(payload)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Order explanation failed: {exc}",
        ) from exc


@router.post("/citizen/assistant", response_model=CitizenAssistantResponse)
def citizen_assistant(payload: CitizenAssistantRequest) -> CitizenAssistantResponse:
    try:
        return run_citizen_assistant(payload)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Citizen assistant failed: {exc}",
        ) from exc
