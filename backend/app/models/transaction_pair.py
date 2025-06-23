from sqlalchemy import Column, Integer, String, ForeignKey
from sqlalchemy.orm import relationship
from app.db.base import Base  # ✅ Use project Base

class TransactionPair(Base):
    __tablename__ = "transaction_pairs"

    id = Column(Integer, primary_key=True, index=True)

    reconciliation_run_id = Column(
        ForeignKey("reconciliation_runs.id", ondelete="CASCADE"), nullable=False
    )
    transaction_a_id = Column(
        ForeignKey("transactions.id", ondelete="CASCADE"), nullable=False
    )
    transaction_b_id = Column(
        ForeignKey("transactions.id", ondelete="CASCADE"), nullable=False
    )
    match_type = Column(String, nullable=False)  # e.g., "exact", "fuzzy", "manual"

    # Relationships
    reconciliation_run = relationship("ReconciliationRun", back_populates="transaction_pairs")
    transaction_a = relationship("Transaction", foreign_keys=[transaction_a_id])
    transaction_b = relationship("Transaction", foreign_keys=[transaction_b_id])
