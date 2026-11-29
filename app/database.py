import os
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

from .config import DATABASE_URL
from .logger import logger

Base = declarative_base()

# Ulanish parametrlarini belgilash
if DATABASE_URL.startswith("postgresql"):
    engine_args = {
        "pool_size": 10,
        "max_overflow": 20,
        "pool_pre_ping": True,
    }
else:
    engine_args = {
        "connect_args": {"check_same_thread": False}
    }

try:
    engine = create_engine(DATABASE_URL, **engine_args)
    # Sinov ulanishi
    with engine.connect() as conn:
        pass
    db_target = DATABASE_URL.split('@')[-1] if '@' in DATABASE_URL else DATABASE_URL
    logger.info(f"Ma'lumotlar bazasiga muvaffaqiyatli ulandi: {db_target}")
except Exception as e:
    # Agar PostgreSQL server lokalda ishlamayotgan bo'lsa (serverga deploy qilinganda Docker bilan ishlaydi)
    if DATABASE_URL.startswith("postgresql"):
        logger.warning(f"PostgreSQL ga ulanib bo'lmadi ({e}). Lokal sinov uchun SQLite rejimiga o'tildi.")
        FALLBACK_URL = "sqlite:///./data/academy.db"
        engine = create_engine(FALLBACK_URL, connect_args={"check_same_thread": False})
    else:
        logger.error(f"Ma'lumotlar bazasiga ulanishda xatolik: {e}")
        raise e

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def ensure_database_schema(eng):
    """
    Ma'lumotlar bazasida yangi ustunlar (masalan: course) mavjudligini tekshirish
    va kerak bo'lsa xavfsiz qo'shish (Auto-migration).
    """
    from sqlalchemy import text
    try:
        with eng.connect() as conn:
            try:
                conn.execute(text("SELECT course FROM students LIMIT 1"))
                conn.execute(text("UPDATE students SET course = 'backend' WHERE course = 'python' OR course IS NULL"))
                conn.commit()
            except Exception:
                try:
                    conn.rollback()
                except Exception:
                    pass
                try:
                    conn.execute(text("ALTER TABLE students ADD COLUMN course VARCHAR(50) DEFAULT 'backend'"))
                    conn.commit()
                    logger.info("Auto-migration: 'students' jadvaliga 'course' ustuni muvaffaqiyatli qo'shildi.")
                except Exception as exc:
                    logger.warning(f"Auto-migration xatoligi: {exc}")
    except Exception as e:
        logger.warning(f"Schema tekshirishda xatolik: {e}")


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# Dastur ishga tushganda yoki modul yuklanganda sxemani darhol tekshirish
ensure_database_schema(engine)
