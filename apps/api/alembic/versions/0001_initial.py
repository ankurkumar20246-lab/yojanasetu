"""Create feedback, help center, and aggregate metric tables.

Revision ID: 0001_initial
Revises:
Create Date: 2026-12-28
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0001_initial"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "feedback_reports",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("client_report_id", sa.String(length=100), nullable=True),
        sa.Column("scheme_id", sa.String(length=100), nullable=False),
        sa.Column("issue_type", sa.String(length=32), nullable=False),
        sa.Column("description", sa.String(length=1000), nullable=False),
        sa.Column("language", sa.String(length=16), nullable=False),
        sa.Column(
            "status",
            sa.String(length=16),
            server_default=sa.text("'pending'"),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "issue_type IN ('wrong_amount', 'wrong_eligibility', 'broken_link', "
            "'outdated_deadline', 'translation_error', 'other')",
            name="ck_feedback_issue_type",
        ),
        sa.CheckConstraint(
            "status IN ('pending', 'reviewed', 'resolved', 'dismissed')",
            name="ck_feedback_status",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("client_report_id", name="uq_feedback_client_report_id"),
    )
    op.create_index(
        "ix_feedback_reports_scheme_id", "feedback_reports", ["scheme_id"], unique=False
    )

    op.create_table(
        "help_centers",
        sa.Column("id", sa.String(length=100), nullable=False),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("center_type", sa.String(length=32), nullable=False),
        sa.Column("state", sa.String(length=2), nullable=False),
        sa.Column("district", sa.String(length=100), nullable=True),
        sa.Column("address", sa.String(length=300), nullable=True),
        sa.Column("helpline", sa.String(length=160), nullable=True),
        sa.Column("maps_url", sa.String(length=500), nullable=True),
        sa.Column("services_note", sa.String(length=1000), nullable=True),
        sa.Column(
            "needs_verification",
            sa.Boolean(),
            server_default=sa.true(),
            nullable=False,
        ),
        sa.CheckConstraint(
            "center_type IN ('csc', 'panchayat', 'block_office', 'district_welfare', 'helpline')",
            name="ck_help_center_type",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_help_centers_center_type", "help_centers", ["center_type"], unique=False)
    op.create_index("ix_help_centers_district", "help_centers", ["district"], unique=False)
    op.create_index("ix_help_centers_state", "help_centers", ["state"], unique=False)

    op.create_table(
        "aggregate_metrics",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("metric_type", sa.String(length=32), nullable=False),
        sa.Column("key", sa.String(length=100), nullable=False),
        sa.Column("subkey", sa.String(length=32), nullable=False),
        sa.Column("count", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "metric_type IN ('scheme_match', 'blocking_field')",
            name="ck_aggregate_metric_type",
        ),
        sa.CheckConstraint("count >= 0", name="ck_aggregate_metric_count"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("metric_type", "key", "subkey", name="uq_aggregate_metric_key"),
    )


def downgrade() -> None:
    op.drop_table("aggregate_metrics")
    op.drop_index("ix_help_centers_state", table_name="help_centers")
    op.drop_index("ix_help_centers_district", table_name="help_centers")
    op.drop_index("ix_help_centers_center_type", table_name="help_centers")
    op.drop_table("help_centers")
    op.drop_index("ix_feedback_reports_scheme_id", table_name="feedback_reports")
    op.drop_table("feedback_reports")
