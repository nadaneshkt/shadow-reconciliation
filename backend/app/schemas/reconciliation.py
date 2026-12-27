from pydantic import BaseModel, UUID4
from typing import List, Optional, Dict, Any
from app.schemas.transaction import TransactionRead
from datetime import datetime
from uuid import UUID
from app.schemas.transaction import TransactionRead
from datetime import date

class TransactionPair(BaseModel):
    a: TransactionRead
    b: TransactionRead

class FuzzyMatchGroup(BaseModel):
    pair: TransactionPair
    reason: str

class BatchMatch(BaseModel):
    batch_transaction: TransactionRead
    component_transactions: List[TransactionRead]
    gross_amount: float
    estimated_deductions: float
    deduction_pct: float
    variance: float
    match_reason: str
    deduction_breakdown: Optional[Dict[str, float]] = None

    class Config:
        from_attributes = True

class ReconciliationResult(BaseModel):
    exact_matches: List[TransactionPair]
    fuzzy_matches: List[FuzzyMatchGroup]
    batch_matches: List[BatchMatch] = []
    unmatched_a: List[TransactionRead]
    unmatched_b: List[TransactionRead]
    duplicates_a: List[TransactionRead]
    duplicates_b: List[TransactionRead]
    settings_used: Optional[Dict[str, Any]] = {}

    class Config:
        from_attributes = True

class ReconciliationRunCreate(BaseModel):
    exact_matches: List[TransactionPair]
    fuzzy_matches: List[FuzzyMatchGroup]
    batch_matches: List[BatchMatch] = []
    unmatched_a: List[Dict[str, Any]]
    unmatched_b: List[Dict[str, Any]]
    duplicates_a: List[Dict[str, Any]]
    duplicates_b: List[Dict[str, Any]]
    settings_used: Optional[Dict[str, Any]] = {}

    class Config:
        from_attributes = True

class ReconciliationRunOut(BaseModel):
    id: UUID4
    user_id: UUID4
    exact_matches: List[TransactionPair]
    fuzzy_matches: List[FuzzyMatchGroup]
    batch_matches: List[BatchMatch] = []
    unmatched_a: List[TransactionRead]
    unmatched_b: List[TransactionRead]
    duplicates_a: List[TransactionRead]
    duplicates_b: List[TransactionRead]
    settings_used: Dict[str, Any]
    run_timestamp: datetime

    class Config:
        from_attributes = True
        json_encoders = {
            datetime: lambda v: v.isoformat()
        }

class SavedMismatchRead(BaseModel):
    id: UUID4
    transaction_id: UUID4
    type: str
    resolved: bool

    class Config:
        from_attributes = True

class ReconciliationRunSaveResponse(ReconciliationRunOut):
    mismatches: List[SavedMismatchRead] = []

class ReconciliationMismatchOut(BaseModel):
    run_id: UUID4
    unmatched_source_transactions: List[Dict[str, Any]]
    unmatched_target_transactions: List[Dict[str, Any]]
    settings_used: Dict[str, Any]
    run_timestamp: datetime

    class Config:
        from_attributes = True

#class RawTransactionPair(BaseModel):
    #transaction_a: dict
    #transaction_b: dict

class TransactionOut(BaseModel):
    id: UUID4
    user_id: UUID4
    date: date
    amount: float
    currency: str
    description: Optional[str] = None
    type: Optional[str] = None
    reference: Optional[str] = None
    source: Optional[str] = None

    class Config:
        from_attributes = True

class ReconciliationReviewOut(BaseModel):
    run_id: UUID
    unmatched_source_transactions: List[TransactionOut]
    unmatched_target_transactions: List[TransactionOut]
    duplicate_source_transactions: List[TransactionOut]
    duplicate_target_transactions: List[TransactionOut]
    settings_used: Dict[str, Any]
    run_timestamp: datetime

    class Config:
        from_attributes = True


class MismatchOut(BaseModel):
    id: UUID4
    reconciliation_run_id: UUID4
    type: str
    resolved: bool
    resolved_by: Optional[UUID]
    resolution_notes: Optional[str]
    resolved_at: Optional[datetime]
    transaction: TransactionOut

    class Config:
        from_attributes = True
        json_encoders = {
            datetime: lambda v: v.isoformat()
        }