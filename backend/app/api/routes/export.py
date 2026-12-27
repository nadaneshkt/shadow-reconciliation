from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse, JSONResponse
from sqlalchemy.orm import Session
from typing import List, Optional
from uuid import UUID
from app.auth.auth import get_current_user, get_db
from app.models.user import User
from app.crud.transaction import get_transactions_by_ids, get_transactions_by_source, get_transactions_filtered
from app.crud.mismatch_review import get_reviews_by_user
from app.crud.mismatch import get_mismatches_by_user
from app.crud.settings import get_matching_setting_by_user
from app.schemas.transaction import TransactionRead
from app.schemas.mismatch_review import MismatchReviewRead
from app.utils.export import generate_reconciliation_csv
from app.utils.reconcile_engine import reconcile_transactions
import io

router = APIRouter(prefix="/export", tags=["export"])

@router.get("/reconciliation")
def export_reconciliation(
    format: str = Query("csv", regex="^(csv|json)$"),
    transaction_ids_a: Optional[str] = Query(None),
    transaction_ids_b: Optional[str] = Query(None),
    source_a: Optional[str] = Query(None),
    source_b: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    def parse_transaction_ids(raw: Optional[str]) -> Optional[List[UUID]]:
        if raw is None:
            return None
        try:
            return [UUID(part.strip()) for part in raw.split(",") if part.strip()]
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid transaction IDs.")

    # Parse transaction_ids if provided
    ids_a = parse_transaction_ids(transaction_ids_a)
    ids_b = parse_transaction_ids(transaction_ids_b)

    # Fetch datasets (same as /reconcile)
    if ids_a is not None:
        txns_a = get_transactions_by_ids(db, ids_a, user_id=current_user.id)
    elif source_a is not None:
        txns_a = get_transactions_by_source(db, source_a, user_id=current_user.id)
    else:
        raise HTTPException(status_code=400, detail="Must provide transaction_ids_a or source_a")

    if ids_b is not None:
        txns_b = get_transactions_by_ids(db, ids_b, user_id=current_user.id)
    elif source_b is not None:
        txns_b = get_transactions_by_source(db, source_b, user_id=current_user.id)
    else:
        raise HTTPException(status_code=400, detail="Must provide transaction_ids_b or source_b")

    # Combine transactions and run full reconciliation engine
    all_txns = list(txns_a) + list(txns_b)
    settings = get_matching_setting_by_user(db, user_id=current_user.id)
    if not settings:
        from types import SimpleNamespace
        settings = SimpleNamespace(
            amount_tolerance=0.0,
            date_tolerance_days=0,
            ignore_case_in_reference=False
        )

    result = reconcile_transactions(
        [TransactionRead.model_validate(t) for t in all_txns],
        settings,
        source_a=source_a,
        source_b=source_b,
    )

    # Convert to export format (JSON-safe primitives)
    matched = [
        {"a": pair.a.model_dump(mode="json"), "b": pair.b.model_dump(mode="json")}
        for pair in result.exact_matches
    ]
    # Add fuzzy matches to matched
    matched.extend(
        {"a": group.pair.a.model_dump(mode="json"), "b": group.pair.b.model_dump(mode="json")}
        for group in result.fuzzy_matches
    )

    unmatched_a = [t.model_dump(mode="json") for t in result.unmatched_a]
    unmatched_b = [t.model_dump(mode="json") for t in result.unmatched_b]
    duplicates_a = [t.model_dump(mode="json") for t in result.duplicates_a]
    duplicates_b = [t.model_dump(mode="json") for t in result.duplicates_b]
    batch_matches = [bm.model_dump(mode="json") for bm in result.batch_matches]

    # Fetch reviews
    reviews = [
        MismatchReviewRead.model_validate(r).model_dump(mode="json")
        for r in get_reviews_by_user(db, user_id=current_user.id)
    ]

    # Fetch saved mismatches (for resolved status / resolution_notes in CSV export)
    saved_mismatches = [
        {
            "transaction_id": str(m.transaction_id),
            "resolved": m.resolved,
            "resolution_notes": m.resolution_notes,
        }
        for m in get_mismatches_by_user(db, user_id=current_user.id)
    ]

    if not (matched or unmatched_a or unmatched_b or duplicates_a or duplicates_b or batch_matches or reviews):
        raise HTTPException(status_code=404, detail="No reconciliation results to export.")

    if format == "json":
        return JSONResponse({
            "matched": matched,
            "unmatched_a": unmatched_a,
            "unmatched_b": unmatched_b,
            "duplicates_a": duplicates_a,
            "duplicates_b": duplicates_b,
            "batch_matches": batch_matches,
            "reviews": reviews
        })
    else:
        csv_str = generate_reconciliation_csv(
            matched,
            unmatched_a,
            unmatched_b,
            duplicates_a,
            duplicates_b,
            reviews,
            batch_matches=batch_matches,
            mismatches=saved_mismatches,
        )
        return StreamingResponse(io.StringIO(csv_str), media_type="text/csv", headers={"Content-Disposition": "attachment; filename=reconciliation_report.csv"}) 