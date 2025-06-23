from pydantic import BaseModel, EmailStr, UUID4
from typing import Optional
from enum import Enum
from uuid import UUID
from datetime import datetime

class UserRole(str, Enum):
    analyst = "analyst"
    manager = "manager"
    auditor = "auditor"

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    role: UserRole

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: UUID4
    email: EmailStr
    full_name: str
    role: UserRole
    created_at: Optional[datetime]  # ✅ Accept actual datetime

    class Config:
        from_attributes = True
        json_encoders = {
            datetime: lambda v: v.isoformat()
        }