from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.user import User
from app.schemas.auth import (
    GuestResponse,
    LoginRequest,
    RegisterRequest,
    TokenResponse,
    UserInfo,
)
from app.services.auth_service import (
    create_access_token,
    create_guest_user,
    get_current_user,
    login_user,
    register_user,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=TokenResponse)
async def register(req: RegisterRequest, db: AsyncSession = Depends(get_db)):
    user = await register_user(db, req.username, req.password, req.email)
    token = create_access_token(user.id)
    return TokenResponse(
        access_token=token,
        user=UserInfo.model_validate(user),
    )


@router.post("/login", response_model=TokenResponse)
async def login(req: LoginRequest, db: AsyncSession = Depends(get_db)):
    user = await login_user(db, req.username, req.password)
    token = create_access_token(user.id)
    return TokenResponse(
        access_token=token,
        user=UserInfo.model_validate(user),
    )


@router.post("/guest", response_model=GuestResponse)
async def guest_login(db: AsyncSession = Depends(get_db)):
    user = await create_guest_user(db)
    token = create_access_token(user.id)
    return GuestResponse(
        access_token=token,
        user=UserInfo.model_validate(user),
        guest_token=user.guest_token or "",
    )


@router.get("/me", response_model=UserInfo)
async def get_me(current_user: User = Depends(get_current_user)):
    return UserInfo.model_validate(current_user)
