# app/api/routes/comments.py (for semantic clarity)

from fastapi import APIRouter, Depends, HTTPException, Path, status
from sqlalchemy.orm import Session
from uuid import UUID

from app.auth.auth import get_current_user, get_db, require_roles
from app.models.user import User
from app.models.transaction import Transaction
from app.crud.audit import log_action
from app.schemas.mismatch_review import (
    MismatchReviewCreate,
    MismatchReviewRead,
    MismatchReviewUpdate,
)
from app.crud.mismatch_review import (
    create_review_entry,
    get_reviews_by_user,
    update_review,
    delete_review,
    get_reviews_by_transaction,
)

router = APIRouter(prefix="/api/comments", tags=["comments"])


@router.post("/", response_model=MismatchReviewRead, status_code=status.HTTP_201_CREATED)
def create_comment(
    review_in: MismatchReviewCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("analyst", "manager")),
):
    try:
        review = create_review_entry(db, user_id=current_user.id, review_in=review_in)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))
    log_action(
        db,
        current_user.id,
        "comment.add",
        "comment",
        entity_id=str(review.id),
        details={
            "mismatch_id": str(review_in.mismatch_id),
            "transaction_id": str(review_in.transaction_id),
        },
    )
    return review


@router.get("/transaction/{transaction_id}", response_model=list[MismatchReviewRead])
def get_comments_by_transaction(
    transaction_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    owned_transaction = (
        db.query(Transaction)
        .filter(Transaction.id == transaction_id, Transaction.user_id == current_user.id)
        .first()
    )
    if owned_transaction is None:
        raise HTTPException(status_code=404, detail="Transaction not found.")
    return get_reviews_by_transaction(db, transaction_id, user_id=current_user.id)


@router.patch("/{comment_id}", response_model=MismatchReviewRead)
def update_comment(
    comment_id: UUID = Path(...),
    review_in: MismatchReviewUpdate = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        updated = update_review(db, user_id=current_user.id, review_id=comment_id, review_in=review_in)
        if updated is None:
            raise HTTPException(status_code=404, detail='Comment not found.')
        return updated
    except PermissionError:
        raise HTTPException(status_code=403, detail='Not authorized to update this comment.')

@router.delete("/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_comment(
    comment_id: UUID = Path(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        deleted = delete_review(db, user_id=current_user.id, review_id=comment_id)
        if not deleted:
            raise HTTPException(status_code=404, detail='Comment not found.')
    except PermissionError:
        raise HTTPException(status_code=403, detail='Not authorized to delete this comment.')
