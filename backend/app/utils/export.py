import csv
import json
from io import StringIO
from typing import List, Dict, Any, Optional


def generate_reconciliation_csv(
    matched: List[Dict[str, Any]],
    unmatched_a: List[Dict[str, Any]],
    unmatched_b: List[Dict[str, Any]],
    duplicates_a: List[Dict[str, Any]],
    duplicates_b: List[Dict[str, Any]],
    reviews: List[Dict[str, Any]],
    batch_matches: Optional[List[Dict[str, Any]]] = None,
    mismatches: Optional[List[Dict[str, Any]]] = None,
) -> str:
    """Generate a CSV reconciliation report.

    Parameters
    ----------
    matched:        Exact + fuzzy matched pairs  {"a": {...}, "b": {...}}
    unmatched_a:    Unmatched transactions from Source A
    unmatched_b:    Unmatched transactions from Source B
    duplicates_a:   Duplicate transactions detected in Source A
    duplicates_b:   Duplicate transactions detected in Source B
    reviews:        Mismatch review comments
    batch_matches:  1:many batch match groups (optional)
    mismatches:     Saved mismatch records for the run (optional); used to
                    attach resolved / resolution_notes to unmatched rows.
    """

    # Build a quick lookup: transaction_id -> mismatch record
    mismatch_by_txn: Dict[str, Dict[str, Any]] = {}
    for m in (mismatches or []):
        tid = str(m.get("transaction_id") or "")
        if tid:
            mismatch_by_txn[tid] = m

    output = StringIO()
    writer = csv.writer(output)

    # ------------------------------------------------------------------
    # Exact + Fuzzy Matches
    # ------------------------------------------------------------------
    writer.writerow(["Matched Transactions (Exact + Fuzzy)"])
    writer.writerow([
        "A_id", "A_date", "A_amount", "A_reference", "A_source",
        "B_id", "B_date", "B_amount", "B_reference", "B_source",
    ])
    for pair in matched:
        a = pair.get("a", {})
        b = pair.get("b", {})
        writer.writerow([
            a.get("id"), a.get("date"), a.get("amount"), a.get("reference"), a.get("source"),
            b.get("id"), b.get("date"), b.get("amount"), b.get("reference"), b.get("source"),
        ])
    writer.writerow([])

    # ------------------------------------------------------------------
    # Batch (1:Many) Matches
    # ------------------------------------------------------------------
    writer.writerow(["Batch Matches (1:Many)"])
    writer.writerow([
        "batch_id", "batch_date", "batch_amount", "batch_reference", "batch_source",
        "component_ids", "component_count",
        "gross_sum", "estimated_deductions_inr", "deduction_pct", "variance",
        "match_reason", "deduction_breakdown",
    ])
    for batch in (batch_matches or []):
        batch_txn = batch.get("batch_transaction", {})
        components = batch.get("component_transactions", []) or []
        breakdown = batch.get("deduction_breakdown")
        writer.writerow([
            batch_txn.get("id"),
            batch_txn.get("date"),
            batch_txn.get("amount"),
            batch_txn.get("reference"),
            batch_txn.get("source"),
            ",".join(str(c.get("id")) for c in components),
            len(components),
            batch.get("gross_amount"),
            batch.get("estimated_deductions"),
            batch.get("deduction_pct"),
            batch.get("variance"),
            batch.get("match_reason"),
            json.dumps(breakdown) if breakdown else "",
        ])
    writer.writerow([])

    # ------------------------------------------------------------------
    # Unmatched A  (with resolved status if mismatch record exists)
    # ------------------------------------------------------------------
    writer.writerow(["Unmatched Transactions (Source A)"])
    writer.writerow(["id", "date", "amount", "reference", "source", "resolved", "resolution_notes"])
    for t in unmatched_a:
        tid = str(t.get("id") or "")
        mm = mismatch_by_txn.get(tid, {})
        writer.writerow([
            t.get("id"), t.get("date"), t.get("amount"), t.get("reference"), t.get("source"),
            mm.get("resolved", ""),
            mm.get("resolution_notes", ""),
        ])
    writer.writerow([])

    # ------------------------------------------------------------------
    # Unmatched B  (with resolved status if mismatch record exists)
    # ------------------------------------------------------------------
    writer.writerow(["Unmatched Transactions (Source B)"])
    writer.writerow(["id", "date", "amount", "reference", "source", "resolved", "resolution_notes"])
    for t in unmatched_b:
        tid = str(t.get("id") or "")
        mm = mismatch_by_txn.get(tid, {})
        writer.writerow([
            t.get("id"), t.get("date"), t.get("amount"), t.get("reference"), t.get("source"),
            mm.get("resolved", ""),
            mm.get("resolution_notes", ""),
        ])
    writer.writerow([])

    # ------------------------------------------------------------------
    # Duplicates A
    # ------------------------------------------------------------------
    writer.writerow(["Duplicate Transactions (Source A)"])
    writer.writerow(["id", "date", "amount", "reference", "source"])
    for t in duplicates_a:
        writer.writerow([t.get("id"), t.get("date"), t.get("amount"), t.get("reference"), t.get("source")])
    writer.writerow([])

    # ------------------------------------------------------------------
    # Duplicates B
    # ------------------------------------------------------------------
    writer.writerow(["Duplicate Transactions (Source B)"])
    writer.writerow(["id", "date", "amount", "reference", "source"])
    for t in duplicates_b:
        writer.writerow([t.get("id"), t.get("date"), t.get("amount"), t.get("reference"), t.get("source")])
    writer.writerow([])

    # ------------------------------------------------------------------
    # Mismatch Reviews
    # ------------------------------------------------------------------
    writer.writerow(["Mismatch Reviews"])
    writer.writerow(["review_id", "transaction_id", "comment", "tag", "resolved", "created_at", "updated_at"])
    for r in reviews:
        writer.writerow([
            r.get("id"), r.get("transaction_id"), r.get("comment"), r.get("tag"),
            r.get("resolved"), r.get("created_at"), r.get("updated_at"),
        ])

    return output.getvalue()
