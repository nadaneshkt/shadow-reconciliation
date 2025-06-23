from pydantic import BaseModel, Field, UUID4
from datetime import date, datetime
from typing import Optional
from uuid import UUID

class TransactionBase(BaseModel):
    date: date
    amount: float
    currency: str = Field(..., min_length=3, max_length=3)
    description: Optional[str] = None
    type: str  # "debit" or "credit"
    reference: Optional[str] = None
    source: Optional[str] = None  # New field for transaction origin

class TransactionCreate(TransactionBase):
    pass

class Transaction(TransactionBase):
    id: UUID4
    user_id: UUID4
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True
        json_encoders = {
            datetime: lambda v: v.isoformat()
        }

class TransactionRead(Transaction):
    pass