"""add file_import_state table

Revision ID: l2m3n4o5p6q7
Revises: k1l2m3n4o5p6
Create Date: 2026-09-03 00:00:00.000000

"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = 'l2m3n4o5p6q7'
down_revision = 'a2866c53ac43'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'file_import_state',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('filename', sa.String(), nullable=False),
        sa.Column('resource_type', sa.String(), nullable=False),
        sa.Column('status', sa.String(), nullable=False, server_default='PROCESSING'),
        sa.Column('worker_id', sa.String(), nullable=True),
        sa.Column('lease_until', sa.DateTime(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(), nullable=False, server_default=sa.func.now(), onupdate=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_file_import_state_id'), 'file_import_state', ['id'], unique=False)
    op.create_index(op.f('ix_file_import_state_filename'), 'file_import_state', ['filename'], unique=True)
    op.create_index(op.f('ix_file_import_state_resource_type'), 'file_import_state', ['resource_type'], unique=False)
    op.create_index(op.f('ix_file_import_state_status'), 'file_import_state', ['status'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_file_import_state_status'), table_name='file_import_state')
    op.drop_index(op.f('ix_file_import_state_resource_type'), table_name='file_import_state')
    op.drop_index(op.f('ix_file_import_state_filename'), table_name='file_import_state')
    op.drop_index(op.f('ix_file_import_state_id'), table_name='file_import_state')
    op.drop_table('file_import_state')
