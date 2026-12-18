from fastapi import HTTPException
from datetime import datetime, UTC
from typing import Dict, Any
from sqlalchemy.orm import Session
from fastapi.encoders import jsonable_encoder
from datetime import timezone
from app.models.reconciliation_run import ReconciliationRun
from app.schemas.reconciliation import ReconciliationRunCreate
from app.utils.datetime import clean_dates
from app.schemas.reconciliation import MismatchOut
from sqlalchemy.ext.asyncio import AsyncSession
from app.models import Mismatch
from app.models.transaction import Transaction
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload
from uuid import UUID
from typing import List



def get_mismatches_for_run(db: Session, run_id: int, user_id: int) -> Dict[str, Any]:
    run = db.query(ReconciliationRun).filter(ReconciliationRun.id == run_id).first()
    
    if not run:
        raise HTTPException(status_code=404, detail="Reconciliation run not found")
    
    if run.user_id != user_id:
        raise HTTPException(status_code=403, detail="Not authorized to view this run")
    
    return {
        "run_id": run.id,
        "unmatched_source_transactions": run.unmatched_a or [],
        "unmatched_target_transactions": run.unmatched_b or [],
        "duplicate_source_transactions": run.duplicates_a or [],
        "duplicate_target_transactions": run.duplicates_b or [],
        "settings_used": run.settings_used,
        "run_timestamp": run.run_timestamp,
    } 


UTC = timezone.utc 

def save_reconciliation_run(db: Session, run_data: ReconciliationRunCreate, user_id: UUID) -> ReconciliationRun:
    # Use jsonable_encoder to serialize all fields properly (UUIDs, datetimes, nested models)
    encoded_data = jsonable_encoder(run_data)

    # Validate every transaction that will become a Mismatch before writing anything.
    transaction_ids = []
    seen_ids = set()
    for tx in encoded_data.get("unmatched_a", []) + encoded_data.get("unmatched_b", []):
        try:
            tx_id = tx["id"] if isinstance(tx, dict) else tx
            tx_uuid = UUID(str(tx_id))
        except (KeyError, TypeError, ValueError, AttributeError):
            raise HTTPException(
                status_code=400,
                detail="Reconciliation data contains an invalid transaction ID.",
            )
        if tx_uuid not in seen_ids:
            seen_ids.add(tx_uuid)
            transaction_ids.append(tx_uuid)

    if transaction_ids:
        owned_ids = {
            row[0]
            for row in db.query(Transaction.id)
            .filter(Transaction.user_id == user_id, Transaction.id.in_(transaction_ids))
            .all()
        }
        if set(transaction_ids) - owned_ids:
            raise HTTPException(
                status_code=403,
                detail="One or more unmatched transactions do not belong to the current user.",
            )

    run = ReconciliationRun(
        user_id=user_id,
        exact_matches=encoded_data.get("exact_matches", []),
        fuzzy_matches=encoded_data.get("fuzzy_matches", []),
        unmatched_a=encoded_data.get("unmatched_a", []),
        unmatched_b=encoded_data.get("unmatched_b", []),
        duplicates_a=encoded_data.get("duplicates_a", []),
        duplicates_b=encoded_data.get("duplicates_b", []),
        settings_used=encoded_data.get("settings_used", {}),
        run_timestamp=datetime.now(UTC)
    )

    db.add(run)
    db.flush()  # Assign run.id before creating dependent mismatch rows.

    for tx_uuid in transaction_ids:
        db.add(Mismatch(
            transaction_id=tx_uuid,
            reconciliation_run_id=run.id,
        ))

    db.commit()
    db.refresh(run)

    return run

def get_user_reconciliation_history(db: Session, user_id: UUID):
    return (
        db.query(ReconciliationRun)
        .filter(ReconciliationRun.user_id == user_id)
        .order_by(ReconciliationRun.run_timestamp.desc())
        .all()
    )


async def get_mismatches_by_run_id(
    db: AsyncSession,
    run_id: UUID,
    user_id: UUID
) -> List[MismatchOut]:
    result = db.execute(
        select(Mismatch)
        .options(selectinload(Mismatch.transaction))  # Eager-load transaction
        .where(Mismatch.reconciliation_run_id == run_id)
    )
    mismatches = result.scalars().all()

    # Filter to only return mismatches where user owns the transaction
    #filtered = [
    #    mismatch for mismatch in mismatches
    #    if mismatch.transaction and mismatch.transaction.user_id == user_id
    #]

    #return filtered
    return [
        m for m in mismatches
        if m.transaction and m.transaction.user_id == user_id
    ]