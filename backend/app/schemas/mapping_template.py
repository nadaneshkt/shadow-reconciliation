from pydantic import BaseModel, UUID4
from typing import Dict, Optional
from datetime import datetime


class MappingTemplateBase(BaseModel):
    name: str
    source_key: str
    column_map: Dict[str, str]


class MappingTemplateCreate(MappingTemplateBase):
    pass


class MappingTemplateRead(MappingTemplateBase):
    id: UUID4
    user_id: UUID4
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
        json_encoders = {
            datetime: lambda v: v.isoformat()
        }
