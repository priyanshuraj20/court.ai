from langchain_core.messages import HumanMessage, SystemMessage
from ..core.config import settings
from ..providers.gemini_provider import extract_json_object, get_gemini_chat
from ..schemas.contracts import (
    CitationOut,
    TranscriptSummaryRequest,
    TranscriptSummaryResponse,
)

SUMMARY_SYSTEM_PROMPT = """You are a judicial hearing summary assistant for COURT AI.
Rules:
1. Summarize ONLY what is present in the hearing transcript segments below.
2. Do NOT decide the case or predict outcomes.
3. Reference segment indices [seg:<segment_index>] where possible.
4. Return valid JSON only with keys:
{
  "key_issues": string[],
  "arguments_summary": string[],
  "directions_or_orders": string[],
  "next_steps": string[],
  "cited_segment_indices": integer[]
}"""


def run_transcript_summary(payload: TranscriptSummaryRequest) -> TranscriptSummaryResponse:
    segment_lines = []
    seg_by_index = {}
    for seg in payload.segments:
        seg_by_index[seg.segment_index] = seg
        segment_lines.append(
            f"[seg:{seg.segment_index} | {seg.start_ms}ms-{seg.end_ms}ms | {seg.speaker_label}] {seg.text}"
        )

    lang_instruction = "Write the summary in Hindi (Devanagari)." if payload.language == "hi" else "Write the summary in English."
    chat = get_gemini_chat(temperature=0.1)
    ai_msg = chat.invoke(
        [
            SystemMessage(content=f"{SUMMARY_SYSTEM_PROMPT}\n{lang_instruction}"),
            HumanMessage(
                content=f"Case: {payload.case_title}\n\nTranscript Segments:\n" + "\n".join(segment_lines)
            ),
        ]
    )

    parsed = extract_json_object(str(ai_msg.content))
    citations: list[CitationOut] = []
    for raw_idx in parsed.get("cited_segment_indices") or []:
        if isinstance(raw_idx, int) and raw_idx in seg_by_index:
            seg = seg_by_index[raw_idx]
            citations.append(
                CitationOut(
                    source_type="transcript",
                    transcript_id=payload.transcript_id,
                    segment_id=seg.segment_id,
                    start_ms=seg.start_ms,
                    end_ms=seg.end_ms,
                    snippet=seg.text[:220],
                )
            )

    if not citations and payload.segments:
        first = payload.segments[0]
        citations.append(
            CitationOut(
                source_type="transcript",
                transcript_id=payload.transcript_id,
                segment_id=first.segment_id,
                start_ms=first.start_ms,
                end_ms=first.end_ms,
                snippet=first.text[:220],
            )
        )

    return TranscriptSummaryResponse(
        key_issues=[str(x) for x in (parsed.get("key_issues") or [])],
        arguments_summary=[str(x) for x in (parsed.get("arguments_summary") or [])],
        directions_or_orders=[str(x) for x in (parsed.get("directions_or_orders") or [])],
        next_steps=[str(x) for x in (parsed.get("next_steps") or [])],
        citations=citations,
        model=settings.gemini_llm_model,
    )
