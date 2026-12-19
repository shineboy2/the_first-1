"""merge multiple heads

Revision ID: bb15edbbd914
Revises: 1d2aaf4d9489
Create Date: 2026-09-14 10:41:46.246167

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'bb15edbbd914'
down_revision: Union[str, None] = '1d2aaf4d9489'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
