from sqlalchemy.orm import Session
from app.models.mismatch import Mismatch
from app.models.transaction import Transaction
from app.models.reconciliation_run import ReconciliationRun
from datetime import datetime, timezone
from typing import List, Optional
from uuid import UUID

def resolve_mismatch(db: Session, mismatch_id: UUID, user_id: UUID, resolution_notes: Optional[str]) -> Mismatch:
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
    mismatch.resolved_at = datetime.now(timezone.utc)
    mismatch.resolution_notes = resolution_notes
    db.commit()
    db.refresh(mismatch)
    return mismatch


def get_mismatches_by_user(db: Session, user_id: UUID) -> List[Mismatch]:
    """Return all Mismatch records belonging to the given user (via ReconciliationRun)."""
    return (
        db.query(Mismatch)
        .join(ReconciliationRun, Mismatch.reconciliation_run_id == ReconciliationRun.id)
        .filter(ReconciliationRun.user_id == user_id)
        .all()
    )
