from sqlalchemy.orm import Session
from app.models.mismatch_review import MismatchReview
from app.schemas.mismatch_review import MismatchReviewCreate, MismatchReviewUpdate
from typing import List, Optional
from sqlalchemy.exc import NoResultFound
from uuid import UUID

def create_review_entry(db: Session, user_id: UUID, review_in: MismatchReviewCreate) -> MismatchReview:
    review = MismatchReview(**review_in.model_dump(), user_id=user_id)
    db.add(review)
    db.commit()
    db.refresh(review)
    return review

def get_reviews_by_user(db: Session, user_id: UUID) -> List[MismatchReview]:
    return db.query(MismatchReview).filter(MismatchReview.user_id == user_id).order_by(MismatchReview.created_at.desc()).all()

def update_review(db: Session, user_id: UUID, review_id: int, review_in: MismatchReviewUpdate) -> Optional[MismatchReview]:
    review = db.query(MismatchReview).filter(MismatchReview.id == review_id).first()
    if not review:
        return None
    if review.user_id != user_id:
        raise PermissionError("Not authorized to update this review.")
    for field, value in review_in.model_dump(exclude_unset=True).items():
        setattr(review, field, value)
    db.commit()
    db.refresh(review)
    return review

def delete_review(db: Session, user_id: UUID, review_id: int) -> bool:
    review = db.query(MismatchReview).filter(MismatchReview.id == review_id).first()
    if not review:
        return False
    if review.user_id != user_id:
        raise PermissionError("Not authorized to delete this review.")
    db.delete(review)
    db.commit()
    return True 

def get_reviews_by_transaction(db: Session, transaction_id: UUID) -> List[MismatchReview]:
    return db.query(MismatchReview).filter(MismatchReview.transaction_id == transaction_id).order_by(MismatchReview.created_at.desc()).all()
