"""Database layer: SQLAlchemy 2.0 models, sessions, and seed helpers."""

from .base import Base
from .models import AggregateMetric, FeedbackReport, HelpCenter
from .seed import HELP_CENTER_SEEDS, SeedResult, seed_help_centers
from .session import (
    build_engine,
    create_session_factory,
    initialize_database,
    session_scope,
)

__all__ = [
    "AggregateMetric",
    "Base",
    "FeedbackReport",
    "HELP_CENTER_SEEDS",
    "HelpCenter",
    "SeedResult",
    "build_engine",
    "create_session_factory",
    "initialize_database",
    "seed_help_centers",
    "session_scope",
]
