from typing import List, Any, Dict, Optional
from app.schemas.transaction import TransactionRead
from app.schemas.reconciliation import ReconciliationResult, TransactionPair, FuzzyMatchGroup, BatchMatch
from collections import defaultdict


_SETTING_KEYS = ("amount_tolerance", "date_tolerance_days", "ignore_case_in_reference")


def _serializable_settings(settings: Any) -> Dict[str, Any]:
    """Return only JSON-safe matching settings.

    SQLAlchemy model instances keep ``_sa_instance_state`` (an InstanceState)
    inside ``__dict__``. Copying that dictionary directly poisons the Pydantic
    response with an unserializable object, so only public scalar settings are
    kept.
    """
    if isinstance(settings, dict):
        raw = settings
    else:
        raw = {}
        try:
            raw.update(vars(settings))
        except TypeError:
            pass
        for key in _SETTING_KEYS:
            if key not in raw and hasattr(settings, key):
                raw[key] = getattr(settings, key)

    serialized: Dict[str, Any] = {}
    for key, value in raw.items():
        key_str = str(key)
        if key_str.startswith("_"):
            continue
        if value is None or isinstance(value, (str, int, float, bool)):
            serialized[key_str] = value
    return serialized


def reconcile_transactions(
    transactions: List[TransactionRead],
    settings: Any,
    source_a: Optional[str] = None,
    source_b: Optional[str] = None,
) -> ReconciliationResult:
    """
    Core reconciliation logic: Matches transactions based on strict and fuzzy rules.
    Transactions are split into source A and source B using their actual `source` value.
    """

    # Normalize to pure Pydantic models up front so ORM state never leaks into
    # reconciliation results or the JSON payload sent to persistence.
    transactions = [
        t if isinstance(t, TransactionRead) else TransactionRead.model_validate(t)
        for t in transactions
    ]

    # === Step 1: Split Transactions into Two Groups by source ===
    available_sources: List[str] = []
    for t in transactions:
        src = getattr(t, "source", None)
        if src and src not in available_sources:
            available_sources.append(src)

    if source_a is None and source_b is None:
        source_a = available_sources[0] if available_sources else None
        source_b = next((src for src in available_sources if src != source_a), None)
    elif source_a is None:
        source_a = next((src for src in available_sources if src != source_b), None)
    elif source_b is None:
        source_b = next((src for src in available_sources if src != source_a), None)

    txns_a = [
        t for t in transactions
        if source_a is not None and getattr(t, "source", None) == source_a
    ]
    txns_b = [
        t for t in transactions
        if source_b is not None and getattr(t, "source", None) == source_b
    ]

    # === Step 2: Pull reconciliation settings ===
    amount_tol = getattr(settings, 'amount_tolerance', 0.0)
    if amount_tol is None:
        amount_tol = 0.0
    date_tol = getattr(settings, 'date_tolerance_days', 0)
    if date_tol is None:
        date_tol = 0
    ignore_case = bool(getattr(settings, 'ignore_case_in_reference', False))

    # === Step 3: Deduplication ===
    def txn_key(txn: TransactionRead):
        ref = txn.reference or ""
        if ignore_case:
            ref = ref.lower()
        return (txn.amount, txn.date, ref)

    def find_duplicates(txns: List[TransactionRead]) -> List[TransactionRead]:
        seen = defaultdict(list)
        for t in txns:
            seen[txn_key(t)].append(t)
        return [TransactionRead.model_validate(t) for group in seen.values() if len(group) > 1 for t in group]

    duplicates_a = find_duplicates(txns_a)
    duplicates_b = find_duplicates(txns_b)

    # === Step 4: Exact Matching ===
    b_lookup = {txn_key(t): t for t in txns_b}
    exact_matches: List[TransactionPair] = []
    unmatched_a: List[TransactionRead] = []
    matched_keys = set()
    matched_b_ids = set()

    for t in txns_a:
        # An empty reference cannot identify an exact match. Leave both sides
        # unmatched so the fuzzy stage (which also guards empty references) is
        # the only place references can participate in matching.
        if not (t.reference or "").strip():
            unmatched_a.append(t)
            continue
        key = txn_key(t)
        if key in b_lookup:
            exact_matches.append(TransactionPair(
                a=TransactionRead.model_validate(t),
                b=TransactionRead.model_validate(b_lookup[key])
            ))
            matched_keys.add(key)
            matched_b_ids.add(b_lookup[key].id)
        else:
            unmatched_a.append(t)

    unmatched_b = [t for t in txns_b if txn_key(t) not in matched_keys]

    # === Step 5: Fuzzy Matching ===
    fuzzy_matches: List[FuzzyMatchGroup] = []
    used_b_ids = set(matched_b_ids)

    for a in unmatched_a[:]:
        for b in unmatched_b:
            if b.id in used_b_ids:
                continue

            # Check amount tolerance
            if abs(a.amount - b.amount) > amount_tol:
                continue

            # Check date tolerance
            if abs((a.date - b.date).days) > date_tol:
                continue

            # Check reference similarity
            ref_a = (a.reference or "")
            ref_b = (b.reference or "")
            if ignore_case:
                ref_a = ref_a.lower()
                ref_b = ref_b.lower()

            # Empty references must not match each other.
            if not ref_a.strip() or not ref_b.strip():
                continue

            if ref_a == ref_b:
                reason = f"amount±{amount_tol}, date±{date_tol}d, ref=exact"
            elif ref_a in ref_b or ref_b in ref_a:
                reason = f"amount±{amount_tol}, date±{date_tol}d, ref~"
            else:
                continue

            fuzzy_matches.append(FuzzyMatchGroup(
                pair=TransactionPair(
                    a=TransactionRead.model_validate(a),
                    b=TransactionRead.model_validate(b)
                ),
                reason=reason
            ))
            used_b_ids.add(b.id)
            unmatched_a.remove(a)
            break

    # === Step 6: Final unmatched lists ===
    unmatched_a_final = [TransactionRead.model_validate(t) for t in unmatched_a]
    unmatched_b_final = [TransactionRead.model_validate(t) for t in unmatched_b if t.id not in used_b_ids]

    # === Step 7: Batch (1:Many) Matching ===
    batch_matches: List[BatchMatch] = []

    # Pass A: Reference / Settlement ID Grouping
    # Group unmatched_a by non-empty reference
    ref_groups: Dict[str, List[TransactionRead]] = defaultdict(list)
    for a in unmatched_a_final:
        ref = a.reference or ""
        if ignore_case:
            ref = ref.lower()
        if ref.strip():
            ref_groups[ref].append(a)

    used_a_ids: set = set()
    used_b_ids_batch: set = set()

    for ref, group in ref_groups.items():
        if len(group) < 2:
            continue
        gross_amount = sum(t.amount for t in group)
        # Find matching unmatched_b with same reference
        for b in unmatched_b_final:
            if b.id in used_b_ids_batch:
                continue
            b_ref = b.reference or ""
            if ignore_case:
                b_ref = b_ref.lower()
            if b_ref != ref:
                continue
            # Check date tolerance
            # Use the first component's date as representative, or check if any component is within date_tol
            date_ok = any(abs((t.date - b.date).days) <= date_tol for t in group)
            if not date_ok:
                continue
            # Check amount: sum of components vs batch amount with 5% fee cap
            max_fee_tolerance = max(amount_tol, round(gross_amount * 0.05, 2))
            if abs(gross_amount - b.amount) <= max_fee_tolerance:
                estimated_deductions = gross_amount - b.amount
                deduction_pct = (abs(estimated_deductions) / gross_amount * 100) if gross_amount != 0 else 0.0
                variance = round(gross_amount - b.amount, 2)
                _breakdown_a = (
                    {"total_deductions": round(estimated_deductions, 2), "residual_variance": variance}
                    if estimated_deductions > 0 else None
                )
                batch_matches.append(BatchMatch(
                    batch_transaction=TransactionRead.model_validate(b),
                    component_transactions=[TransactionRead.model_validate(t) for t in group],
                    gross_amount=round(gross_amount, 2),
                    estimated_deductions=round(estimated_deductions, 2),
                    deduction_pct=round(deduction_pct, 2),
                    variance=variance,
                    match_reason="1:many batch within reference group",
                    deduction_breakdown=_breakdown_a,
                ))
                used_a_ids.update(t.id for t in group)
                used_b_ids_batch.add(b.id)
                break  # Only match first qualifying b per reference group

    # Remove used from unmatched lists
    unmatched_a_final = [t for t in unmatched_a_final if t.id not in used_a_ids]
    unmatched_b_final = [t for t in unmatched_b_final if t.id not in used_b_ids_batch]

    # Pass B: Exact Sum within Date Window
    # Group remaining unmatched_a by exact date
    date_groups: Dict[Any, List[TransactionRead]] = defaultdict(list)
    for a in unmatched_a_final:
        date_groups[a.date].append(a)

    for b in unmatched_b_final:
        if b.id in used_b_ids_batch:
            continue
        # Check all date groups within date_tol
        for grp_date, group in date_groups.items():
            if len(group) < 2:
                continue
            if any(t.id in used_a_ids for t in group):
                continue
            if abs((grp_date - b.date).days) > date_tol:
                continue
            gross_amount = sum(t.amount for t in group)
            if abs(gross_amount - b.amount) <= amount_tol:
                estimated_deductions = gross_amount - b.amount
                deduction_pct = (abs(estimated_deductions) / gross_amount * 100) if gross_amount != 0 else 0.0
                variance = round(gross_amount - b.amount, 2)
                _breakdown_b = (
                    {"total_deductions": round(estimated_deductions, 2), "residual_variance": variance}
                    if estimated_deductions > 0 else None
                )
                batch_matches.append(BatchMatch(
                    batch_transaction=TransactionRead.model_validate(b),
                    component_transactions=[TransactionRead.model_validate(t) for t in group],
                    gross_amount=round(gross_amount, 2),
                    estimated_deductions=round(estimated_deductions, 2),
                    deduction_pct=round(deduction_pct, 2),
                    variance=variance,
                    match_reason="1:many date-window batch + fee tolerance",
                    deduction_breakdown=_breakdown_b,
                ))
                used_a_ids.update(t.id for t in group)
                used_b_ids_batch.add(b.id)
                break

    # Final unmatched after batch matching
    unmatched_a_final = [t for t in unmatched_a_final if t.id not in used_a_ids]
    unmatched_b_final = [t for t in unmatched_b_final if t.id not in used_b_ids_batch]

    # === Step 8: Return result ===
    return ReconciliationResult(
        exact_matches=exact_matches,
        fuzzy_matches=fuzzy_matches,
        batch_matches=batch_matches,
        unmatched_a=unmatched_a_final,
        unmatched_b=unmatched_b_final,
        duplicates_a=duplicates_a,
        duplicates_b=duplicates_b,
        settings_used=_serializable_settings(settings)
    )
