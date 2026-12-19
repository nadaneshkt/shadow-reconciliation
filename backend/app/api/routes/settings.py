from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.schemas.settings import MatchingSettingCreate, MatchingSettingUpdate, MatchingSettingRead
from app.crud.settings import get_matching_setting_by_user, create_matching_setting, update_matching_setting
from app.auth.auth import get_current_user, get_db, require_roles
from app.models.user import User
from app.crud.audit import log_action

router = APIRouter(prefix="/settings", tags=["settings"])

@router.get("/reconciliation", response_model=MatchingSettingRead)
def get_reconciliation_settings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    setting = get_matching_setting_by_user(db, user_id=current_user.id)
    if not setting:
        raise HTTPException(status_code=404, detail="Matching settings not found for user.")
    return setting

@router.post("/reconciliation", response_model=MatchingSettingRead, status_code=status.HTTP_201_CREATED)
def create_reconciliation_settings(
    setting_in: MatchingSettingCreate,
    current_user: User = Depends(require_roles("analyst", "manager")),
    db: Session = Depends(get_db)
):
    try:
        setting = create_matching_setting(db, user_id=current_user.id, setting_in=setting_in)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    log_action(
        db,
        current_user.id,
        "settings.update",
        "settings",
        entity_id=str(current_user.id),
        details={
            "operation": "create",
            "changes": setting_in.model_dump(exclude_unset=True),
        },
    )
    return setting

@router.patch("/reconciliation", response_model=MatchingSettingRead)
def update_reconciliation_settings(
    setting_in: MatchingSettingUpdate,
    current_user: User = Depends(require_roles("analyst", "manager")),
    db: Session = Depends(get_db)
):
    setting = update_matching_setting(db, user_id=current_user.id, setting_in=setting_in)
    if not setting:
        raise HTTPException(status_code=404, detail="Matching settings not found for user.")
    log_action(
        db,
        current_user.id,
        "settings.update",
        "settings",
        entity_id=str(current_user.id),
        details={
            "operation": "update",
            "changes": setting_in.model_dump(exclude_unset=True),
        },
    )
    return setting 