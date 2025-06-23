from sqlalchemy.orm import Session
from app.models.mismatch import Mismatch
from datetime import datetime
from uuid import UUID

async def resolve_mismatch(db: Session, mismatch_id: UUID, user_id: UUID, resolution_notes: str) -> Mismatch:
    mismatch = db.query(Mismatch).filter(Mismatch.id == mismatch_id).first()
    if not mismatch:
        return None
    if mismatch.resolved:
        return False
    mismatch.resolved = True
    mismatch.resolved_by = user_id
    mismatch.resolved_at = datetime.utcnow()
    mismatch.resolution_notes = resolution_notes
    db.commit()
    db.refresh(mismatch)
    return mismatch 