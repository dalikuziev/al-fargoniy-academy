import threading
from datetime import datetime, timezone, timedelta
from typing import Optional, List, Dict
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from sqlalchemy import or_, func

from . import models, schemas

UZB_TZ = timezone(timedelta(hours=5))
_rollover_lock = threading.Lock()


def normalize_course(course: Optional[str]) -> str:
    if not course or course in ("backend", "python"):
        return "backend"
    return course


def utc_now():
    return datetime.now(timezone.utc)


def get_current_uzb_month() -> str:
    """O'zbekiston vaqti (UTC+5) bo'yicha joriy oyni 'YYYY-MM' formatda qaytaradi."""
    return datetime.now(UZB_TZ).strftime("%Y-%m")


# ==========================================
# FILIALLAR (DEPARTMENTS)
# ==========================================
def get_departments(db: Session) -> List[models.Department]:
    return db.query(models.Department).order_by(models.Department.id.asc()).all()


def get_department(db: Session, department_id: int) -> Optional[models.Department]:
    return db.query(models.Department).filter(models.Department.id == department_id).first()


def get_department_by_code(db: Session, code: str) -> Optional[models.Department]:
    return db.query(models.Department).filter(models.Department.code == code).first()


def create_department(db: Session, dept: schemas.DepartmentCreate) -> models.Department:
    db_dept = models.Department(**dept.model_dump())
    db.add(db_dept)
    db.commit()
    db.refresh(db_dept)
    return db_dept


def get_department_groups(db: Session, department_id: int) -> List[str]:
    return ["Dasturlash asoslari", "Telegram bot", "Web site"]


# ==========================================
# O'QUVCHILAR (STUDENTS) - OYLIK KESIMDA
# ==========================================
def _build_student_detail_from_payment(
    p: models.Payment,
    dept_map: Dict[int, str],
) -> schemas.StudentDetailOut:
    student = p.student
    full_name = p.full_name or (student.full_name if student else "Noma'lum")
    phone = p.phone or (student.phone if student else "+998000000000")
    dept_id = p.department_id if p.department_id is not None else (student.department_id if student else 1)
    mod = p.group_time or (student.group_time if student else "Dasturlash asoslari") or "Dasturlash asoslari"
    crs = normalize_course(p.course or (getattr(student, "course", "backend") if student else "backend"))
    active = p.is_active if p.is_active is not None else (student.is_active if student else True)
    created_at = (student.created_at if student else None) or p.created_at or utc_now()

    return schemas.StudentDetailOut(
        id=p.student_id,
        full_name=full_name,
        raw_name=None,
        phone=phone,
        module=mod,
        group_time=mod,
        course=crs,
        department_id=dept_id,
        department_name=dept_map.get(dept_id),
        is_active=active,
        created_at=created_at,
        latest_payment=p,
        payments=[p],
    )


def get_monthly_students(
    db: Session,
    month: Optional[str] = None,
    department_id: Optional[int] = None,
    module: Optional[str] = None,
    group_time: Optional[str] = None,
    search: Optional[str] = None,
    course: str = "backend",
    is_active: Optional[bool] = True,
    skip: int = 0,
    limit: int = 200,
) -> List[schemas.StudentDetailOut]:
    if not month:
        month = get_current_uzb_month()
    norm_course = normalize_course(course)
    ensure_monthly_payments_for_students(db, month, course=norm_course)

    query = db.query(models.Payment).filter(
        models.Payment.month == month,
        models.Payment.course == norm_course,
    )

    if is_active is not None:
        query = query.filter(models.Payment.is_active == is_active)

    if department_id is not None:
        query = query.filter(models.Payment.department_id == department_id)

    mod_filter = module or group_time
    if mod_filter:
        query = query.filter(models.Payment.group_time == mod_filter)

    if search:
        search_pattern = f"%{search.strip()}%"
        query = query.filter(models.Payment.full_name.ilike(search_pattern))

    payments = query.order_by(models.Payment.full_name.asc()).offset(skip).limit(limit).all()

    depts = get_departments(db)
    dept_map = {d.id: d.name for d in depts}

    # 1 o'quvchiga 1 ta yozuv (deduplicate)
    seen_students = set()
    result: List[schemas.StudentDetailOut] = []
    for p in payments:
        if p.student_id in seen_students:
            continue
        seen_students.add(p.student_id)
        result.append(_build_student_detail_from_payment(p, dept_map))
    return result


