"""password_resets: one-time password-reset codes

PostgreSQL only (SQLite dev databases get new tables from `create_all` on start-up).
Idempotent, like 007-009.

Revision ID: 010_password_resets
Revises: 009_wellness_summary_source
"""

from alembic import op

revision = "010_password_resets"
down_revision = "009_wellness_summary_source"
branch_labels = None
depends_on = None


def upgrade():
    if op.get_bind().dialect.name != "postgresql":
        return
    op.execute(
        "CREATE TABLE IF NOT EXISTS password_resets ("
        "reset_id SERIAL PRIMARY KEY, "
        "user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE, "
        "token_hash VARCHAR NOT NULL UNIQUE, "
        "created_at TIMESTAMP, "
        "expires_at TIMESTAMP NOT NULL, "
        "used_at TIMESTAMP)"
    )
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_password_resets_reset_id "
        "ON password_resets (reset_id)"
    )
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_password_resets_user_id "
        "ON password_resets (user_id)"
    )


def downgrade():
    pass
