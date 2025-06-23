from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.auth.auth import get_current_user, get_db
from app.models.user import User
from app.crud.transaction import get_transactions_by_user_and_source
from app.services.smart_matcher import suggest_matches

router = APIRouter(prefix="/api/smart-match", tags=["smart_matching"])

@router.get("/")
def get_smart_matches(
    source_a: str = Query(...),
    source_b: str = Query(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    txns_a = get_transactions_by_user_and_source(db, current_user.id, source_a)
    txns_b = get_transactions_by_user_and_source(db, current_user.id, source_b)

    matches = suggest_matches(txns_a, txns_b)
    return {"suggestions": matches}