def get_department_student_counts_for_month(
    db: Session,
    course: str = "backend",
    month: Optional[str] = None,
) -> Dict[int, int]:
    if not month:
        month = get_current_uzb_month()
    norm_course = normalize_course(course)
    ensure_monthly_payments_for_students(db, month, course=norm_course)

    rows = (
        db.query(models.Payment.department_id, func.count(func.distinct(models.Payment.student_id)))
        .filter(
            models.Payment.month == month,
            models.Payment.course == norm_course,
            models.Payment.is_active == True,
        )
        .group_by(models.Payment.department_id)
        .all()
    )
    return {dept_id: count for dept_id, count in rows if dept_id is not None}


def get_students(
    db: Session,
    department_id: Optional[int] = None,
    module: Optional[str] = None,
    group_time: Optional[str] = None,
    search: Optional[str] = None,
    course: str = "backend",
    is_active: Optional[bool] = None,
    skip: int = 0,
    limit: int = 200,
) -> List[models.Student]:
    query = db.query(models.Student)

    if course:
        if course in ("backend", "python"):
            query = query.filter(models.Student.course.in_(["backend", "python"]))
        else:
            query = query.filter(models.Student.course == course)

    if department_id is not None:
        query = query.filter(models.Student.department_id == department_id)

    mod_filter = module or group_time
    if mod_filter:
        query = query.filter(models.Student.group_time == mod_filter)

    if is_active is not None:
        query = query.filter(models.Student.is_active == is_active)

    if search:
        search_pattern = f"%{search.strip()}%"
        query = query.filter(models.Student.full_name.ilike(search_pattern))

    return query.order_by(models.Student.full_name.asc()).offset(skip).limit(limit).all()


def get_student(db: Session, student_id: int) -> Optional[models.Student]:
    return db.query(models.Student).filter(models.Student.id == student_id).first()


def _lock_future_if_editing_past(db: Session, month: str, course: str):
    """Agar o'tgan oyga (masalan Noyabrga) o'zgartirish kiritilayotgan bo'lsa,
    joriy oy (masalan Dekabr) hali shakllanmagan bo'lsa ham oldin shakllantirib qo'yamiz,
    shunda o'tgan oydagi qo'shish/o'chirish/tahrirlash joriy oyga aslo ta'sir qilmaydi."""
    current_month = get_current_uzb_month()
    norm_course = normalize_course(course)
    if month < current_month:
        ensure_monthly_payments_for_students(db, current_month, course=norm_course)


def create_student(db: Session, student_in: schemas.StudentCreate, month: Optional[str] = None) -> models.Student:
    if not month:
        month = get_current_uzb_month()
    mod = student_in.module or student_in.group_time or "Dasturlash asoslari"
    crs = normalize_course(student_in.course)

    # O'tgan oyda qo'shilsa, joriy oyni muzlatib qo'yamiz va shu oyni ham belgilaymiz
    _lock_future_if_editing_past(db, month, crs)
    ensure_monthly_payments_for_students(db, month, course=crs)

    db_student = models.Student(
        department_id=student_in.department_id,
        full_name=student_in.full_name,
        raw_name=None,
        phone=student_in.phone,
        group_time=mod,
        course=crs,
        is_active=student_in.is_active,
    )
    db.add(db_student)
    db.commit()
    db.refresh(db_student)
    return db_student


def update_student(
    db: Session,
    student_id: int,
    student_in: schemas.StudentUpdate,
    month: Optional[str] = None,
) -> Optional[schemas.StudentOut]:
    if not month:
        month = get_current_uzb_month()

    db_student = get_student(db, student_id)
    if not db_student:
        return None

    payment = get_payment_by_student_and_month(db, student_id, month)
    crs = normalize_course(
        (payment.course if payment and payment.course else None)
        or getattr(db_student, "course", "backend")
    )

    _lock_future_if_editing_past(db, month, crs)

    if payment:
        if student_in.full_name is not None:
            payment.full_name = student_in.full_name
        if student_in.phone is not None:
            payment.phone = student_in.phone
        if student_in.department_id is not None:
            payment.department_id = student_in.department_id
        if student_in.module is not None:
            payment.group_time = student_in.module
        elif student_in.group_time is not None:
            payment.group_time = student_in.group_time
        if student_in.course is not None:
            payment.course = normalize_course(student_in.course)
        if student_in.is_active is not None:
            payment.is_active = student_in.is_active

    # Master jadvalni faqat joriy yoki kelgusi oydagi tahrir bo'lsa yangilaymiz
    if month >= get_current_uzb_month():
        if student_in.full_name is not None:
            db_student.full_name = student_in.full_name
        if student_in.phone is not None:
            db_student.phone = student_in.phone
        if student_in.department_id is not None:
            db_student.department_id = student_in.department_id
        if student_in.module is not None:
            db_student.group_time = student_in.module
        elif student_in.group_time is not None:
            db_student.group_time = student_in.group_time
        if student_in.course is not None:
            db_student.course = normalize_course(student_in.course)
        if student_in.is_active is not None:
            db_student.is_active = student_in.is_active

    db.commit()
    db.refresh(db_student)
    if payment:
        db.refresh(payment)
        return schemas.StudentOut(
            id=db_student.id,
            full_name=payment.full_name or db_student.full_name,
            phone=payment.phone or db_student.phone,
            module=payment.group_time or db_student.group_time or "Dasturlash asoslari",
            group_time=payment.group_time or db_student.group_time or "Dasturlash asoslari",
            department_id=payment.department_id if payment.department_id is not None else db_student.department_id,
            course=normalize_course(payment.course or db_student.course),
            raw_name=None,
            is_active=payment.is_active if payment.is_active is not None else db_student.is_active,
            created_at=db_student.created_at,
        )
    return db_student


