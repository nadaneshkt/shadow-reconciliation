from pydantic import BaseModel, UUID4
from typing import Optional
from datetime import datetime
from uuid import UUID

class MismatchRead(BaseModel):
    id: UUID4
    transaction_id_1: Optional[UUID4] = None
    transaction_id_2: Optional[UUID4] = None
    reason: Optional[str] = None
    resolved: bool
    resolved_by: Optional[UUID4] = None
    resolved_at: Optional[datetime] = None
    resolution_notes: Optional[str] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True
        json_encoders = {
            datetime: lambda v: v.isoformat()
        }

class MismatchResolveRequest(BaseModel):
    resolution_notes: Optional[str] = None
