import os
from datetime import datetime, timedelta
from typing import Optional

from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app import models

SECRET_KEY = os.getenv("SECRET_KEY", "secret")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "1440"))
REFRESH_TOKEN_EXPIRE_DAYS = int(os.getenv("REFRESH_TOKEN_EXPIRE_DAYS", "7"))
ADMIN_USER_ID = int(os.getenv("ADMIN_USER_ID", "1"))
ADMIN_USERNAME = os.getenv("ADMIN_USERNAME")

# Use pbkdf2_sha256 to avoid bcrypt's 72-byte password length limitation
pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/token")
_optional_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/token", auto_error=False)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)


def create_access_token(data: dict, expires_minutes: Optional[int] = None) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=(expires_minutes or ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def create_refresh_token(data: dict, expires_days: Optional[int] = None) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(days=(expires_days or REFRESH_TOKEN_EXPIRE_DAYS))
    # "type" sayesinde uzun omurlu refresh token API isteklerinde kullanilamaz
    to_encode.update({"exp": expire, "type": "refresh"})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


async def get_current_user(token: str = Depends(oauth2_scheme), db: AsyncSession = Depends(get_db)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None or payload.get("type") == "refresh":
            raise credentials_exception
    except JWTError:
        raise credentials_exception
    res = await db.execute(select(models.User).where(models.User.username == username))
    user = res.scalar_one_or_none()
    if user is None or user.is_active is False:
        raise credentials_exception
    return user


async def user_from_token(token: Optional[str], db: AsyncSession) -> Optional[models.User]:
    """Token'dan aktif kullaniciyi bulur (WebSocket gibi Depends kullanilamayan yerler icin).
    Gecersiz/suresi dolmus/refresh token'da None doner."""
    if not token:
        return None
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        return None
    username = payload.get("sub")
    if not username or payload.get("type") == "refresh":
        return None
    res = await db.execute(select(models.User).where(models.User.username == username))
    user = res.scalar_one_or_none()
    if user is None or user.is_active is False:
        return None
    return user


def is_admin_user(user: models.User) -> bool:
    if ADMIN_USERNAME:
        return user.username == ADMIN_USERNAME
    return user.id == ADMIN_USER_ID


async def get_current_admin(token: str = Depends(oauth2_scheme), db: AsyncSession = Depends(get_db)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Admin access required",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        is_admin_token: bool = payload.get("admin") is True
        if username is None or not is_admin_token:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    res = await db.execute(select(models.User).where(models.User.username == username))
    user = res.scalar_one_or_none()
    if user is None or user.is_active is False or not is_admin_user(user):
        raise credentials_exception
    return user


async def get_optional_user(token: Optional[str] = Depends(_optional_scheme), db: AsyncSession = Depends(get_db)) -> Optional[models.User]:
    """Giris zorunlu olmayan uclar icin: token gecerliyse kullanici, degilse None (engelleme filtresi icin)."""
    return await user_from_token(token, db) if token else None