def delete_student(db: Session, student_id: int, month: Optional[str] = None) -> bool:
    """
    O'quvchini faqat ko'rsatilgan oydan o'chirish!
    Boshqa oylardagi (masalan Noyabrda o'chirilsa Dekabrdagi, yoki Dekabrda o'chirilsa Noyabrdagi)
    yozuvlar daxlsiz saqlanib qoladi.
    """
    if not month:
        month = get_current_uzb_month()

    db_student = get_student(db, student_id)
    if not db_student:
        return False

    payment = get_payment_by_student_and_month(db, student_id, month)
    crs = normalize_course(
        (payment.course if payment and payment.course else None)
        or getattr(db_student, "course", "backend")
    )

    _lock_future_if_editing_past(db, month, crs)
    ensure_monthly_payments_for_students(db, month, course=crs)

    payments_in_month = (
        db.query(models.Payment)
        .filter(models.Payment.student_id == student_id, models.Payment.month == month)
        .all()
    )
    if not payments_in_month:
        return False

    for p in payments_in_month:
        db.delete(p)
    db.flush()

    # Agar boshqa hech qaysi oyda yozuvi qolmagan bo'lsa, asosiy yozuvni ham tozalaymiz
    remaining_count = db.query(models.Payment).filter(models.Payment.student_id == student_id).count()
    if remaining_count == 0:
        db.delete(db_student)

    db.commit()
    return True


# ==========================================
# TO'LOVLAR (PAYMENTS)
# ==========================================
def get_student_payments(db: Session, student_id: int) -> List[models.Payment]:
    return (
        db.query(models.Payment)
        .filter(models.Payment.student_id == student_id)
        .order_by(models.Payment.month.desc())
        .all()
    )


def get_payment(db: Session, payment_id: int) -> Optional[models.Payment]:
    return db.query(models.Payment).filter(models.Payment.id == payment_id).first()


def get_payment_by_student_and_month(db: Session, student_id: int, month: str) -> Optional[models.Payment]:
    return (
        db.query(models.Payment)
        .filter(models.Payment.student_id == student_id, models.Payment.month == month)
        .first()
    )


def create_or_update_payment(db: Session, payment_in: schemas.PaymentCreate) -> models.Payment:
    existing = get_payment_by_student_and_month(db, payment_in.student_id, payment_in.month)
    if existing:
        for field, val in payment_in.model_dump(exclude_unset=True).items():
            setattr(existing, field, val)

        # To'lov qilinmagan bo'lsa hech kimda emas!
        if not existing.is_paid:
            existing.is_taken_by_teacher = False
            existing.is_taken_by_admin = False
            existing.paid_at = None
        else:
            if existing.is_taken_by_teacher:
                existing.is_taken_by_admin = False
            else:
                existing.is_taken_by_admin = True
                existing.is_taken_by_teacher = False
            if not existing.paid_at:
                existing.paid_at = utc_now()

        db.commit()
        db.refresh(existing)
        return existing

    student = get_student(db, payment_in.student_id)
    new_payment = models.Payment(**payment_in.model_dump())
    if student:
        if not new_payment.full_name:
            new_payment.full_name = student.full_name
        if not new_payment.phone:
            new_payment.phone = student.phone
        if new_payment.department_id is None:
            new_payment.department_id = student.department_id
        if not new_payment.group_time:
            new_payment.group_time = student.group_time or "Dasturlash asoslari"
        if not new_payment.course:
            new_payment.course = normalize_course(getattr(student, "course", "backend"))
        if new_payment.is_active is None:
            new_payment.is_active = student.is_active

    if not new_payment.is_paid:
        new_payment.is_taken_by_teacher = False
        new_payment.is_taken_by_admin = False
        new_payment.paid_at = None
    else:
        if new_payment.is_taken_by_teacher:
            new_payment.is_taken_by_admin = False
        else:
            new_payment.is_taken_by_admin = True
            new_payment.is_taken_by_teacher = False
        if not new_payment.paid_at:
            new_payment.paid_at = utc_now()

    db.add(new_payment)
    db.commit()
    db.refresh(new_payment)
    return new_payment


