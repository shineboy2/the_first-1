"""merge multiple heads

Revision ID: 1d2aaf4d9489
Revises: 5d6fe8b796cf, p6q7r8s9t0u1
Create Date: 2026-09-14 10:41:22.234458

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '1d2aaf4d9489'
down_revision: Union[str, None] = ('5d6fe8b796cf', 'p6q7r8s9t0u1')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
