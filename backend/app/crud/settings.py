from sqlalchemy.orm import Session
from app.models.matching_setting import MatchingSetting
from app.schemas.settings import MatchingSettingCreate, MatchingSettingUpdate
from typing import Optional
from uuid import UUID

def get_matching_setting_by_user(db: Session, user_id: UUID) -> Optional[MatchingSetting]:
    return db.query(MatchingSetting).filter(MatchingSetting.user_id == user_id).first()

def create_matching_setting(db: Session, user_id: UUID, setting_in: MatchingSettingCreate) -> MatchingSetting:
    if get_matching_setting_by_user(db, user_id):
        raise ValueError("Matching settings already exist for this user.")
    setting = MatchingSetting(user_id=user_id, **setting_in.dict())
    db.add(setting)
    db.commit()
    db.refresh(setting)
    return setting

def update_matching_setting(db: Session, user_id: UUID, setting_in: MatchingSettingUpdate) -> Optional[MatchingSetting]:
    setting = get_matching_setting_by_user(db, user_id)
    if not setting:
        return None
    for field, value in setting_in.dict(exclude_unset=True).items():
        setattr(setting, field, value)
    db.commit()
    db.refresh(setting)
    return setting 