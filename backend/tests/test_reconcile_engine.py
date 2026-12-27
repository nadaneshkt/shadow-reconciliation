"""
Self-contained pytest suite for the reconcile engine.

Requirements: pytest, pydantic  (no live PostgreSQL, no FastAPI app needed)
Run: python -m pytest backend/tests/test_reconcile_engine.py -v
"""

import csv
import os
from datetime import date, datetime
from types import SimpleNamespace
from uuid import uuid4

import pytest

from app.schemas.reconciliation import BatchMatch, ReconciliationResult
from app.schemas.transaction import TransactionRead
from app.utils.reconcile_engine import reconcile_transactions

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _settings(amount_tolerance=0.0, date_tolerance_days=0, ignore_case=False):
    return SimpleNamespace(
        amount_tolerance=amount_tolerance,
        date_tolerance_days=date_tolerance_days,
        ignore_case_in_reference=ignore_case,
    )


def _txn(
    amount: float,
    txn_date: date,
    reference: str,
    source: str,
    description: str = "Test",
    currency: str = "INR",
    txn_type: str = "credit",
) -> TransactionRead:
    return TransactionRead(
        id=uuid4(),
        user_id=uuid4(),
        date=txn_date,
        amount=amount,
        currency=currency,
        description=description,
        type=txn_type,
        reference=reference,
        source=source,
    )


D = date  # shorthand


# ---------------------------------------------------------------------------
# Test 1 – Exact 1:1 match
# ---------------------------------------------------------------------------

def test_exact_match_1to1():
    """Identical (amount, date, reference) across source_a and source_b."""
    a = _txn(1000.00, D(2025, 1, 10), "REF001", "erp")
    b = _txn(1000.00, D(2025, 1, 10), "REF001", "bank")

    result = reconcile_transactions([a, b], _settings(), source_a="erp", source_b="bank")

    assert len(result.exact_matches) == 1, "Expected exactly 1 exact match"
    assert result.exact_matches[0].a.id == a.id
    assert result.exact_matches[0].b.id == b.id
    assert len(result.fuzzy_matches) == 0
    assert len(result.unmatched_a) == 0
    assert len(result.unmatched_b) == 0


# ---------------------------------------------------------------------------
# Test 2 – Fuzzy 1:1 match (amount + date tolerance)
# ---------------------------------------------------------------------------

def test_fuzzy_match_within_tolerance():
    """Transactions match via amount±tol and date±tol_days with same reference."""
    a = _txn(999.50, D(2025, 1, 10), "REF-FUZZ", "erp")
    b = _txn(1000.00, D(2025, 1, 11), "REF-FUZZ", "bank")

    result = reconcile_transactions(
        [a, b],
        _settings(amount_tolerance=1.0, date_tolerance_days=1),
        source_a="erp",
        source_b="bank",
    )

    assert len(result.exact_matches) == 0
    assert len(result.fuzzy_matches) == 1, "Expected exactly 1 fuzzy match"
    assert result.fuzzy_matches[0].pair.a.id == a.id
    assert result.fuzzy_matches[0].pair.b.id == b.id
    assert len(result.unmatched_a) == 0
    assert len(result.unmatched_b) == 0


# ---------------------------------------------------------------------------
# Test 3 – Empty references must NOT match (exact or fuzzy)
# ---------------------------------------------------------------------------

def test_empty_reference_does_not_match():
    """Blank references on both sides must not produce any match."""
    a = _txn(500.00, D(2025, 1, 15), "", "erp")     # empty reference
    b = _txn(500.00, D(2025, 1, 15), "", "bank")    # empty reference

    result = reconcile_transactions(
        [a, b],
        _settings(amount_tolerance=0.0, date_tolerance_days=0),
        source_a="erp",
        source_b="bank",
    )

    assert len(result.exact_matches) == 0, "Empty refs must not exact-match"
    assert len(result.fuzzy_matches) == 0, "Empty refs must not fuzzy-match"
    assert len(result.unmatched_a) == 1
    assert len(result.unmatched_b) == 1


def test_whitespace_reference_does_not_match():
    """Whitespace-only references must also be treated as blank."""
    a = _txn(500.00, D(2025, 1, 15), "   ", "erp")
    b = _txn(500.00, D(2025, 1, 15), "   ", "bank")

    result = reconcile_transactions(
        [a, b],
        _settings(amount_tolerance=1.0, date_tolerance_days=1),
        source_a="erp",
        source_b="bank",
    )

    assert len(result.exact_matches) == 0
    assert len(result.fuzzy_matches) == 0


