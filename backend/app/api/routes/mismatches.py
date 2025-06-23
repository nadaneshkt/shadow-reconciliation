from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from uuid import UUID
from app import models, schemas, crud
from app.auth.auth import get_db, get_current_user
from app.schemas.reconciliation import MismatchOut

router = APIRouter()


@router.get(
    "/mismatches/run/{run_id}",
    response_model=list[MismatchOut]
)
async def get_mismatches_by_run_id(
    run_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    mismatches = await crud.reconciliation.get_mismatches_by_run_id(
        db=db,
        run_id=run_id,
        user_id=current_user.id
    )

    

    return [MismatchOut.model_validate(m, from_attributes=True) for m in mismatches]
