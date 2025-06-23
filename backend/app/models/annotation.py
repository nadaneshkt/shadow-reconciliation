from sqlalchemy import Column, Boolean, ForeignKey, Text, DateTime
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
import uuid
from app.db.base import Base

class Annotation(Base):
    __tablename__ = "annotations"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    transaction_id_1 = Column(UUID(as_uuid=True), ForeignKey("transactions.id"), nullable=False)
    transaction_id_2 = Column(UUID(as_uuid=True), ForeignKey("transactions.id"), nullable=False)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    is_match = Column(Boolean, nullable=False)
    comment = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    transaction1 = relationship("Transaction", foreign_keys=[transaction_id_1])
    transaction2 = relationship("Transaction", foreign_keys=[transaction_id_2])
    user = relationship("User")
