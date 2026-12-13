import uuid
from dataclasses import dataclass
from qdrant_client import QdrantClient
from qdrant_client.models import (
    Distance,
    FieldCondition,
    Filter,
    MatchAny,
    MatchValue,
    PayloadSchemaType,
    PointStruct,
    VectorParams,
)
from ..core.config import settings


@dataclass
class RetrievedChunk:
    vector_id: str
    document_id: str
    page_number: int
    chunk_index: int
    content: str
    score: float


def get_qdrant_client() -> QdrantClient:
    url = settings.qdrant_url.strip()
    api_key = settings.qdrant_api_key.strip()
    if not url or not api_key:
        raise RuntimeError("QDRANT_URL and QDRANT_API_KEY are required for Qdrant Cloud operations.")
    return QdrantClient(url=url, api_key=api_key, timeout=30.0)


def ensure_collection(client: QdrantClient, vector_size: int) -> str:
    collection = settings.qdrant_collection
    existing = {c.name for c in client.get_collections().collections}
    if collection not in existing:
        client.create_collection(
            collection_name=collection,
            vectors_config=VectorParams(size=vector_size, distance=Distance.COSINE),
        )
        for field_name in ("document_id", "court_id", "case_id"):
            client.create_payload_index(
                collection_name=collection,
                field_name=field_name,
                field_schema=PayloadSchemaType.KEYWORD,
            )
    return collection


def upsert_document_vectors(
    *,
    document_id: str,
    court_id: str,
    case_id: str,
    extraction_version: int,
    chunks: list[tuple[int, int, str]],
    vectors: list[list[float]],
) -> list[str]:
    if not chunks or not vectors:
        return []

    client = get_qdrant_client()
    collection = ensure_collection(client, len(vectors[0]))

    # Remove stale vectors for this document before upserting new ones
    delete_document_vectors(document_id, client=client)

    points: list[PointStruct] = []
    vector_ids: list[str] = []

    for (page_number, chunk_index, content), vector in zip(chunks, vectors, strict=True):
        vid = str(uuid.uuid4())
        vector_ids.append(vid)
        points.append(
            PointStruct(
                id=vid,
                vector=vector,
                payload={
                    "document_id": document_id,
                    "court_id": court_id,
                    "case_id": case_id,
                    "page_number": page_number,
                    "chunk_index": chunk_index,
                    "extraction_version": extraction_version,
                    "content": content,
                },
            )
        )

    client.upsert(collection_name=collection, points=points, wait=True)
    return vector_ids


def delete_document_vectors(document_id: str, client: QdrantClient | None = None) -> None:
    qdrant = client or get_qdrant_client()
    collection = settings.qdrant_collection
    existing = {c.name for c in qdrant.get_collections().collections}
    if collection not in existing:
        return
    qdrant.delete(
        collection_name=collection,
        points_selector=Filter(
            must=[FieldCondition(key="document_id", match=MatchValue(value=document_id))]
        ),
        wait=True,
    )


def search_allowed_chunks(
    *,
    query_vector: list[float],
    allowed_document_ids: list[str],
    limit: int = 8,
) -> list[RetrievedChunk]:
    if not allowed_document_ids:
        return []

    client = get_qdrant_client()
    collection = settings.qdrant_collection
    existing = {c.name for c in client.get_collections().collections}
    if collection not in existing:
        return []

    results = client.query_points(
        collection_name=collection,
        query=query_vector,
        query_filter=Filter(
            must=[FieldCondition(key="document_id", match=MatchAny(any=allowed_document_ids))]
        ),
        limit=limit,
        with_payload=True,
    )

    retrieved: list[RetrievedChunk] = []
    for hit in results.points:
        payload = hit.payload or {}
        doc_id = str(payload.get("document_id", ""))
        if doc_id not in allowed_document_ids:
            continue
        retrieved.append(
            RetrievedChunk(
                vector_id=str(hit.id),
                document_id=doc_id,
                page_number=int(payload.get("page_number", 1)),
                chunk_index=int(payload.get("chunk_index", 0)),
                content=str(payload.get("content", "")),
                score=float(hit.score),
            )
        )
    return retrieved


def fetch_document_preview_chunks(
    *,
    document_id: str,
    limit: int = 6,
) -> list[RetrievedChunk]:
    client = get_qdrant_client()
    collection = settings.qdrant_collection
    existing = {c.name for c in client.get_collections().collections}
    if collection not in existing:
        return []

    points, _ = client.scroll(
        collection_name=collection,
        scroll_filter=Filter(
            must=[FieldCondition(key="document_id", match=MatchValue(value=document_id))]
        ),
        limit=limit,
        with_payload=True,
        with_vectors=False,
    )

    chunks = [
        RetrievedChunk(
            vector_id=str(pt.id),
            document_id=document_id,
            page_number=int((pt.payload or {}).get("page_number", 1)),
            chunk_index=int((pt.payload or {}).get("chunk_index", 0)),
            content=str((pt.payload or {}).get("content", "")),
            score=1.0,
        )
        for pt in points
    ]
    chunks.sort(key=lambda c: (c.page_number, c.chunk_index))
    return chunks
