"""
SQLAlchemy database engine/session setup.

Tries to connect to MySQL using credentials from config. If MySQL is not
reachable (e.g. local dev machine without a MySQL server) and
USE_SQLITE_FALLBACK is enabled, it transparently falls back to a local
SQLite database so the API remains fully runnable out of the box.
"""
import logging

from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

from config import get_settings

logger = logging.getLogger("fraudguard.database")

settings = get_settings()

Base = declarative_base()


def _build_engine():
    if not settings.USE_SQLITE_FALLBACK:
        return create_engine(settings.mysql_url, pool_pre_ping=True)

    try:
        engine = create_engine(settings.mysql_url, pool_pre_ping=True)
        with engine.connect():
            pass
        logger.info("Connected to MySQL database '%s'", settings.DB_NAME)
        return engine
    except Exception as exc:  # noqa: BLE001
        logger.warning(
            "Could not connect to MySQL (%s). Falling back to SQLite at %s",
            exc,
            settings.sqlite_url,
        )
        return create_engine(
            settings.sqlite_url, connect_args={"check_same_thread": False}
        )


engine = _build_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db():
    """FastAPI dependency that yields a DB session and closes it afterwards."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    """Create all tables. Import models before calling this."""
    import models  # noqa: F401  (ensures models are registered on Base)

    Base.metadata.create_all(bind=engine)
