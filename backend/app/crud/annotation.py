from sqlalchemy.orm import Session
from app.models.annotation import Annotation
from app.schemas.annotation import AnnotationCreate
from uuid import UUID
from typing import List

def create_annotation(db: Session, user_id: UUID, data: AnnotationCreate) -> Annotation:
    annotation = Annotation(**data.dict(), user_id=user_id)
    db.add(annotation)
    db.commit()
    db.refresh(annotation)
    return annotation

def get_annotations_by_user(db: Session, user_id: UUID) -> List[Annotation]:
    return db.query(Annotation).filter(Annotation.user_id == user_id).order_by(Annotation.created_at.desc()).all()

