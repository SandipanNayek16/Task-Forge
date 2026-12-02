import hashlib
from datetime import datetime, timedelta, timezone
import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer
from .db import db
from .models import User, AuthSession
from .config import settings

SECRET = settings.jwt_secret
ph = PasswordHasher()
bearer = HTTPBearer(auto_error=False)


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def verify(password, hashed):
    try:
        return ph.verify(hashed, password)
    except VerificationError:
        return False


def utc(dt: datetime) -> datetime:
    """Normalize naive (SQLite) or aware (PostgreSQL) datetimes to UTC."""
    return (
        dt.replace(tzinfo=timezone.utc)
        if dt.tzinfo is None
        else dt.astimezone(timezone.utc)
    )


def issue(session):
    now = datetime.now(timezone.utc)
    return jwt.encode(
        dict(
            sub=session.user_id,
            sid=session.id,
            iat=now,
            exp=now + timedelta(minutes=15),
            iss="taskforge",
            aud="taskforge-api",
        ),
        SECRET,
        algorithm="HS256",
    )


def identity(credentials=Depends(bearer), s=Depends(db)):
    if credentials is None:
        raise HTTPException(
            401, "Authentication required", headers={"WWW-Authenticate": "Bearer"}
        )
    try:
        claims = jwt.decode(
            credentials.credentials,
            SECRET,
            algorithms=["HS256"],
            issuer="taskforge",
            audience="taskforge-api",
            options={"require": ["exp", "iat", "sub", "sid"]},
        )
        session = s.get(AuthSession, claims["sid"])
        if (
            not session
            or session.user_id != claims["sub"]
            or utc(session.expires_at) <= datetime.now(timezone.utc)
        ):
            raise ValueError()
        user = s.get(User, session.user_id)
        if not user:
            raise ValueError()
        return user, session
    except (jwt.InvalidTokenError, ValueError, AttributeError, KeyError):
        raise HTTPException(
            401, "Invalid or expired session", headers={"WWW-Authenticate": "Bearer"}
        )


def current(auth=Depends(identity)):
    return auth[0]
