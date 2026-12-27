# app/models/reconciliation_run.py

from sqlalchemy import Column, DateTime, ForeignKey, JSON
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from uuid import uuid4
from datetime import datetime
from app.db.base import Base

class ReconciliationRun(Base):
    __tablename__ = "reconciliation_runs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid4, index=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)

    exact_matches = Column(JSON, nullable=True)
    fuzzy_matches = Column(JSON, nullable=True)
    unmatched_a = Column(JSON, nullable=True)
    unmatched_b = Column(JSON, nullable=True)
    duplicates_a = Column(JSON, nullable=True)
    duplicates_b = Column(JSON, nullable=True)
    settings_used = Column(JSON, nullable=True)

    run_timestamp = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)

    @property
    def batch_matches(self):
        """Batch matches are stored inside settings_used for backward compatibility."""
        settings = self.settings_used
        if isinstance(settings, dict):
            matches = settings.get("batch_matches", [])
            if isinstance(matches, list):
                return matches
        return []

    # ✅ Relationships
    user = relationship("User", back_populates="reconciliation_runs")

    transaction_pairs = relationship(
        "TransactionPair",
        back_populates="reconciliation_run",
        cascade="all, delete-orphan"
    )

    mismatches = relationship(
        "Mismatch",
        back_populates="reconciliation_run",
        cascade="all, delete-orphan"
    )
