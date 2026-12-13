"""users.roundup_step: a student's own round-up step

NULL keeps the default smart rule; a value (1-500) rounds every purchase up to
the next multiple of that many rupees.

PostgreSQL only (SQLite dev databases are upgraded in place on start-up).
Idempotent, like 007-010.

Revision ID: 011_roundup_step
Revises: 010_password_resets
"""

from alembic import op

revision = "011_roundup_step"
down_revision = "010_password_resets"
branch_labels = None
depends_on = None


def upgrade():
    if op.get_bind().dialect.name != "postgresql":
        return
    op.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS roundup_step INTEGER")


def downgrade():
    pass
