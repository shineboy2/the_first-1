"""add rate limit fields to user

Revision ID: n4o5p6q7r8s9
Revises: m3n4o5p6q7r8
Create Date: 2026-09-07 07:00:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = 'n4o5p6q7r8s9'
down_revision: Union[str, None] = 'm3n4o5p6q7r8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add rate_limit_per_minute and rate_limit_per_hour with default 10 and 100
    op.add_column('users', sa.Column('rate_limit_per_minute', sa.Integer(), server_default='10', nullable=False))
    op.add_column('users', sa.Column('rate_limit_per_hour', sa.Integer(), server_default='100', nullable=False))


def downgrade() -> None:
    op.drop_column('users', 'rate_limit_per_hour')
    op.drop_column('users', 'rate_limit_per_minute')
