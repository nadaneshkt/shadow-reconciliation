import csv
from io import StringIO
from typing import List, Dict, Any

def generate_reconciliation_csv(
    matched: List[Dict[str, Any]],
    unmatched_a: List[Dict[str, Any]],
    unmatched_b: List[Dict[str, Any]],
    duplicates_a: List[Dict[str, Any]],
    duplicates_b: List[Dict[str, Any]],
    reviews: List[Dict[str, Any]]
) -> str:
    output = StringIO()
    writer = csv.writer(output)

    # Matched
    writer.writerow(["Matched Transactions"])
    writer.writerow(["A_id", "A_date", "A_amount", "A_reference", "B_id", "B_date", "B_amount", "B_reference"])
    for pair in matched:
        a = pair.get("a", {})
        b = pair.get("b", {})
        writer.writerow([
            a.get("id"), a.get("date"), a.get("amount"), a.get("reference"),
            b.get("id"), b.get("date"), b.get("amount"), b.get("reference")
        ])
    writer.writerow([])

    # Unmatched A
    writer.writerow(["Unmatched Transactions (A)"])
    writer.writerow(["id", "date", "amount", "reference"])
    for t in unmatched_a:
        writer.writerow([t.get("id"), t.get("date"), t.get("amount"), t.get("reference")])
    writer.writerow([])

    # Unmatched B
    writer.writerow(["Unmatched Transactions (B)"])
    writer.writerow(["id", "date", "amount", "reference"])
    for t in unmatched_b:
        writer.writerow([t.get("id"), t.get("date"), t.get("amount"), t.get("reference")])
    writer.writerow([])

    # Duplicates A
    writer.writerow(["Duplicate Transactions (A)"])
    writer.writerow(["id", "date", "amount", "reference"])
    for t in duplicates_a:
        writer.writerow([t.get("id"), t.get("date"), t.get("amount"), t.get("reference")])
    writer.writerow([])

    # Duplicates B
    writer.writerow(["Duplicate Transactions (B)"])
    writer.writerow(["id", "date", "amount", "reference"])
    for t in duplicates_b:
        writer.writerow([t.get("id"), t.get("date"), t.get("amount"), t.get("reference")])
    writer.writerow([])

    # Mismatch Reviews
    writer.writerow(["Mismatch Reviews"])
    writer.writerow(["review_id", "transaction_id", "comment", "tag", "resolved", "created_at", "updated_at"])
    for r in reviews:
        writer.writerow([
            r.get("id"), r.get("transaction_id"), r.get("comment"), r.get("tag"),
            r.get("resolved"), r.get("created_at"), r.get("updated_at")
        ])
    return output.getvalue() 