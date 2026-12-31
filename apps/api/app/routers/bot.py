"""Webhook endpoint for mock WhatsApp and SMS messaging bots."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, status

from ..adapters.messaging import (
    MessagingChannelError,
    MessagingError,
    MessagingPiiError,
    get_messaging_adapter,
)
from ..context import ContextDep
from ..schemas import BotWebhookResponse

router = APIRouter(prefix="/bot", tags=["bot"])


@router.post("/webhook/{channel}", response_model=BotWebhookResponse)
def bot_webhook(
    channel: str,
    payload: dict[str, object],
    context: ContextDep,
) -> BotWebhookResponse:
    """Parse an inbound message, look up public schemes, and reply without storing PII."""

    try:
        adapter = get_messaging_adapter(channel)
    except MessagingChannelError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    try:
        result = adapter.handle_message(payload, context.schemes)
    except MessagingPiiError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)
        ) from exc
    except MessagingError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)
        ) from exc
    return BotWebhookResponse.model_validate(result)
