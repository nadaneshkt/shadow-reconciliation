from sqlalchemy.orm import Session
from app.models.annotation import Annotation
from app.models.transaction import Transaction
from app.schemas.annotation import AnnotationCreate
from uuid import UUID
from typing import List

def create_annotation(db: Session, user_id: UUID, data: AnnotationCreate) -> Annotation:
    # Both referenced transactions must belong to the current user.
    transaction_ids = {data.transaction_id_1, data.transaction_id_2}
    owned_ids = {
        row[0]
        for row in db.query(Transaction.id)
        .filter(Transaction.id.in_(list(transaction_ids)), Transaction.user_id == user_id)
        .all()
    }
    if owned_ids != transaction_ids:
        raise PermissionError("One or more transactions were not found for the current user.")

    annotation = Annotation(**data.dict(), user_id=user_id)
    db.add(annotation)
    db.commit()
    db.refresh(annotation)
    return annotation

def get_annotations_by_user(db: Session, user_id: UUID) -> List[Annotation]:
    return db.query(Annotation).filter(Annotation.user_id == user_id).order_by(Annotation.created_at.desc()).all()