# ---------------------------------------------------------------------------
# Test 4 – Duplicate detection within same source
# ---------------------------------------------------------------------------

def test_duplicate_detection_same_source():
    """Two identical transactions in source_a must be detected as duplicates."""
    a1 = _txn(750.00, D(2025, 1, 20), "DUP_REF", "erp", description="Order A")
    a2 = _txn(750.00, D(2025, 1, 20), "DUP_REF", "erp", description="Order A dup")

    result = reconcile_transactions(
        [a1, a2],
        _settings(),
        source_a="erp",
        source_b="bank",
    )

    dup_ids = {t.id for t in result.duplicates_a}
    assert a1.id in dup_ids, "a1 should be flagged as duplicate"
    assert a2.id in dup_ids, "a2 should be flagged as duplicate"
    assert len(result.duplicates_b) == 0


# ---------------------------------------------------------------------------
# Test 5 – 1:many Batch Match Pass A (reference-grouped)
# ---------------------------------------------------------------------------

def test_batch_match_pass_a_reference_group():
    """3 orders with the same settlement reference match 1 payout minus ~2.36% fee."""
    # Gross = 10 000, net payout = 9 764 (236 deducted ≈ 2.36%)
    o1 = _txn(2500.00, D(2025, 1, 15), "SETL_X", "erp")
    o2 = _txn(3500.00, D(2025, 1, 15), "SETL_X", "erp")
    o3 = _txn(4000.00, D(2025, 1, 15), "SETL_X", "erp")
    payout = _txn(9764.00, D(2025, 1, 16), "SETL_X", "bank")

    result = reconcile_transactions(
        [o1, o2, o3, payout],
        _settings(amount_tolerance=2.0, date_tolerance_days=1),
        source_a="erp",
        source_b="bank",
    )

    assert len(result.batch_matches) == 1, "Expected exactly 1 batch match"
    bm = result.batch_matches[0]
    assert bm.batch_transaction.id == payout.id
    assert len(bm.component_transactions) == 3
    assert bm.gross_amount == pytest.approx(10000.00, abs=0.01)
    assert bm.estimated_deductions == pytest.approx(236.00, abs=0.01)
    assert bm.deduction_pct == pytest.approx(2.36, abs=0.01)
    assert bm.match_reason == "1:many batch within reference group"
    # deduction_breakdown populated because estimated_deductions > 0
    assert bm.deduction_breakdown is not None
    assert bm.deduction_breakdown["total_deductions"] == pytest.approx(236.00, abs=0.01)


# ---------------------------------------------------------------------------
# Test 6 – 1:many Batch Match Pass B (same-date, no reuse across payouts)
# ---------------------------------------------------------------------------

def test_batch_match_pass_b_date_window_no_reuse():
    """Same-date orders match 1 bank credit; a second payout does NOT reuse them."""
    ord1 = _txn(2000.00, D(2025, 1, 20), "ORD_A", "erp")
    ord2 = _txn(2500.00, D(2025, 1, 20), "ORD_B", "erp")
    # Gross = 4500; payout1 = 4499.50 (₹0.50 rounding)
    pay1 = _txn(4499.50, D(2025, 1, 21), "PAY_P1", "bank")
    # Second payout should NOT reuse the same orders
    pay2 = _txn(4499.50, D(2025, 1, 21), "PAY_P2", "bank")

    result = reconcile_transactions(
        [ord1, ord2, pay1, pay2],
        _settings(amount_tolerance=2.0, date_tolerance_days=1),
        source_a="erp",
        source_b="bank",
    )

    # Only 1 batch match (orders used once)
    assert len(result.batch_matches) == 1, "Orders must not be reused across payouts"
    bm = result.batch_matches[0]
    assert bm.batch_transaction.id == pay1.id
    assert bm.gross_amount == pytest.approx(4500.00, abs=0.01)
    assert bm.variance == pytest.approx(0.50, abs=0.01)

    # pay2 stays unmatched
    unmatched_b_ids = {t.id for t in result.unmatched_b}
    assert pay2.id in unmatched_b_ids, "Second payout must remain unmatched"


