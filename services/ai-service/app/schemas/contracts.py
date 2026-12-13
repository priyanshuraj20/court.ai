from typing import Literal
from pydantic import BaseModel, Field


class ExtractedPageSchema(BaseModel):
    page_number: int = Field(..., ge=1)
    extracted_text: str
    extraction_method: Literal["selectable", "ocr", "mixed"]
    confidence: float | None = None


class DocumentChunkSchema(BaseModel):
    page_number: int = Field(..., ge=1)
    chunk_index: int = Field(..., ge=0)
    char_start: int = Field(..., ge=0)
    char_end: int = Field(..., ge=0)
    content: str
    vector_id: str


class DocumentIngestResponse(BaseModel):
    page_count: int = Field(..., ge=1)
    pages: list[ExtractedPageSchema]
    chunks: list[DocumentChunkSchema]
    embedding_model: str


class TranscriptSegmentOut(BaseModel):
    segment_index: int = Field(..., ge=0)
    start_ms: int = Field(..., ge=0)
    end_ms: int = Field(..., ge=0)
    speaker_label: str
    text: str
    confidence: float | None = None


class AudioTranscribeResponse(BaseModel):
    provider: str
    model: str
    language: str | None = None
    duration_ms: int | None = None
    segments: list[TranscriptSegmentOut]


class CitationOut(BaseModel):
    source_type: Literal["document", "transcript"]
    document_id: str | None = None
    document_title: str | None = None
    page_number: int | None = None
    transcript_id: str | None = None
    segment_id: str | None = None
    start_ms: int | None = None
    end_ms: int | None = None
    snippet: str


class RagQaRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=2000)
    allowed_document_ids: list[str] = Field(..., min_length=1)
    document_titles: dict[str, str] = Field(default_factory=dict)


class RagQaResponse(BaseModel):
    answer: str
    abstained: bool
    citations: list[CitationOut]
    model: str


class DocumentCompareRequest(BaseModel):
    document_ids: list[str] = Field(..., min_length=2, max_length=5)
    document_titles: dict[str, str] = Field(default_factory=dict)
    focus_question: str | None = Field(default=None, max_length=1000)


class DocumentCompareResponse(BaseModel):
    comparison_summary: str
    agreements: list[str]
    discrepancies: list[str]
    citations: list[CitationOut]
    model: str


class TranscriptSegmentIn(BaseModel):
    segment_id: str
    segment_index: int
    start_ms: int
    end_ms: int
    speaker_label: str
    text: str


class TranscriptSummaryRequest(BaseModel):
    transcript_id: str
    case_title: str
    language: Literal["en", "hi"] = "en"
    segments: list[TranscriptSegmentIn] = Field(..., min_length=1)


class TranscriptSummaryResponse(BaseModel):
    key_issues: list[str]
    arguments_summary: list[str]
    directions_or_orders: list[str]
    next_steps: list[str]
    citations: list[CitationOut]
    model: str


class DocumentSummaryRequest(BaseModel):
    document_id: str
    document_title: str


class DocumentSummaryResponse(BaseModel):
    document_id: str
    document_title: str
    summary: str
    key_points: list[str]
    citations: list[CitationOut]
    model: str


class DocumentExtractRequest(BaseModel):
    document_id: str
    document_title: str


class DocumentExtractResponse(BaseModel):
    document_id: str
    document_title: str
    parties: list[str]
    key_dates: list[str]
    relief_sought: list[str]
    key_clauses: list[str]
    citations: list[CitationOut]
    model: str


class CitizenExplainOrderRequest(BaseModel):
    document_id: str
    document_title: str
    language: Literal["en", "hi"] = "en"


class CitizenExplainOrderResponse(BaseModel):
    document_id: str
    document_title: str
    language: Literal["en", "hi"]
    plain_summary: str
    next_steps: list[str]
    important_dates: list[str]
    citations: list[CitationOut]
    disclaimer: str
    model: str


class CitizenAssistantRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    language: Literal["en", "hi"] = "en"
    public_case_context: str | None = None
    document_id: str | None = None
    document_title: str | None = None


class CitizenAssistantResponse(BaseModel):
    intent: str
    answer: str
    citations: list[CitationOut]
    model: str
