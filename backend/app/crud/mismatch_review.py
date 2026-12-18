from sqlalchemy.orm import Session
from app.models.mismatch_review import MismatchReview
from app.models.mismatch import Mismatch
from app.models.transaction import Transaction
from app.schemas.mismatch_review import MismatchReviewCreate, MismatchReviewUpdate
from typing import List, Optional
from uuid import UUID

def _validate_review_ownership(db: Session, user_id: UUID, review_in: MismatchReviewCreate) -> None:
    transaction = (
        db.query(Transaction)
        .filter(Transaction.id == review_in.transaction_id, Transaction.user_id == user_id)
        .first()
    )
    if transaction is None:
        raise PermissionError("Transaction not found for current user.")

    mismatch = (
        db.query(Mismatch)
        .join(Transaction, Mismatch.transaction_id == Transaction.id)
        .filter(
            Mismatch.id == review_in.mismatch_id,
            Mismatch.transaction_id == review_in.transaction_id,
            Transaction.user_id == user_id,
        )
        .first()
    )
    if mismatch is None:
        raise PermissionError("Mismatch not found for current user.")

def create_review_entry(db: Session, user_id: UUID, review_in: MismatchReviewCreate) -> MismatchReview:
    _validate_review_ownership(db, user_id, review_in)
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

def get_reviews_by_transaction(db: Session, transaction_id: UUID, user_id: UUID) -> List[MismatchReview]:
    # Scope comments to transactions owned by the current user.
    return (
        db.query(MismatchReview)
        .join(Transaction, MismatchReview.transaction_id == Transaction.id)
        .filter(
            MismatchReview.transaction_id == transaction_id,
            Transaction.user_id == user_id,
        )
        .order_by(MismatchReview.created_at.desc())
        .all()
    )
