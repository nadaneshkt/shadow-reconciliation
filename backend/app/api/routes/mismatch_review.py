from fastapi import APIRouter, Depends, HTTPException, Path, status
from sqlalchemy.orm import Session
from uuid import UUID

from app.auth.auth import get_current_user, get_db
from app.models.user import User
from app.schemas.mismatch_review import (
    MismatchReviewCreate,
    MismatchReviewUpdate,
    MismatchReviewRead,
)
from app.crud.mismatch_review import (
    create_review_entry,
    get_reviews_by_user,
    update_review,
    delete_review,
)

router = APIRouter(prefix="/api/reviews", tags=["mismatch_reviews"])


@router.post("/", response_model=MismatchReviewRead, status_code=status.HTTP_201_CREATED)
def create_review(
    review_in: MismatchReviewCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return create_review_entry(db, user_id=current_user.id, review_in=review_in)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))


@router.get("/", response_model=list[MismatchReviewRead])
def get_my_reviews(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_reviews_by_user(db, user_id=current_user.id)


@router.patch("/{review_id}", response_model=MismatchReviewRead)
def update_my_review(
    review_id: UUID = Path(...),
    review_in: MismatchReviewUpdate = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        updated = update_review(db, user_id=current_user.id, review_id=review_id, review_in=review_in)
        if updated is None:
            raise HTTPException(status_code=404, detail="Review not found.")
        return updated
    except PermissionError:
        raise HTTPException(status_code=403, detail="Not authorized to update this review.")


@router.delete("/{review_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_my_review(
    review_id: UUID = Path(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        deleted = delete_review(db, user_id=current_user.id, review_id=review_id)
        if not deleted:
            raise HTTPException(status_code=404, detail="Review not found.")
    except PermissionError:
        raise HTTPException(status_code=403, detail="Not authorized to delete this review.")