# ---------------------------------------------------------------------------
# Test 7 – Realistic CSV round-trip
# ---------------------------------------------------------------------------

DATA_DIR = os.path.join(os.path.dirname(__file__), "data")
ORDERS_CSV = os.path.join(DATA_DIR, "razorpay_orders_sample.csv")
PAYOUTS_CSV = os.path.join(DATA_DIR, "razorpay_payouts_sample.csv")


def _load_csv_as_txns(path: str, source: str):
    """Read a sample CSV file into TransactionRead objects."""
    txns = []
    with open(path, newline="", encoding="utf-8") as fh:
        reader = csv.DictReader(fh)
        for row in reader:
            txns.append(
                TransactionRead(
                    id=uuid4(),
                    user_id=uuid4(),
                    date=date.fromisoformat(row["date"].strip()),
                    amount=float(row["amount"]),
                    currency=row["currency"].strip(),
                    description=row["description"].strip(),
                    type=row["type"].strip(),
                    reference=row["reference"].strip(),
                    source=source,
                )
            )
    return txns


@pytest.mark.skipif(
    not (os.path.exists(ORDERS_CSV) and os.path.exists(PAYOUTS_CSV)),
    reason="Sample CSV files not found in backend/tests/data/",
)
def test_csv_realistic_roundtrip():
    """
    Load razorpay_orders_sample.csv (erp) and razorpay_payouts_sample.csv (bank).

    Expected with amount_tolerance=2.0, date_tolerance_days=1:
      - 1 fuzzy match  (INV_201 – 1-day diff)
      - 1 batch Pass A (SETL_1001 – 3 orders → 1 payout, 2.36% deduction)
      - 1 batch Pass B (2025-01-20 orders → ORDER_2001 bank, ₹0.50 diff)
      - 2 duplicates_a (both ORD_3001 entries)
    """
    orders = _load_csv_as_txns(ORDERS_CSV, "erp")
    payouts = _load_csv_as_txns(PAYOUTS_CSV, "bank")

    result = reconcile_transactions(
        orders + payouts,
        _settings(amount_tolerance=2.0, date_tolerance_days=1),
        source_a="erp",
        source_b="bank",
    )

    # 2 fuzzy matches with amount_tol=2.0 / date_tol=1:
    #   - INV_201  (amount diff 0, date diff 1 day)
    #   - ORD_3001 (amount diff 2.0, date diff 1 day) — one of the duplicate pair
    assert len(result.fuzzy_matches) == 2, (
        f"Expected 2 fuzzy matches, got {len(result.fuzzy_matches)}"
    )
    fuzzy_a_refs = {m.pair.a.reference for m in result.fuzzy_matches}
    assert "INV_201" in fuzzy_a_refs
    assert "ORD_3001" in fuzzy_a_refs

    # 2 batch matches total (1 Pass A + 1 Pass B)
    assert len(result.batch_matches) == 2, (
        f"Expected 2 batch matches, got {len(result.batch_matches)}"
    )

    # Pass A: SETL_1001 → 3 orders, gross 10000, deductions 236
    pass_a = next(
        (bm for bm in result.batch_matches
         if bm.batch_transaction.reference == "SETL_1001"),
        None,
    )
    assert pass_a is not None, "SETL_1001 batch match not found"
    assert len(pass_a.component_transactions) == 3
    assert pass_a.gross_amount == pytest.approx(10000.00, abs=0.01)
    assert pass_a.estimated_deductions == pytest.approx(236.00, abs=0.01)
    assert pass_a.deduction_pct == pytest.approx(2.36, abs=0.01)
    # deduction_breakdown must be populated
    assert pass_a.deduction_breakdown is not None

    # Pass B: date-window for 2025-01-20
    pass_b = next(
        (bm for bm in result.batch_matches
         if bm.batch_transaction.reference != "SETL_1001"),
        None,
    )
    assert pass_b is not None, "Pass B date-window batch match not found"
    assert pass_b.gross_amount == pytest.approx(4500.00, abs=0.01)
    assert abs(pass_b.variance) == pytest.approx(0.50, abs=0.01)

    # 2 duplicates in source_a (both ORD_3001 rows)
    assert len(result.duplicates_a) == 2, (
        f"Expected 2 duplicates_a, got {len(result.duplicates_a)}"
    )
    dup_refs = {t.reference for t in result.duplicates_a}
    assert "ORD_3001" in dup_refs
