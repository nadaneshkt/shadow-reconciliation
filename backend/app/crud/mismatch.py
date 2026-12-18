from sqlalchemy.orm import Session
from app.models.mismatch import Mismatch
from app.models.transaction import Transaction
from app.models.reconciliation_run import ReconciliationRun
from datetime import datetime
from typing import Optional
from uuid import UUID

async def resolve_mismatch(db: Session, mismatch_id: UUID, user_id: UUID, resolution_notes: Optional[str]) -> Mismatch:
    # Only allow resolving a mismatch belonging to a run and transaction owned by the current user.
    mismatch = (
        db.query(Mismatch)
        .join(Transaction, Mismatch.transaction_id == Transaction.id)
        .join(ReconciliationRun, Mismatch.reconciliation_run_id == ReconciliationRun.id)
        .filter(
            Mismatch.id == mismatch_id,
            Transaction.user_id == user_id,
            ReconciliationRun.user_id == user_id,
        )
        .first()
    )
    if not mismatch:
        return None
    if mismatch.resolved:
        return False
    mismatch.resolved = True
    mismatch.resolved_by = user_id
    mismatch.resolved_at = datetime.utcnow()
    mismatch.resolution_notes = resolution_notes
    db.commit()
    db.refresh(mismatch)
    return mismatch
