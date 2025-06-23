# app/api/routes/reviews.py

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from uuid import UUID

from app.auth.auth import get_current_user, get_db
from app import crud, models, schemas

router = APIRouter()

@router.get(
    "/reconcile/mismatches/{run_id}",
    response_model=schemas.reconciliation.ReconciliationReviewOut,
)
async def get_mismatches_for_run(
    run_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    mismatches = crud.reconciliation.get_mismatches_for_run(
        db=db,
        run_id=run_id,
        user_id=current_user.id,
    )

    if mismatches is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No mismatches found for run_id {run_id}"
        )

    return mismatches

