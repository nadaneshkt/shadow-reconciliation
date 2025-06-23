# app/models/mismatch_review.py

from sqlalchemy import Column, String, Boolean, ForeignKey, DateTime, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.db.base import Base
from sqlalchemy.sql import func
import uuid

class MismatchReview(Base):
    __tablename__ = "mismatch_reviews"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)

    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    transaction_id = Column(UUID(as_uuid=True), ForeignKey("transactions.id"), nullable=False)
    mismatch_id = Column(UUID(as_uuid=True), ForeignKey("mismatches.id"), nullable=False)

    comment = Column(Text, nullable=True)
    tag = Column(String(64), nullable=True)
    resolved = Column(Boolean, default=False, nullable=False)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

    # ✅ Relationships
    user = relationship("User", back_populates="mismatch_reviews")
    transaction = relationship("Transaction", back_populates="mismatch_reviews")
    mismatch = relationship("Mismatch", back_populates="reviews")
