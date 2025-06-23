# app/models/transaction.py

from sqlalchemy import Column, String, Float, Date, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.db.base import Base
import uuid

class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    date = Column(Date, nullable=False)
    amount = Column(Float, nullable=False)
    currency = Column(String(3), nullable=False)
    description = Column(String, nullable=True)
    type = Column(String, nullable=False)  # "debit" or "credit"
    reference = Column(String, nullable=True)
    source = Column(String, nullable=True)

    # ✅ Relationships
    user = relationship("User", back_populates="transactions")

    # ✅ Used in mismatches
    mismatches = relationship("Mismatch", back_populates="transaction", cascade="all, delete-orphan")

    # ✅ Used for user feedback loop (Phase 8)
    mismatch_reviews = relationship("MismatchReview", back_populates="transaction", cascade="all, delete-orphan")
