from typing import List, Any
from app.schemas.transaction import TransactionRead
from app.schemas.reconciliation import ReconciliationResult, TransactionPair, FuzzyMatchGroup
from datetime import timedelta
from collections import defaultdict
import itertools
import hashlib

def reconcile_transactions(transactions: List[TransactionRead], settings: Any) -> ReconciliationResult:
    """
    Core reconciliation logic: Matches transactions based on strict and fuzzy rules.
    """

    # === Step 1: Split Transactions into Two Groups ===
    # Fallback demo logic: use consistent hash of UUID to split
    def hash_group(t: TransactionRead) -> int:
        return int(hashlib.sha1(str(t.id).encode()).hexdigest(), 16) % 2

    txns_a = [t for t in transactions if hash_group(t) == 0]
    txns_b = [t for t in transactions if hash_group(t) == 1]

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

            if ref_a and ref_b and (ref_a in ref_b or ref_b in ref_a):
                reason = f"amount±{amount_tol}, date±{date_tol}d, ref~"
            elif ref_a == ref_b:
                reason = f"amount±{amount_tol}, date±{date_tol}d, ref=exact"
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
