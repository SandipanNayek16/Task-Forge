import os
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker


def normalize_database_url(url: str) -> str:
    """Ensure PostgreSQL URLs (e.g. Neon/Render) use the installed psycopg v3 driver."""
    if url.startswith('postgres://'):
        return 'postgresql+psycopg://' + url[len('postgres://'):]
    if url.startswith('postgresql://'):
        return 'postgresql+psycopg://' + url[len('postgresql://'):]
    return url


class Base(DeclarativeBase):
    pass


DATABASE_URL = normalize_database_url(os.getenv('DATABASE_URL', 'sqlite:///./local.db'))
engine_kwargs = {'pool_pre_ping': True}
if not DATABASE_URL.startswith('sqlite'):
    engine_kwargs['pool_recycle'] = 300

engine = create_engine(DATABASE_URL, **engine_kwargs)
Session = sessionmaker(engine, expire_on_commit=False)


def db():
    with Session() as session:
        yield session
