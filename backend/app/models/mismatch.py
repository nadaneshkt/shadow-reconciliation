# app/models/mismatch.py

from sqlalchemy import Column, String, Boolean, DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.db.base import Base
from datetime import datetime
import uuid

class Mismatch(Base):
    __tablename__ = "mismatches"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)

    transaction_id = Column(UUID(as_uuid=True), ForeignKey("transactions.id"), nullable=False)
    reconciliation_run_id = Column(UUID(as_uuid=True), ForeignKey("reconciliation_runs.id"), nullable=False)
    type = Column(String, nullable=False, default="unknown")
    resolved = Column(Boolean, default=False, nullable=False)
    resolved_by = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    resolved_at = Column(DateTime(timezone=True), nullable=True)
    resolution_notes = Column(String, nullable=True)

    # ✅ Relationships
    transaction = relationship("Transaction", back_populates="mismatches")
    reconciliation_run = relationship("ReconciliationRun", back_populates="mismatches")
    resolver = relationship("User", back_populates="mismatches_resolved", foreign_keys=[resolved_by])
    reviews = relationship("MismatchReview", back_populates="mismatch", cascade="all, delete-orphan")
