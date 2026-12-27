from fastapi import APIRouter, Body, Depends, HTTPException
from types import SimpleNamespace
from sqlalchemy.orm import Session
from app.auth.auth import get_current_user, get_db, require_roles
from app.models.user import User
from app.crud.audit import log_action
from app.schemas.reconciliation import (
    ReconciliationResult,
    ReconciliationRunCreate,
    ReconciliationRunOut,
    ReconciliationRunSaveResponse,
    ReconciliationMismatchOut,
    SavedMismatchRead,
)
from app.models.mismatch import Mismatch
from app.crud.transaction import get_transactions_filtered
from app.crud.settings import get_matching_setting_by_user
from app.utils.reconcile_engine import reconcile_transactions
from app.crud import reconciliation as reconciliation_crud
from typing import List, Optional

router = APIRouter(prefix="/reconcile", tags=["reconciliation"])

@router.post("/preview", response_model=ReconciliationResult)
def run_reconciliation(
    source_a: Optional[str] = Body(None),
    source_b: Optional[str] = Body(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Pull all transactions for the user
    transactions = get_transactions_filtered(db, user_id=current_user.id)
    # Fetch matching settings or use defaults
    settings = get_matching_setting_by_user(db, user_id=current_user.id)
    if not settings:
        settings = SimpleNamespace(
            amount_tolerance=0.0,
            date_tolerance_days=0,
            ignore_case_in_reference=False,
        )
    # Run reconciliation logic scoped to the selected sources
    result = reconcile_transactions(
        transactions,
        settings,
        source_a=source_a,
        source_b=source_b,
    )
    return result

@router.post("/save", response_model=ReconciliationRunOut)
def save_reconciliation_run(
    run_data: ReconciliationRunCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("analyst", "manager"))
):
    return reconciliation_crud.save_reconciliation_run(
        db=db, run_data=run_data, user_id=current_user.id
    )

@router.get("/history", response_model=List[ReconciliationRunOut])
def get_reconciliation_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return reconciliation_crud.get_user_reconciliation_history(
        db=db, user_id=current_user.id
    )

@router.post("/", response_model=ReconciliationRunSaveResponse)
def run_and_save_reconciliation(
    source_a: Optional[str] = Body(None),
    source_b: Optional[str] = Body(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("analyst", "manager"))
):
    # Step 1: Fetch transactions and settings
    transactions = get_transactions_filtered(db, user_id=current_user.id)
    settings = get_matching_setting_by_user(db, user_id=current_user.id)

    if not settings:
        # Default matching settings
        settings = SimpleNamespace(
            amount_tolerance=0.0,
            date_tolerance_days=0,
            ignore_case_in_reference=False,
        )

    # Step 2: Run reconciliation engine scoped to the selected sources
    result = reconcile_transactions(
        transactions,
        settings,
        source_a=source_a,
        source_b=source_b,
    )

    # Dump every result collection to JSON-safe primitives before saving.
    def to_json_list(items):
        return [item.model_dump(mode="json") for item in items]

    batch_matches = to_json_list(result.batch_matches)
    settings_used = {
        key: value
        for key, value in (result.settings_used or {}).items()
        if not str(key).startswith("_")
    }
    settings_used["batch_matches"] = batch_matches

    # Step 3: Save reconciliation run
    run_data = ReconciliationRunCreate(
        exact_matches=to_json_list(result.exact_matches),
        fuzzy_matches=to_json_list(result.fuzzy_matches),
        batch_matches=batch_matches,
        unmatched_a=to_json_list(result.unmatched_a),
        unmatched_b=to_json_list(result.unmatched_b),
        duplicates_a=to_json_list(result.duplicates_a),
        duplicates_b=to_json_list(result.duplicates_b),
        settings_used=settings_used,
    )

    saved_run = reconciliation_crud.save_reconciliation_run(
        db=db, run_data=run_data, user_id=current_user.id
    )

    saved_mismatches = (
        db.query(Mismatch)
        .filter(Mismatch.reconciliation_run_id == saved_run.id)
        .all()
    )

    response = ReconciliationRunSaveResponse(
        **ReconciliationRunOut.model_validate(saved_run).model_dump(),
        mismatches=[SavedMismatchRead.model_validate(m) for m in saved_mismatches],
    )

    log_action(
        db,
        current_user.id,
        "reconciliation.run",
        "reconciliation_run",
        entity_id=str(saved_run.id),
        details={
            "source_a": source_a,
            "source_b": source_b,
            "mismatch_count": len(saved_mismatches),
        },
    )

    return response

