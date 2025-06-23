from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse, JSONResponse
from sqlalchemy.orm import Session
from typing import Optional
from app.auth.auth import get_current_user, get_db
from app.models.user import User
from app.crud.transaction import get_transactions_by_ids, get_transactions_by_source
from app.crud.mismatch_review import get_reviews_by_user
from app.schemas.transaction import TransactionRead
from app.schemas.mismatch_review import MismatchReviewRead
from app.utils.export import generate_reconciliation_csv
from collections import defaultdict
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
    # Parse transaction_ids if provided
    ids_a = [int(x) for x in transaction_ids_a.split(",")] if transaction_ids_a else None
    ids_b = [int(x) for x in transaction_ids_b.split(",")] if transaction_ids_b else None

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

    def txn_key(txn):
        return (txn.amount, txn.date, (txn.reference or ""))

    def find_duplicates(txns):
        seen = defaultdict(list)
        for t in txns:
            seen[txn_key(t)].append(t)
        return [TransactionRead.model_validate(t).dict() for group in seen.values() if len(group) > 1 for t in group]

    duplicates_a = find_duplicates(txns_a)
    duplicates_b = find_duplicates(txns_b)

    b_lookup = {txn_key(t): t for t in txns_b}
    matched = []
    unmatched_a = []
    matched_keys = set()
    for t in txns_a:
        key = txn_key(t)
        if key in b_lookup:
            matched.append({"a": TransactionRead.model_validate(t).dict(), "b": TransactionRead.model_validate(b_lookup[key]).dict()})
            matched_keys.add(key)
        else:
            unmatched_a.append(TransactionRead.model_validate(t).dict())
    unmatched_b = [TransactionRead.model_validate(t).dict() for t in txns_b if txn_key(t) not in matched_keys]

    # Fetch reviews
    reviews = [MismatchReviewRead.model_validate(r).dict() for r in get_reviews_by_user(db, user_id=current_user.id)]

    if not (matched or unmatched_a or unmatched_b or duplicates_a or duplicates_b or reviews):
        raise HTTPException(status_code=404, detail="No reconciliation results to export.")

    if format == "json":
        return JSONResponse({
            "matched": matched,
            "unmatched_a": unmatched_a,
            "unmatched_b": unmatched_b,
            "duplicates_a": duplicates_a,
            "duplicates_b": duplicates_b,
            "reviews": reviews
        })
    else:
        csv_str = generate_reconciliation_csv(matched, unmatched_a, unmatched_b, duplicates_a, duplicates_b, reviews)
        return StreamingResponse(io.StringIO(csv_str), media_type="text/csv", headers={"Content-Disposition": "attachment; filename=reconciliation_report.csv"}) 