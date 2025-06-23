from pydantic import BaseModel, UUID4
from typing import Optional
from datetime import datetime

class MatchingSettingBase(BaseModel):
    amount_tolerance: Optional[float] = None
    date_tolerance_days: Optional[int] = None
    ignore_case_in_reference: Optional[bool] = False

class MatchingSettingCreate(MatchingSettingBase):
    pass

class MatchingSettingUpdate(BaseModel):
    amount_tolerance: Optional[float] = None
    date_tolerance_days: Optional[int] = None
    ignore_case_in_reference: Optional[bool] = None

class MatchingSettingRead(MatchingSettingBase):
    user_id: UUID4
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
        json_encoders = {
            datetime: lambda v: v.isoformat()
        }
