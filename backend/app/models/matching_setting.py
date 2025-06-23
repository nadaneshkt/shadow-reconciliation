# app/models/matching_settings.py

from sqlalchemy import Column, Integer, Float, Boolean, ForeignKey, DateTime
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.db.database import Base
from sqlalchemy.sql import func

class MatchingSetting(Base):
    __tablename__ = "matching_settings"

    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), primary_key=True)

    amount_tolerance = Column(Float, nullable=True)           # ₹1.00 means +/- ₹1 range allowed
    date_tolerance_days = Column(Integer, nullable=True)      # 3 means ±3 calendar days allowed
    ignore_case_in_reference = Column(Boolean, default=False, nullable=False)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

    # ✅ One-to-one relationship (each user has at most one setting)
    user = relationship("User", back_populates="matching_setting", uselist=False)