def toggle_payment_status(
    db: Session,
    payment_id: int,
    toggle_data: schemas.PaymentToggleStatus
) -> Optional[models.Payment]:
    """
    To'lov holatini o'zgartirish.
    To'lov qilmagan bo'lsa adminda ham domlada ham bo'lmaydi!
    To'lov qilsa kimdaligini ko'rsatish majburiy (default: admin).
    """
    payment = get_payment(db, payment_id)
    if not payment:
        return None

    if toggle_data.amount is not None:
        payment.amount = toggle_data.amount

    if toggle_data.is_paid is not None:
        payment.is_paid = toggle_data.is_paid
        payment.paid_at = utc_now() if payment.is_paid else None

    if not payment.is_paid:
        # To'lov qilinmagan bo'lsa hech kimda emas!
        payment.is_taken_by_teacher = False
        payment.is_taken_by_admin = False
    else:
        # To'lov qilingan bo'lsa, kimdaligi majburiy (default: admin)
        if toggle_data.recipient is not None:
            if toggle_data.recipient == "domla":
                payment.is_taken_by_teacher = True
                payment.is_taken_by_admin = False
            else:
                payment.is_taken_by_teacher = False
                payment.is_taken_by_admin = True
        elif toggle_data.is_taken_by_teacher is not None:
            payment.is_taken_by_teacher = toggle_data.is_taken_by_teacher
            payment.is_taken_by_admin = not toggle_data.is_taken_by_teacher
        elif toggle_data.is_taken_by_admin is not None:
            payment.is_taken_by_admin = toggle_data.is_taken_by_admin
            payment.is_taken_by_teacher = not toggle_data.is_taken_by_admin
        else:
            if not payment.is_taken_by_teacher and not payment.is_taken_by_admin:
                payment.is_taken_by_admin = True

    if toggle_data.comment is not None:
        payment.comment = toggle_data.comment

    db.commit()
    db.refresh(payment)
    return payment


def update_payment(db: Session, payment_id: int, payment_in: schemas.PaymentUpdate) -> Optional[models.Payment]:
    payment = get_payment(db, payment_id)
    if not payment:
        return None

    update_data = payment_in.model_dump(exclude_unset=True)
    for field, val in update_data.items():
        setattr(payment, field, val)

    if not payment.is_paid:
        payment.is_taken_by_teacher = False
        payment.is_taken_by_admin = False
        payment.paid_at = None
    else:
        if payment_in.recipient:
            if payment_in.recipient == "domla":
                payment.is_taken_by_teacher = True
                payment.is_taken_by_admin = False
            else:
                payment.is_taken_by_teacher = False
                payment.is_taken_by_admin = True
        elif not payment.is_taken_by_teacher and not payment.is_taken_by_admin:
            payment.is_taken_by_admin = True

        if not payment.paid_at:
            payment.paid_at = utc_now()

    db.commit()
    db.refresh(payment)
    return payment


