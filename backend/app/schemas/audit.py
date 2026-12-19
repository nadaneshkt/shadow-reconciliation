from datetime import datetime
from typing import Any, Dict, Optional

from pydantic import BaseModel, UUID4


class AuditLogRead(BaseModel):
    id: UUID4
    user_id: UUID4
    action: str
    entity_type: str
    entity_id: Optional[str] = None
    details: Dict[str, Any] = {}
    created_at: datetime

    class Config:
        from_attributes = True
