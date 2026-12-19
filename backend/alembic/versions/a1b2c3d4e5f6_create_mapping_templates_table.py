"""create mapping templates table

Revision ID: a1b2c3d4e5f6
Revises: f3a9c1d7e2b4
Create Date: 2026-12-19 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a1b2c3d4e5f6'
down_revision: Union[str, None] = 'f3a9c1d7e2b4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create the mapping_templates table."""
    op.create_table(
        'mapping_templates',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('name', sa.String(), nullable=False),
        sa.Column('source_key', sa.String(), nullable=False),
        sa.Column('column_map', sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column(
            'created_at',
            sa.DateTime(timezone=True),
            server_default=sa.text('now()'),
            nullable=False,
        ),
        sa.Column(
            'updated_at',
            sa.DateTime(timezone=True),
            server_default=sa.text('now()'),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_mapping_templates_id'), 'mapping_templates', ['id'], unique=False)
    op.create_index(op.f('ix_mapping_templates_user_id'), 'mapping_templates', ['user_id'], unique=False)
    op.create_index(op.f('ix_mapping_templates_source_key'), 'mapping_templates', ['source_key'], unique=False)
    op.create_index('ix_mapping_templates_user_source', 'mapping_templates', ['user_id', 'source_key'], unique=False)


def downgrade() -> None:
    """Drop the mapping_templates table."""
    op.drop_index('ix_mapping_templates_user_source', table_name='mapping_templates')
    op.drop_index(op.f('ix_mapping_templates_source_key'), table_name='mapping_templates')
    op.drop_index(op.f('ix_mapping_templates_user_id'), table_name='mapping_templates')
    op.drop_index(op.f('ix_mapping_templates_id'), table_name='mapping_templates')
    op.drop_table('mapping_templates')
