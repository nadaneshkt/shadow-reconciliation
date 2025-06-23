"""Add Comment table

Revision ID: 05f3e015fb70
Revises: b7bd8059c613
Create Date: 2025-06-17 13:13:37.910459

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '05f3e015fb70'
down_revision: Union[str, None] = 'b7bd8059c613'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
