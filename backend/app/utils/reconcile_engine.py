from typing import List, Any, Optional
from app.schemas.transaction import TransactionRead
from app.schemas.reconciliation import ReconciliationResult, TransactionPair, FuzzyMatchGroup
from collections import defaultdict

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
    date_tol = getattr(settings, 'date_tolerance_days', 0)
    ignore_case = getattr(settings, 'ignore_case_in_reference', False)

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

    # === Step 7: Return result ===
    return ReconciliationResult(
        exact_matches=exact_matches,
        fuzzy_matches=fuzzy_matches,
        unmatched_a=unmatched_a_final,
        unmatched_b=unmatched_b_final,
        duplicates_a=duplicates_a,
        duplicates_b=duplicates_b
    )
