from pydantic import BaseModel, UUID4
from typing import Optional
from datetime import datetime

class AnnotationCreate(BaseModel):
    transaction_id_1: UUID4
    transaction_id_2: UUID4
    is_match: bool
    comment: Optional[str] = None

class AnnotationRead(BaseModel):
    id: UUID4
    transaction_id_1: UUID4
    transaction_id_2: UUID4
    user_id: UUID4
    is_match: bool
    comment: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True