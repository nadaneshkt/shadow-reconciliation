# app/models/mapping_template.py

from sqlalchemy import Column, String, DateTime, ForeignKey, JSON, Index
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.sql import func
from app.db.base import Base
import uuid


class MappingTemplate(Base):
    """Saved per-source column-mapping templates for repeat CSV uploads."""

    __tablename__ = "mapping_templates"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id"),
        nullable=False,
        index=True,
    )
    name = Column(String, nullable=False)
    source_key = Column(String, nullable=False, index=True)
    column_map = Column(JSON, nullable=False, default=dict)

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    # Composite index for user + source_key lookups
    __table_args__ = (
        Index("ix_mapping_templates_user_source", "user_id", "source_key"),
    )
