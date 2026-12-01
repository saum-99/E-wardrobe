from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, DeclarativeBase

# Always use the DB next to this file (not dependent on process cwd)
_DB_PATH = Path(__file__).resolve().parent / "wardrobe.db"
SQLALCHEMY_DATABASE_URL = f"sqlite:///{_DB_PATH}"

# check_same_thread=False is required for SQLite with FastAPI
engine = create_engine(
    SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False}
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    """Yield a DB session and close it when the request finishes."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
