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
    Ma'lumotlar bazasida yangi ustunlar va jadvallar mavjudligini tekshirish
    hamda mavjud yozuvlarni xavfsiz migratsiya qilish (Auto-migration).
    """
    from sqlalchemy import text
    try:
        is_pg = eng.dialect.name == "postgresql"
        with eng.connect() as conn:
            # 1. students.course ustuni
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
                    logger.warning(f"Auto-migration xatoligi (students.course): {exc}")

            # 2. payments jadvaliga oylik snapshot ustunlarini qo'shish
            payment_columns = [
                ("full_name", "VARCHAR(150)"),
                ("phone", "VARCHAR(50)"),
                ("department_id", "INTEGER"),
                ("group_time", "VARCHAR(50)"),
                ("course", "VARCHAR(50)"),
                ("is_active", "BOOLEAN DEFAULT TRUE" if is_pg else "BOOLEAN DEFAULT 1"),
            ]
            added_payment_cols = False
            for col_name, col_type in payment_columns:
                try:
                    conn.execute(text(f"SELECT {col_name} FROM payments LIMIT 1"))
                except Exception:
                    try:
                        conn.rollback()
                    except Exception:
                        pass
                    try:
                        conn.execute(text(f"ALTER TABLE payments ADD COLUMN {col_name} {col_type}"))
                        conn.commit()
                        added_payment_cols = True
                        logger.info(f"Auto-migration: 'payments' jadvaliga '{col_name}' ustuni qo'shildi.")
                    except Exception as exc:
                        logger.warning(f"Auto-migration xatoligi (payments.{col_name}): {exc}")

            # 3. Mavjud payments qatorlarini students ma'lumotlari bilan to'ldirish (faqat bo'sh bo'lsa)
            try:
                if is_pg:
                    conn.execute(text("""
                        UPDATE payments p
                        SET full_name = COALESCE(p.full_name, s.full_name),
                            phone = COALESCE(p.phone, s.phone),
                            department_id = COALESCE(p.department_id, s.department_id),
                            group_time = COALESCE(p.group_time, s.group_time),
                            course = COALESCE(NULLIF(p.course, 'python'), CASE WHEN s.course = 'python' OR s.course IS NULL THEN 'backend' ELSE s.course END),
                            is_active = COALESCE(p.is_active, s.is_active, TRUE)
                        FROM students s
                        WHERE p.student_id = s.id
                          AND (p.full_name IS NULL OR p.department_id IS NULL OR p.course IS NULL OR p.course = 'python')
                    """))
                else:
                    conn.execute(text("""
                        UPDATE payments
                        SET full_name = COALESCE(full_name, (SELECT s.full_name FROM students s WHERE s.id = payments.student_id)),
                            phone = COALESCE(phone, (SELECT s.phone FROM students s WHERE s.id = payments.student_id)),
                            department_id = COALESCE(department_id, (SELECT s.department_id FROM students s WHERE s.id = payments.student_id)),
                            group_time = COALESCE(group_time, (SELECT s.group_time FROM students s WHERE s.id = payments.student_id)),
                            course = COALESCE(
                                CASE WHEN course = 'python' THEN 'backend' ELSE course END,
                                (SELECT CASE WHEN s.course = 'python' OR s.course IS NULL THEN 'backend' ELSE s.course END FROM students s WHERE s.id = payments.student_id)
                            ),
                            is_active = COALESCE(is_active, (SELECT s.is_active FROM students s WHERE s.id = payments.student_id), 1)
                        WHERE full_name IS NULL OR department_id IS NULL OR course IS NULL OR course = 'python'
                    """))
                conn.commit()
            except Exception as exc:
                try:
                    conn.rollback()
                except Exception:
                    pass
                logger.warning(f"Payments snapshot backfill xatoligi (jadvallar hali yaratilmagan bo'lishi mumkin): {exc}")

            # 4. month_rollovers jadvalini yaratish va mavjud oylarni belgilash
            try:
                if is_pg:
                    conn.execute(text("""
                        CREATE TABLE IF NOT EXISTS month_rollovers (
                            id SERIAL PRIMARY KEY,
                            course VARCHAR(50) NOT NULL,
                            month VARCHAR(20) NOT NULL,
                            created_at TIMESTAMP,
                            CONSTRAINT uq_month_rollover_course_month UNIQUE (course, month)
                        )
                    """))
                else:
                    conn.execute(text("""
                        CREATE TABLE IF NOT EXISTS month_rollovers (
                            id INTEGER PRIMARY KEY AUTOINCREMENT,
                            course VARCHAR(50) NOT NULL,
                            month VARCHAR(20) NOT NULL,
                            created_at DATETIME,
                            CONSTRAINT uq_month_rollover_course_month UNIQUE (course, month)
                        )
                    """))
                conn.commit()

                # Mavjud payments dagi (course, month) juftliklarini month_rollovers ga kiritish
                if is_pg:
                    conn.execute(text("""
                        INSERT INTO month_rollovers (course, month, created_at)
                        SELECT DISTINCT COALESCE(NULLIF(course, 'python'), 'backend'), month, NOW()
                        FROM payments
                        WHERE month IS NOT NULL
                        ON CONFLICT (course, month) DO NOTHING
                    """))
                else:
                    conn.execute(text("""
                        INSERT OR IGNORE INTO month_rollovers (course, month, created_at)
                        SELECT DISTINCT COALESCE(CASE WHEN course = 'python' THEN 'backend' ELSE course END, 'backend'), month, CURRENT_TIMESTAMP
                        FROM payments
                        WHERE month IS NOT NULL
                    """))
                conn.commit()
            except Exception as exc:
                try:
                    conn.rollback()
                except Exception:
                    pass
                logger.warning(f"month_rollovers auto-migration xatoligi: {exc}")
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
