from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from ..core.auth import require_internal_token
from ..providers.groq_stt import transcribe_with_groq
from ..schemas.contracts import AudioTranscribeResponse

router = APIRouter(
    prefix="/internal/audio",
    tags=["audio"],
    dependencies=[Depends(require_internal_token)],
)


@router.post("/transcribe", response_model=AudioTranscribeResponse)
async def transcribe_audio(
    file: UploadFile = File(...),
    language: str | None = Form(default=None),
) -> AudioTranscribeResponse:
    audio_bytes = await file.read()
    if not audio_bytes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Audio file is empty.")

    try:
        return await transcribe_with_groq(
            audio_bytes=audio_bytes,
            filename=file.filename or "hearing.mp3",
            mime_type=file.content_type or "audio/mpeg",
            language=language or None,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Groq Whisper transcription failed: {exc}",
        ) from exc
