from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ..database import get_db
from .. import crud, schemas
from ..logger import logger
from .auth import verify_write_permission, check_course_write_access

router = APIRouter(prefix="/students", tags=["O'quvchilar (Students)"])


@router.get("", response_model=List[schemas.StudentDetailOut])
def list_students(
    department_id: Optional[int] = Query(None, description="Filial ID bo'yicha filter"),
    module: Optional[str] = Query(None, description="Modul bo'yicha filter (Dasturlash asoslari, Telegram bot, Web site)"),
    group_time: Optional[str] = Query(None, description="Eski moslik"),
    search: Optional[str] = Query(None, description="Ism yoki telefon qidirish"),
    course: str = Query("backend", description="Kurs/Fan (backend, frontend, matematika, ...)"),
    month: Optional[str] = Query(None, description="Ko'rsatiladigan to'lov oyi"),
    skip: int = Query(0, ge=0),
    limit: int = Query(200, ge=1, le=500),
    db: Session = Depends(get_db),
):
    if not month:
        month = crud.get_current_uzb_month()
    return crud.get_monthly_students(
        db,
        month=month,
        department_id=department_id,
        module=module,
        group_time=group_time,
        search=search,
        course=course,
        skip=skip,
        limit=limit,
    )


@router.get("/{student_id}", response_model=schemas.StudentDetailOut)
def get_student(
    student_id: int,
    month: Optional[str] = Query(None, description="To'lov oyi"),
    db: Session = Depends(get_db),
):
    if not month:
        month = crud.get_current_uzb_month()
    student = crud.get_student(db, student_id)
    if not student:
        raise HTTPException(status_code=404, detail="O'quvchi topilmadi")

    latest_payment = crud.get_payment_by_student_and_month(db, student.id, month)
    if latest_payment:
        dept_name = None
        dept_id = latest_payment.department_id if latest_payment.department_id is not None else student.department_id
        dept = crud.get_department(db, dept_id)
        if dept:
            dept_name = dept.name
        mod = latest_payment.group_time or student.group_time or "Dasturlash asoslari"
        return schemas.StudentDetailOut(
            id=student.id,
            full_name=latest_payment.full_name or student.full_name,
            raw_name=None,
            phone=latest_payment.phone or student.phone,
            module=mod,
            group_time=mod,
            course=crud.normalize_course(latest_payment.course or getattr(student, "course", "backend")),
            department_id=dept_id,
            department_name=dept_name,
            is_active=latest_payment.is_active if latest_payment.is_active is not None else student.is_active,
            created_at=student.created_at,
            latest_payment=latest_payment,
            payments=student.payments,
        )

    return schemas.StudentDetailOut(
        id=student.id,
        full_name=student.full_name,
        raw_name=None,
        phone=student.phone,
        module=student.group_time or "Dasturlash asoslari",
        group_time=student.group_time or "Dasturlash asoslari",
        course=crud.normalize_course(getattr(student, "course", "backend")),
        department_id=student.department_id,
        department_name=student.department.name if student.department else None,
        is_active=student.is_active,
        created_at=student.created_at,
        latest_payment=None,
        payments=student.payments,
    )


@router.post("", response_model=schemas.StudentDetailOut, status_code=status.HTTP_201_CREATED)
def create_student(
    student_in: schemas.StudentCreate,
    month: Optional[str] = Query(None, description="To'lov oyi"),
    course: Optional[str] = Query(None, description="Kurs (backend, frontend, matematika, ...)"),
    db: Session = Depends(get_db),
    auth_scope: Optional[dict] = Depends(verify_write_permission),
):
    if not month:
        month = crud.get_current_uzb_month()
    if course and not student_in.course:
        student_in.course = course
    check_course_write_access(auth_scope, student_in.course, student_in.department_id)
    dept = crud.get_department(db, student_in.department_id)
    if not dept:
        raise HTTPException(status_code=400, detail="Bunday filial mavjud emas")

    student = crud.create_student(db, student_in, month=month)
    logger.info(f"AUDIT | Yangi o'quvchi qo'shildi: id={student.id}, oy='{month}', ism='{student.full_name}', kurs='{student.course}', filial={student.department_id}, summa={student_in.amount}")

    # To'lov summasi bilan faqat tanlangan oy yozuvini kiritamiz (To'lanmagan, hech kimda emas)
    initial_payment = crud.create_or_update_payment(
        db,
        schemas.PaymentCreate(
            student_id=student.id,
            month=month,
            amount=student_in.amount if student_in.amount is not None else 300000.0,
            is_paid=False,
            is_taken_by_teacher=False,
            is_taken_by_admin=False,
            comment=None,
        ),
    )

    return schemas.StudentDetailOut(
        id=student.id,
        full_name=student.full_name,
        raw_name=None,
        phone=student.phone,
        module=student.group_time or "Dasturlash asoslari",
        group_time=student.group_time or "Dasturlash asoslari",
        course=getattr(student, "course", "backend") or "backend",
        department_id=student.department_id,
        department_name=dept.name,
        is_active=student.is_active,
        created_at=student.created_at,
        latest_payment=initial_payment,
        payments=[initial_payment],
    )


@router.put("/{student_id}", response_model=schemas.StudentOut)
def update_student(
    student_id: int,
    student_in: schemas.StudentUpdate,
    month: Optional[str] = Query(None, description="Qaysi oydagi ma'lumotni tahrirlash"),
    db: Session = Depends(get_db),
    auth_scope: Optional[dict] = Depends(verify_write_permission),
):
    if not month:
        month = crud.get_current_uzb_month()
    existing = crud.get_student(db, student_id)
    if not existing:
        raise HTTPException(status_code=404, detail="O'quvchi topilmadi")

    month_payment = crud.get_payment_by_student_and_month(db, student_id, month)
    target_course = (month_payment.course if month_payment and month_payment.course else None) or getattr(existing, "course", "backend")
    target_dept_id = (month_payment.department_id if month_payment and month_payment.department_id is not None else None) or existing.department_id

    check_course_write_access(auth_scope, target_course, target_dept_id)
    if student_in.department_id is not None:
        check_course_write_access(auth_scope, target_course, student_in.department_id)
    student = crud.update_student(db, student_id, student_in, month=month)
    logger.info(f"AUDIT | O'quvchi tahrirlandi: id={student_id}, oy='{month}', ism='{student.full_name}'")
    return student


@router.delete("/{student_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_student(
    student_id: int,
    month: Optional[str] = Query(None, description="O'quvchini qaysi oydan o'chirish"),
    db: Session = Depends(get_db),
    auth_scope: Optional[dict] = Depends(verify_write_permission),
):
    if not month:
        month = crud.get_current_uzb_month()
    existing = crud.get_student(db, student_id)
    if not existing:
        raise HTTPException(status_code=404, detail="O'quvchi topilmadi")

    month_payment = crud.get_payment_by_student_and_month(db, student_id, month)
    target_course = (month_payment.course if month_payment and month_payment.course else None) or getattr(existing, "course", "backend")
    target_dept_id = (month_payment.department_id if month_payment and month_payment.department_id is not None else None) or existing.department_id

    check_course_write_access(auth_scope, target_course, target_dept_id)
    deleted = crud.delete_student(db, student_id, month=month)
    if not deleted:
        raise HTTPException(status_code=404, detail="Ushbu oyda o'quvchi topilmadi")
    logger.warning(f"AUDIT | O'quvchi o'chirildi: id={student_id}, oy='{month}'")
    return None
