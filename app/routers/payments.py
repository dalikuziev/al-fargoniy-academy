from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ..database import get_db
from .. import crud, schemas
from ..logger import logger
from .auth import verify_write_permission, check_course_write_access

router = APIRouter(prefix="/payments", tags=["Oylik To'lovlar (Payments)"])


@router.patch("/{payment_id}/toggle", response_model=schemas.PaymentOut)
def toggle_payment_status(
    payment_id: int,
    toggle_data: schemas.PaymentToggleStatus,
    db: Session = Depends(get_db),
    auth_scope: Optional[dict] = Depends(verify_write_permission),
):
    existing_pay = crud.get_payment(db, payment_id)
    if not existing_pay:
        raise HTTPException(status_code=404, detail="To'lov yozuvi topilmadi")
    if existing_pay.student or existing_pay.course:
        check_course_write_access(
            auth_scope,
            existing_pay.course or getattr(existing_pay.student, "course", "backend"),
            existing_pay.department_id if existing_pay.department_id is not None else existing_pay.student.department_id,
        )
    payment = crud.toggle_payment_status(db, payment_id, toggle_data)
    logger.info(f"AUDIT | To'lov o'zgartirildi: to'lov_id={payment_id}, to'landi={payment.is_paid}, domla={payment.is_taken_by_teacher}, admin={payment.is_taken_by_admin}")
    return payment


@router.post("/quick-toggle/{student_id}", response_model=schemas.PaymentOut)
def quick_toggle_student_payment(
    student_id: int,
    month: Optional[str] = Query(None, description="To'lov oyi"),
    recipient: Optional[str] = Query("admin", description="Kim oldi: 'admin' yoki 'domla'"),
    amount: Optional[float] = Query(None, description="To'lov summasi"),
    db: Session = Depends(get_db),
    auth_scope: Optional[dict] = Depends(verify_write_permission),
):
    if not month:
        month = crud.get_current_uzb_month()
    """
    To'lov holatini almashtirish:
    - Agar to'langan bo'lsa -> to'lanmadi qilinadi, adminda ham domlada ham bo'lmaydi.
    - Agar to'lanmagan bo'lsa -> to'landi qilinadi, kimdaligi majburiy (default: admin).
    """
    student = crud.get_student(db, student_id)
    if not student:
        raise HTTPException(status_code=404, detail="O'quvchi topilmadi")
    payment = crud.get_payment_by_student_and_month(db, student_id, month)
    target_course = (payment.course if payment and payment.course else None) or getattr(student, "course", "backend")
    target_dept = (payment.department_id if payment and payment.department_id is not None else None) or student.department_id
    check_course_write_access(auth_scope, target_course, target_dept)

    if not payment:
        payment = crud.create_or_update_payment(
            db,
            schemas.PaymentCreate(
                student_id=student_id,
                month=month,
                amount=amount if amount is not None else 300000.0,
                is_paid=True,
                is_taken_by_teacher=recipient == "domla",
                is_taken_by_admin=recipient != "domla",
                comment=None,
            ),
        )
    else:
        new_paid_status = not payment.is_paid
        toggle_data = schemas.PaymentToggleStatus(
            is_paid=new_paid_status,
            recipient="domla" if recipient == "domla" else "admin",
            amount=amount if amount is not None else payment.amount,
        )
        payment = crud.toggle_payment_status(db, payment.id, toggle_data)

    logger.info(f"AUDIT | Tezkor to'lov o'zgartirildi: o'quvchi='{student.full_name}' (id={student_id}), oy={month}, to'landi={payment.is_paid}, summa={payment.amount}")
    return payment


@router.patch("/{payment_id}", response_model=schemas.PaymentOut)
def update_payment(
    payment_id: int,
    payment_in: schemas.PaymentUpdate,
    db: Session = Depends(get_db),
    auth_scope: Optional[dict] = Depends(verify_write_permission),
):
    existing_pay = crud.get_payment(db, payment_id)
    if not existing_pay:
        raise HTTPException(status_code=404, detail="To'lov yozuvi topilmadi")
    if existing_pay.student or existing_pay.course:
        check_course_write_access(
            auth_scope,
            existing_pay.course or getattr(existing_pay.student, "course", "backend"),
            existing_pay.department_id if existing_pay.department_id is not None else existing_pay.student.department_id,
        )
    payment = crud.update_payment(db, payment_id, payment_in)
    return payment


@router.post("/record", response_model=schemas.PaymentOut, status_code=status.HTTP_201_CREATED)
def record_payment(
    payment_in: schemas.PaymentCreate,
    db: Session = Depends(get_db),
    auth_scope: Optional[dict] = Depends(verify_write_permission),
):
    student = crud.get_student(db, payment_in.student_id)
    if not student:
        raise HTTPException(status_code=404, detail="O'quvchi topilmadi")
    check_course_write_access(auth_scope, getattr(student, "course", "backend"), student.department_id)
    return crud.create_or_update_payment(db, payment_in)


@router.get("/student/{student_id}", response_model=List[schemas.PaymentOut])
def list_student_payments(student_id: int, db: Session = Depends(get_db)):
    student = crud.get_student(db, student_id)
    if not student:
        raise HTTPException(status_code=404, detail="O'quvchi topilmadi")
    return crud.get_student_payments(db, student_id)


@router.get("/summary", response_model=schemas.PaymentSummaryOut)
def get_payment_summary(
    month: Optional[str] = Query(None, description="To'lov oyi"),
    course: str = Query("backend", description="Kurs/Fan (backend, frontend, matematika, ...)"),
    department_id: Optional[int] = Query(None, description="Filial ID bo'yicha filter"),
    db: Session = Depends(get_db),
):
    if not month:
        month = crud.get_current_uzb_month()
    return crud.get_payment_summary(db, month=month, department_id=department_id, course=course)
