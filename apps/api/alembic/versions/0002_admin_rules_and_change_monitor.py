"""Create admin rule submission, version, and change review task tables.

Revision ID: 0002_admin_rules
Revises: 0001_initial
Create Date: 2026-12-30
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0002_admin_rules"
down_revision: str | None = "0001_initial"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "rule_submissions",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("scheme_id", sa.String(length=100), nullable=False),
        sa.Column("scheme_slug", sa.String(length=120), nullable=False),
        sa.Column("base_version", sa.String(length=32), nullable=True),
        sa.Column("proposed_yaml", sa.Text(), nullable=False),
        sa.Column("diff", sa.Text(), nullable=False),
        sa.Column(
            "status",
            sa.String(length=16),
            server_default=sa.text("'pending'"),
            nullable=False,
        ),
        sa.Column(
            "submitted_by",
            sa.String(length=120),
            server_default=sa.text("'admin'"),
            nullable=False,
        ),
        sa.Column("review_note", sa.String(length=1000), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint(
            "status IN ('pending', 'approved', 'rejected')",
            name="ck_rule_submission_status",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_rule_submissions_scheme_id", "rule_submissions", ["scheme_id"])
    op.create_index("ix_rule_submissions_scheme_slug", "rule_submissions", ["scheme_slug"])

    op.create_table(
        "rule_versions",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("scheme_id", sa.String(length=100), nullable=False),
        sa.Column("scheme_slug", sa.String(length=120), nullable=False),
        sa.Column("version_number", sa.Integer(), nullable=False),
        sa.Column("yaml_content", sa.Text(), nullable=False),
        sa.Column("diff", sa.Text(), nullable=False),
        sa.Column("submission_id", sa.String(length=36), nullable=True),
        sa.Column("change_note", sa.String(length=500), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("scheme_slug", "version_number", name="uq_rule_version_number"),
    )
    op.create_index("ix_rule_versions_scheme_id", "rule_versions", ["scheme_id"])
    op.create_index("ix_rule_versions_scheme_slug", "rule_versions", ["scheme_slug"])

    op.create_table(
        "change_review_tasks",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("scheme_id", sa.String(length=100), nullable=False),
        sa.Column("scheme_slug", sa.String(length=120), nullable=False),
        sa.Column("source_url", sa.String(length=500), nullable=False),
        sa.Column("old_hash", sa.String(length=64), nullable=True),
        sa.Column("new_hash", sa.String(length=64), nullable=False),
        sa.Column(
            "status",
            sa.String(length=16),
            server_default=sa.text("'open'"),
            nullable=False,
        ),
        sa.Column(
            "detected_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("resolution_note", sa.String(length=500), nullable=True),
        sa.CheckConstraint(
            "status IN ('open', 'resolved', 'dismissed')",
            name="ck_change_review_task_status",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_change_review_tasks_scheme_id", "change_review_tasks", ["scheme_id"])
    op.create_index("ix_change_review_tasks_scheme_slug", "change_review_tasks", ["scheme_slug"])


def downgrade() -> None:
    op.drop_index("ix_change_review_tasks_scheme_slug", table_name="change_review_tasks")
    op.drop_index("ix_change_review_tasks_scheme_id", table_name="change_review_tasks")
    op.drop_table("change_review_tasks")
    op.drop_index("ix_rule_versions_scheme_slug", table_name="rule_versions")
    op.drop_index("ix_rule_versions_scheme_id", table_name="rule_versions")
    op.drop_table("rule_versions")
    op.drop_index("ix_rule_submissions_scheme_slug", table_name="rule_submissions")
    op.drop_index("ix_rule_submissions_scheme_id", table_name="rule_submissions")
    op.drop_table("rule_submissions")
