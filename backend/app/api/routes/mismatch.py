from fastapi import APIRouter, Depends, HTTPException, status, Path
from sqlalchemy.orm import Session
from uuid import UUID
from app.auth.auth import get_current_user, get_db
from app.models.user import User
from app.schemas.mismatch import MismatchRead, MismatchResolveRequest
from app.crud.mismatch import resolve_mismatch
from typing import Optional
from fastapi import Body

router = APIRouter(prefix="/api/mismatches", tags=["mismatches"])

@router.patch("/{mismatch_id}/resolve", response_model=MismatchRead)
async def resolve_mismatch_endpoint(
    mismatch_id: UUID = Path(...),
    req: Optional[MismatchResolveRequest] = Body(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    resolution_notes = req.resolution_notes if req else None
    result = await resolve_mismatch(db, mismatch_id, current_user.id, req.resolution_notes)
    if result is None:
        raise HTTPException(status_code=404, detail="Mismatch not found.")
    if result is False:
        raise HTTPException(status_code=400, detail="Mismatch already resolved.")
    return result 