from typing import List
from app.models.transaction import Transaction
from difflib import SequenceMatcher
from datetime import timedelta

def similar(a: str, b: str) -> float:
    return SequenceMatcher(None, a, b).ratio()

def suggest_matches(transactions_a: List[Transaction], transactions_b: List[Transaction], date_tolerance_days=3, amount_tolerance=1.0, threshold=0.75):
    suggestions = []

    for tx_a in transactions_a:
        for tx_b in transactions_b:
            if abs((tx_a.date - tx_b.date).days) > date_tolerance_days:
                continue
            if abs(tx_a.amount - tx_b.amount) > amount_tolerance:
                continue

            ref_score = similar(tx_a.reference or "", tx_b.reference or "")
            desc_score = similar(tx_a.description or "", tx_b.description or "")
            match_score = max(ref_score, desc_score)

            if match_score >= threshold:
                suggestions.append({
                    "tx_a_id": tx_a.id,
                    "tx_b_id": tx_b.id,
                    "score": match_score,
                    "ref_a": tx_a.reference,
                    "ref_b": tx_b.reference,
                    "desc_a": tx_a.description,
                    "desc_b": tx_b.description,
                })

    return suggestions
