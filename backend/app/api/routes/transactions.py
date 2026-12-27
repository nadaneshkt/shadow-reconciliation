from fastapi import APIRouter, Depends, HTTPException, status, Query, File, UploadFile, Body, Form
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import date
from uuid import UUID
import csv
from io import StringIO, TextIOWrapper
from collections import defaultdict

from app.schemas.transaction import TransactionCreate, Transaction, TransactionRead
from app.schemas.reconciliation import TransactionPair, FuzzyMatchGroup, ReconciliationResult
from app.models.user import User
from app.models.matching_setting import MatchingSetting

from app.crud.transaction import create_transactions_bulk, get_transactions_filtered, get_transactions_by_ids, get_transactions_by_source, delete_all_transactions_for_user
from app.auth.auth import get_current_user, get_db, require_roles
from app.crud.settings import get_matching_setting_by_user
from app.crud.audit import log_action

router = APIRouter(prefix="/transactions", tags=["transactions"])

@router.post("/upload", response_model=List[Transaction], status_code=status.HTTP_201_CREATED)
def upload_transactions(
    transactions: List[TransactionCreate],
    current_user: User = Depends(require_roles("analyst", "manager")),
    db: Session = Depends(get_db)
):
    if not transactions:
        raise HTTPException(status_code=400, detail="No transactions provided")

    # Simple validation for 'type' field:
    valid_types = {"debit", "credit"}
    for t in transactions:
        if t.type.lower() not in valid_types:
            raise HTTPException(status_code=400, detail=f"Invalid transaction type: {t.type}")

    created = create_transactions_bulk(db, transactions, user_id=current_user.id)
    return created

