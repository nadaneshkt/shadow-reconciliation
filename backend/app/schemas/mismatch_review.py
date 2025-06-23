from pydantic import BaseModel, UUID4
from typing import Optional
from datetime import datetime

class MismatchReviewBase(BaseModel):
    transaction_id: UUID4
    mismatch_id: UUID4
    comment: Optional[str] = None
    tag: Optional[str] = None
    resolved: Optional[bool] = False

class MismatchReviewCreate(MismatchReviewBase):
    pass

class MismatchReviewUpdate(BaseModel):
    comment: Optional[str] = None
    tag: Optional[str] = None
    resolved: Optional[bool] = None

class MismatchReviewRead(MismatchReviewBase):
    id: UUID4                  # ✅ FIXED from int → UUID4
    user_id: UUID4
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True 