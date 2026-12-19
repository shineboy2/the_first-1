"""add global_mappings

Revision ID: m3n4o5p6q7r8
Revises: l2m3n4o5p6q7
Create Date: 2026-09-07 01:00:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = 'm3n4o5p6q7r8'
down_revision: Union[str, None] = 'l2m3n4o5p6q7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Create global_index_mappings
    op.create_table('global_index_mappings',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('raw_index', sa.String(length=100), nullable=False),
        sa.Column('display_name', sa.String(length=200), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_global_index_mappings_raw_index'), 'global_index_mappings', ['raw_index'], unique=True)

    # 2. Create global_field_mappings
    op.create_table('global_field_mappings',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('index_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('raw_field', sa.String(length=200), nullable=False),
        sa.Column('display_name', sa.String(length=200), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['index_id'], ['global_index_mappings.id'], ),
        sa.PrimaryKeyConstraint('id')
    )

    # 3. Update request_types
    # Drop existing field_mapping and index_mapping columns
    op.drop_column('request_types', 'field_mapping')
    op.drop_column('request_types', 'index_mapping')
    
    # Add use_global_mapping column
    op.add_column('request_types', sa.Column('use_global_mapping', sa.Boolean(), server_default=sa.text('true'), nullable=False))


def downgrade() -> None:
    # Reverse operations for downgrade
    op.drop_column('request_types', 'use_global_mapping')
    op.add_column('request_types', sa.Column('index_mapping', postgresql.JSON(astext_type=sa.Text()), autoincrement=False, nullable=True))
    op.add_column('request_types', sa.Column('field_mapping', postgresql.JSON(astext_type=sa.Text()), autoincrement=False, nullable=True))
    
    op.drop_table('global_field_mappings')
    op.drop_index(op.f('ix_global_index_mappings_raw_index'), table_name='global_index_mappings')
    op.drop_table('global_index_mappings')
