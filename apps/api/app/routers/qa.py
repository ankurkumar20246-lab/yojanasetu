"""Grounded retrieval Q&A endpoint."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from ..context import ContextDep
from ..schemas import QACitationModel, QARequest, QAResponse
from ..services.catalog import find_scheme_by_slug
from ..services.rag_qa import SchemeRetriever, answer_question

router = APIRouter(tags=["qa"])


@router.post("/qa", response_model=QAResponse)
def ask_question(payload: QARequest, context: ContextDep) -> QAResponse:
    """Answer strictly from loaded scheme YAML fields with citations, or say I don't know."""

    if (
        payload.scheme_slug is not None
        and find_scheme_by_slug(context.schemes, payload.scheme_slug) is None
    ):
        raise HTTPException(status_code=404, detail="Scheme not found")
    retriever = SchemeRetriever(context.schemes)
    result = answer_question(
        retriever,
        payload.question,
        payload.lang,
        payload.scheme_slug,
    )
    return QAResponse(
        answer=result["answer"],
        grounded=result["grounded"],
        citations=[QACitationModel.model_validate(citation) for citation in result["citations"]],
        disclaimer=result["disclaimer"],
    )
