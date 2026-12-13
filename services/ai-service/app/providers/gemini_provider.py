import json
import re
from typing import Any
from langchain_google_genai import ChatGoogleGenerativeAI, GoogleGenerativeAIEmbeddings
from ..core.config import settings


def require_gemini_key() -> str:
    key = settings.gemini_api_key.strip()
    if not key:
        raise RuntimeError("GEMINI_API_KEY is required for real Gemini inference and embeddings.")
    return key


def get_gemini_embeddings() -> GoogleGenerativeAIEmbeddings:
    api_key = require_gemini_key()
    model = settings.gemini_embedding_model
    if not model.startswith("models/"):
        model = f"models/{model}"
    return GoogleGenerativeAIEmbeddings(
        model=model,
        google_api_key=api_key,
    )


def get_gemini_chat(temperature: float = 0.1) -> ChatGoogleGenerativeAI:
    api_key = require_gemini_key()
    return ChatGoogleGenerativeAI(
        model=settings.gemini_llm_model,
        google_api_key=api_key,
        temperature=temperature,
    )


def extract_json_object(raw_text: str) -> dict[str, Any]:
    text = raw_text.strip()
    fenced = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", text, flags=re.DOTALL)
    if fenced:
        text = fenced.group(1)
    else:
        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end != -1 and end > start:
            text = text[start : end + 1]
    parsed = json.loads(text)
    if not isinstance(parsed, dict):
        raise ValueError("Expected JSON object from Gemini response.")
    return parsed
