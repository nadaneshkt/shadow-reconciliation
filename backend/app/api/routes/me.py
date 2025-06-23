from fastapi import APIRouter, Depends
from app.schemas.user import UserResponse
from app.auth.auth import get_current_user


router = APIRouter(prefix="/auth", tags=["Auth"])

@router.get("/me", response_model=UserResponse)
def read_current_user(current_user: UserResponse = Depends(get_current_user)):
    return current_user
