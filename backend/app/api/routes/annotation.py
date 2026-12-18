from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.auth.auth import get_current_user, get_db
from app.models.user import User
from app.schemas.annotation import AnnotationCreate, AnnotationRead
from app.crud.annotation import create_annotation, get_annotations_by_user

router = APIRouter(prefix="/api/annotations", tags=["annotations"])

@router.post("/", response_model=AnnotationRead)
def add_annotation(
    data: AnnotationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    try:
        return create_annotation(db, user_id=current_user.id, data=data)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))

@router.get("/", response_model=List[AnnotationRead])
def fetch_annotations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return get_annotations_by_user(db, user_id=current_user.id)
