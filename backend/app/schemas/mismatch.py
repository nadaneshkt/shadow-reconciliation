from pydantic import BaseModel, UUID4
from typing import Optional
from datetime import datetime

class MismatchRead(BaseModel):
    id: UUID4
    transaction_id: UUID4
    reconciliation_run_id: UUID4
    type: str = "unknown"
    resolved: bool
    resolved_by: Optional[UUID4] = None
    resolved_at: Optional[datetime] = None
    resolution_notes: Optional[str] = None

    class Config:
        from_attributes = True
        json_encoders = {
            datetime: lambda v: v.isoformat()
        }

class MismatchResolveRequest(BaseModel):
    resolution_notes: Optional[str] = None
