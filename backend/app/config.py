"""Validated settings shared by every backend component."""

from dataclasses import dataclass
import os


_CLOUD_MARKERS = ("RENDER", "VERCEL", "K_SERVICE", "AWS_EXECUTION_ENV")
_VALID_ENVIRONMENTS = {"development", "test", "production"}


@dataclass(frozen=True)
class Settings:
    environment: str
    database_url: str
    jwt_secret: str
    cookie_secure: bool
    rate_limit_window_seconds: int
    login_limit: int
    register_limit: int
    refresh_limit: int


def _as_bool(value: str, name: str) -> bool:
    normalized = value.strip().lower()
    if normalized not in {"true", "false"}:
        raise RuntimeError(f"{name} must be true or false")
    return normalized == "true"


def _read_settings() -> Settings:
    raw_environment = os.getenv("ENVIRONMENT")
    cloud_deployment = any(os.getenv(marker) for marker in _CLOUD_MARKERS)
    if not raw_environment and cloud_deployment:
        raise RuntimeError("ENVIRONMENT must be explicitly set in cloud deployments")
    environment = (raw_environment or "development").strip().lower()
    if environment not in _VALID_ENVIRONMENTS:
        raise RuntimeError("ENVIRONMENT must be development, test, or production")

    raw_database_url = os.getenv("DATABASE_URL", "sqlite:///./local.db").strip()
    if environment == "production":
        if not os.getenv("DATABASE_URL"):
            raise RuntimeError("DATABASE_URL must be explicitly set in production")
        if not raw_database_url.startswith(
            ("postgres://", "postgresql://", "postgresql+psycopg://")
        ):
            raise RuntimeError("Production DATABASE_URL must use PostgreSQL")

    secret = os.getenv("JWT_SECRET", "local-development-only-change-this-secret")
    if environment == "production":
        if (
            len(secret) < 32
            or len(set(secret)) < 16
            or any(char.isspace() for char in secret)
            or secret.startswith("local-development")
        ):
            raise RuntimeError(
                "Set a strong explicitly configured JWT_SECRET in production"
            )

    cookie_value = os.getenv("COOKIE_SECURE")
    cookie_secure = (
        _as_bool(cookie_value, "COOKIE_SECURE")
        if cookie_value is not None
        else environment == "production"
    )
    if environment == "production" and not cookie_secure:
        raise RuntimeError("COOKIE_SECURE must be true in production")

    def positive_int(name: str, default: int) -> int:
        try:
            value = int(os.getenv(name, str(default)))
        except ValueError as exc:
            raise RuntimeError(f"{name} must be a positive integer") from exc
        if value < 1:
            raise RuntimeError(f"{name} must be a positive integer")
        return value

    return Settings(
        environment=environment,
        database_url=raw_database_url,
        jwt_secret=secret,
        cookie_secure=cookie_secure,
        rate_limit_window_seconds=positive_int("AUTH_RATE_LIMIT_WINDOW_SECONDS", 60),
        login_limit=positive_int("AUTH_LOGIN_LIMIT", 10),
        register_limit=positive_int("AUTH_REGISTER_LIMIT", 5),
        refresh_limit=positive_int("AUTH_REFRESH_LIMIT", 30),
    )


settings = _read_settings()
