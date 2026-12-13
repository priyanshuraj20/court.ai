import httpx
from ..core.config import settings
from ..schemas.contracts import AudioTranscribeResponse, TranscriptSegmentOut

GROQ_TRANSCRIBE_URL = "https://api.groq.com/openai/v1/audio/transcriptions"


async def transcribe_with_groq(
    audio_bytes: bytes,
    filename: str,
    mime_type: str,
    language: str | None = None,
) -> AudioTranscribeResponse:
    api_key = settings.groq_api_key.strip()
    if not api_key:
        raise RuntimeError("GROQ_API_KEY is required for real Groq Whisper transcription.")

    data: dict[str, str] = {
        "model": settings.groq_whisper_model,
        "response_format": "verbose_json",
        "timestamp_granularities[]": "segment",
    }
    if language:
        data["language"] = language

    files = {
        "file": (filename, audio_bytes, mime_type),
    }

    async with httpx.AsyncClient(timeout=180.0) as client:
        response = await client.post(
            GROQ_TRANSCRIBE_URL,
            headers={"Authorization": f"Bearer {api_key}"},
            data=data,
            files=files,
        )

    if response.status_code >= 400:
        detail = response.text[:300]
        raise RuntimeError(f"Groq Whisper API failed ({response.status_code}): {detail}")

    payload = response.json()
    raw_segments = payload.get("segments") or []
    segments: list[TranscriptSegmentOut] = []

    for idx, seg in enumerate(raw_segments):
        text = str(seg.get("text", "")).strip()
        if not text:
            continue
        start_ms = max(0, int(round(float(seg.get("start", 0.0)) * 1000)))
        end_ms = max(start_ms, int(round(float(seg.get("end", 0.0)) * 1000)))
        avg_logprob = seg.get("avg_logprob")
        confidence = None
        if isinstance(avg_logprob, (int, float)):
            # Convert logprob (-2..0) into bounded 0..1 confidence estimate
            confidence = round(max(0.0, min(1.0, float(avg_logprob) + 1.0)), 3)

        segments.append(
            TranscriptSegmentOut(
                segment_index=len(segments),
                start_ms=start_ms,
                end_ms=end_ms,
                speaker_label="SPEAKER_00",
                text=text,
                confidence=confidence,
            )
        )

    if not segments:
        full_text = str(payload.get("text", "")).strip()
        duration_sec = float(payload.get("duration") or 0.0)
        if full_text:
            segments.append(
                TranscriptSegmentOut(
                    segment_index=0,
                    start_ms=0,
                    end_ms=max(1000, int(round(duration_sec * 1000))),
                    speaker_label="SPEAKER_00",
                    text=full_text,
                    confidence=None,
                )
            )

    duration_ms = (
        int(round(float(payload["duration"]) * 1000))
        if isinstance(payload.get("duration"), (int, float))
        else (segments[-1].end_ms if segments else None)
    )

    return AudioTranscribeResponse(
        provider="groq",
        model=settings.groq_whisper_model,
        language=payload.get("language"),
        duration_ms=duration_ms,
        segments=segments,
    )