def ensure_monthly_payments_for_students(db: Session, month: str, course: Optional[str] = "backend"):
    """
    Tanlangan oy hali shakllanmagan bo'lsa, undan oldingi eng oxirgi oydagi faol
    o'quvchilarni (to'lov narxi va o'sha oydagi ma'lumotlari bilan) avtomatik ko'chiradi.
    Oy allaqachon shakllangan bo'lsa (MonthRollover mavjud bo'lsa), o'sha oyda o'chirilgan
    yoki o'zgartirilgan o'quvchilarni qayta tiklamaydi — har bir oy mustaqil saqlanadi!
    """
    norm_course = normalize_course(course)
    # Reading a month must never create or delete payment records for viewers.
    if not db.info.get("can_edit", False):
        return
    with _rollover_lock:
        # 1. Shu oyda bitta o'quvchida dublikat to'lovlar bo'lsa tozalaymiz
        month_payments = (
            db.query(models.Payment)
            .filter(models.Payment.month == month, models.Payment.course == norm_course)
            .order_by(models.Payment.id.desc())
            .all()
        )
        by_student: Dict[int, List[models.Payment]] = {}
        for p in month_payments:
            by_student.setdefault(p.student_id, []).append(p)

        cleaned = False
        for sid, plist in by_student.items():
            if len(plist) > 1:
                keep = next((p for p in plist if p.is_paid), plist[0])
                for p in plist:
                    if p.id != keep.id:
                        db.delete(p)
                cleaned = True
        if cleaned:
            db.commit()

        # 2. Ushbu (course, month) allaqachon shakllanganmi?
        existing_rollover = (
            db.query(models.MonthRollover)
            .filter(models.MonthRollover.course == norm_course, models.MonthRollover.month == month)
            .first()
        )
        if existing_rollover:
            return

        # 3. Oldingi eng oxirgi shakllangan oyni topamiz (faqat month < target_month!)
        prev_rollover = (
            db.query(models.MonthRollover)
            .filter(models.MonthRollover.course == norm_course, models.MonthRollover.month < month)
            .order_by(models.MonthRollover.month.desc())
            .first()
        )
        if prev_rollover:
            source_month = prev_rollover.month
        else:
            fallback = (
                db.query(models.Payment.month)
                .filter(models.Payment.course == norm_course, models.Payment.month < month)
                .order_by(models.Payment.month.desc())
                .first()
            )
            source_month = fallback[0] if fallback else None

        existing_sids = set(by_student.keys())

        if source_month:
            prev_payments = (
                db.query(models.Payment)
                .filter(
                    models.Payment.course == norm_course,
                    models.Payment.month == source_month,
                    models.Payment.is_active == True,
                )
                .all()
            )
            for prev_p in prev_payments:
                if prev_p.student_id in existing_sids:
                    continue
                carry_amount = prev_p.amount if prev_p.amount is not None else 300000.0
                new_p = models.Payment(
                    student_id=prev_p.student_id,
                    month=month,
                    amount=carry_amount,
                    is_paid=False,
                    is_taken_by_teacher=False,
                    is_taken_by_admin=False,
                    comment=None,
                    paid_at=None,
                    full_name=prev_p.full_name,
                    phone=prev_p.phone,
                    department_id=prev_p.department_id,
                    group_time=prev_p.group_time,
                    course=norm_course,
                    is_active=True,
                )
                db.add(new_p)
                existing_sids.add(prev_p.student_id)

        db.add(models.MonthRollover(course=norm_course, month=month))
        try:
            db.commit()
        except IntegrityError:
            db.rollback()


def get_payment_summary(
    db: Session,
    month: Optional[str] = None,
    department_id: Optional[int] = None,
    course: str = "backend",
) -> dict:
    if not month:
        month = get_current_uzb_month()
    norm_course = normalize_course(course)
    ensure_monthly_payments_for_students(db, month, course=norm_course)

    payments_query = db.query(models.Payment).filter(
        models.Payment.course == norm_course,
        models.Payment.month == month,
        models.Payment.is_active == True,
    )
    if department_id is not None:
        payments_query = payments_query.filter(models.Payment.department_id == department_id)

    payments = payments_query.all()

    # 1 o'quvchiga 1 ta to'lov (deduplicate)
    student_payment_map = {}
    for p in payments:
        if p.student_id not in student_payment_map or p.is_paid:
            student_payment_map[p.student_id] = p

    unique_payments = list(student_payment_map.values())
    total_students = len(unique_payments)

    if total_students == 0:
        return {
            "month": month,
            "course": norm_course,
            "department_id": department_id,
            "total_students": 0,
            "paid_count": 0,
            "unpaid_count": 0,
            "taken_by_teacher_count": 0,
            "taken_by_admin_count": 0,
            "total_expected_sum": 0.0,
            "total_collected_sum": 0.0,
            "collection_percentage": 0.0,
        }

    paid_count = sum(1 for p in unique_payments if p.is_paid)
    unpaid_count = total_students - paid_count
    taken_by_teacher_count = sum(1 for p in unique_payments if p.is_paid and p.is_taken_by_teacher)
    taken_by_admin_count = sum(1 for p in unique_payments if p.is_paid and p.is_taken_by_admin)

    total_expected_sum = sum(p.amount for p in unique_payments)
    total_collected_sum = sum(p.amount for p in unique_payments if p.is_paid)
    percentage = (total_collected_sum / total_expected_sum * 100) if total_expected_sum > 0 else 0.0

    return {
        "month": month,
        "course": norm_course,
        "department_id": department_id,
        "total_students": total_students,
        "paid_count": paid_count,
        "unpaid_count": unpaid_count,
        "taken_by_teacher_count": taken_by_teacher_count,
        "taken_by_admin_count": taken_by_admin_count,
        "total_expected_sum": total_expected_sum,
        "total_collected_sum": total_collected_sum,
        "collection_percentage": round(percentage, 1),
    }
