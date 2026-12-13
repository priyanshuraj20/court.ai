import logging
from fastapi import FastAPI
from .api.audio import router as audio_router
from .api.documents import router as documents_router
from .api.judge_ai import router as judge_ai_router

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")

app = FastAPI(title="COURT AI Service", version="0.1.0")

app.include_router(documents_router)
app.include_router(audio_router)
app.include_router(judge_ai_router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "court-ai-service"}