@router.get("/", response_model=List[TransactionRead])
def get_transactions(
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    type: Optional[str] = Query(None),
    min_amount: Optional[float] = Query(None),
    max_amount: Optional[float] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return get_transactions_filtered(
        db=db,
        user_id=current_user.id,
        start_date=start_date,
        end_date=end_date,
        type=type,
        min_amount=min_amount,
        max_amount=max_amount
    )

def extract_csv_headers(file: UploadFile) -> list:
    try:
        # Try to decode as UTF-8, fallback to latin-1
        content = file.file.read().decode("utf-8")
    except UnicodeDecodeError:
        file.file.seek(0)
        content = file.file.read().decode("latin-1")
    file.file.seek(0)
    reader = csv.reader(StringIO(content))
    headers = next(reader, None)
    if not headers:
        raise ValueError("CSV file is missing a header row.")
    return headers

@router.post("/map-columns")
def map_columns(
    csv_file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    if not csv_file:
        raise HTTPException(status_code=400, detail="No file uploaded.")
    if not csv_file.filename.lower().endswith('.csv'):
        raise HTTPException(status_code=400, detail="Only CSV files are supported.")
    try:
        headers = extract_csv_headers(csv_file)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid CSV file: {str(e)}")
    mapping_template = {
        "date": None,
        "amount": None,
        "currency": None,
        "description": None,
        "type": None,
        "reference": None
    }
    return {"headers": headers, "mapping_template": mapping_template}

@router.post("/reconcile", response_model=ReconciliationResult)
def reconcile_transactions(
    transaction_ids_a: Optional[List[UUID]] = Body(None),
    transaction_ids_b: Optional[List[UUID]] = Body(None),
    source_a: Optional[str] = Body(None),
    source_b: Optional[str] = Body(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Fetch datasets
    if transaction_ids_a is not None:
        txns_a = get_transactions_by_ids(db, transaction_ids_a, user_id=current_user.id)
    elif source_a is not None:
        txns_a = get_transactions_by_source(db, source_a, user_id=current_user.id)
    else:
        raise HTTPException(status_code=400, detail="Must provide transaction_ids_a or source_a")

    if transaction_ids_b is not None:
        txns_b = get_transactions_by_ids(db, transaction_ids_b, user_id=current_user.id)
    elif source_b is not None:
        txns_b = get_transactions_by_source(db, source_b, user_id=current_user.id)
    else:
        raise HTTPException(status_code=400, detail="Must provide transaction_ids_b or source_b")

    # Fetch user matching settings (safe defaults if missing)
    settings = get_matching_setting_by_user(db, user_id=current_user.id)
    amount_tol = settings.amount_tolerance if settings and settings.amount_tolerance is not None else 0.0
    date_tol = settings.date_tolerance_days if settings and settings.date_tolerance_days is not None else 0
    ignore_case = settings.ignore_case_in_reference if settings else False

    # Helper: key for exact matching
    def txn_key(txn):
        ref = txn.reference or ""
        if ignore_case:
            ref = ref.lower()
        return (txn.amount, txn.date, ref)

    # Detect duplicates in each set
    def find_duplicates(txns):
        seen = defaultdict(list)
        for t in txns:
            seen[txn_key(t)].append(t)
        return [TransactionRead.model_validate(t) for group in seen.values() if len(group) > 1 for t in group]

    duplicates_a = find_duplicates(txns_a)
    duplicates_b = find_duplicates(txns_b)

    # Build lookup for B (exact)
    b_lookup = {txn_key(t): t for t in txns_b}
    exact_matches = []
    unmatched_a = []
    matched_keys = set()
    matched_b_ids = set()
    for t in txns_a:
        # Skip empty references – they must not exact-match
        if not (t.reference or "").strip():
            unmatched_a.append(t)
            continue
        key = txn_key(t)
        if key in b_lookup:
            exact_matches.append(TransactionPair(a=TransactionRead.model_validate(t), b=TransactionRead.model_validate(b_lookup[key])))
            matched_keys.add(key)
            matched_b_ids.add(b_lookup[key].id)
        else:
            unmatched_a.append(t)
    unmatched_b = [t for t in txns_b if txn_key(t) not in matched_keys]

    # Fuzzy matching (only for remaining unmatched)
    fuzzy_matches = []
    used_b_ids = set(matched_b_ids)
    for a in unmatched_a[:]:
        for b in unmatched_b:
            if b.id in used_b_ids:
                continue
            # Amount tolerance
            if abs(a.amount - b.amount) > amount_tol:
                continue
            # Date tolerance
            if abs((a.date - b.date).days) > date_tol:
                continue
            # Reference (partial/case-insensitive). Empty references must not match.
            ref_a = (a.reference or "")
            ref_b = (b.reference or "")
            if ignore_case:
                ref_a = ref_a.lower()
                ref_b = ref_b.lower()
            if not ref_a or not ref_b:
                continue
            if ref_a == ref_b:
                reason = f"amount±{amount_tol}, date±{date_tol}d, ref=exact"
            elif ref_a in ref_b or ref_b in ref_a:
                reason = f"amount±{amount_tol}, date±{date_tol}d, ref~"
            else:
                continue
            fuzzy_matches.append(FuzzyMatchGroup(pair=TransactionPair(a=TransactionRead.model_validate(a), b=TransactionRead.model_validate(b)), reason=reason))
            used_b_ids.add(b.id)
            unmatched_a.remove(a)
            break
    unmatched_a_final = [TransactionRead.model_validate(t) for t in unmatched_a]
    unmatched_b_final = [TransactionRead.model_validate(t) for t in unmatched_b if t.id not in used_b_ids]

    return ReconciliationResult(
        exact_matches=exact_matches,
        fuzzy_matches=fuzzy_matches,
        unmatched_a=unmatched_a_final,
        unmatched_b=unmatched_b_final,
        duplicates_a=duplicates_a,
        duplicates_b=duplicates_b
    )

@router.post("/upload-csv", response_model=List[TransactionRead], status_code=status.HTTP_201_CREATED)
def upload_transactions_csv(
    file: UploadFile = File(...),
    source: str = Form(...),
    current_user: User = Depends(require_roles("analyst", "manager")),
    db: Session = Depends(get_db)
):
    # Read file content with encoding fallback
    try:
        content = file.file.read().decode("utf-8")
    except UnicodeDecodeError:
        file.file.seek(0)
        try:
            content = file.file.read().decode("latin-1")
        except Exception:
            raise HTTPException(status_code=400, detail="File encoding not supported (must be UTF-8 or latin-1)")
    file.file.seek(0)
    import csv
    from io import StringIO
    reader = csv.DictReader(StringIO(content))
    required_fields = {"date", "amount", "currency", "type"}
    transactions = []
    row_num = 1
    for row in reader:
        row_num += 1
        # Validate required fields
        if not all(f in row and row[f] for f in required_fields):
            raise HTTPException(status_code=400, detail=f"Missing required field(s) in row {row_num}: {row}")
        try:
            txn = TransactionCreate(
                date=row["date"],
                amount=float(row["amount"]),
                currency=row["currency"],
                type=row["type"],
                description=row.get("description"),
                reference=row.get("reference"),
                source=source
            )
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Invalid data in row {row_num}: {e}")
        transactions.append(txn)
    if not transactions:
        raise HTTPException(status_code=400, detail="No valid transactions found in file.")
    created = create_transactions_bulk(db, transactions, user_id=current_user.id)
    log_action(
        db,
        current_user.id,
        "transaction.upload",
        "transaction",
        details={"source": source, "row_count": len(created)},
    )
    return [TransactionRead.model_validate(t) for t in created]

@router.delete("/", status_code=status.HTTP_204_NO_CONTENT)
def delete_all_transactions(
    current_user: User = Depends(require_roles("analyst", "manager")),
    db: Session = Depends(get_db)
):
    delete_all_transactions_for_user(db, current_user.id)
    return None
