# app/models/user.py

from sqlalchemy import Column, String, DateTime, Enum
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from app.db.base import Base
import enum
import uuid

# Define roles for RBAC
class UserRole(enum.Enum):
    analyst = "analyst"
    manager = "manager"
    auditor = "auditor"

class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    full_name = Column(String, nullable=False)
    role = Column(Enum(UserRole), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # ✅ Transactions uploaded by this user
    transactions = relationship("Transaction", back_populates="user", cascade="all, delete-orphan")

    # ✅ Reconciliation runs performed by this user
    reconciliation_runs = relationship("ReconciliationRun", back_populates="user", cascade="all, delete-orphan")

    # ✅ Mismatch reviews (comments/tags/feedback)
    mismatch_reviews = relationship("MismatchReview", back_populates="user", cascade="all, delete-orphan")

    # ✅ Mismatches resolved by this user
    mismatches_resolved = relationship(
        "Mismatch",
        back_populates="resolver",
        foreign_keys="[Mismatch.resolved_by]",
        cascade="all, delete-orphan"
    )

    # ✅ Matching settings used by AI suggestions
    matching_setting = relationship(
        "MatchingSetting",
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan"
    )
