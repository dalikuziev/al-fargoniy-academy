from typing import Optional
from fastapi import APIRouter, HTTPException, Request, status
from pydantic import BaseModel
from ..logger import logger

router = APIRouter(prefix="/auth", tags=["Autentifikatsiya"])


class LoginRequest(BaseModel):
    username: str
    password: str


class LoginResponse(BaseModel):
    token: str
    username: str
    role: str
    name: str
    can_edit: bool = True
    allowed_course: Optional[str] = None
    forbidden_course: Optional[str] = None
    allowed_department_id: Optional[int] = None


def verify_write_permission(request: Request) -> Optional[dict]:
    """
    O'quvchi qo'shish, tahrirlash, o'chirish va to'lovni o'zgartirish huquqini tekshirish.
    - viewer: 403 Forbidden
    - uchkoprik: {'forbidden_course': 'python', 'allowed_department_id': 2, 'dept_name': "Uchko'prik"}
    - yangiqorgon: {'forbidden_course': 'python', 'allowed_department_id': 1, 'dept_name': "Yangiqo'rg'on"}
    - dalikuziev: None (cheklovsiz)
    """
    auth_header = request.headers.get("authorization", "")
    if "token_admin_viewer_session" in auth_header:
        logger.warning(f"AUDIT | Ruxsatsiz o'zgartirish urinishi (Read-Only foydalanuvchi) | IP={request.client.host if request.client else 'unknown'}")
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Siz faqat ko'rish rejimidasiz. Ma'lumotlarni o'zgartirish huquqi yo'q!",
        )
    if "token_uchkoprik_session" in auth_header:
        return {"forbidden_course": "backend", "allowed_department_id": 2, "dept_name": "Uchko'prik"}
    if "token_yangiqorgon_session" in auth_header:
        return {"forbidden_course": "backend", "allowed_department_id": 1, "dept_name": "Yangiqo'rg'on"}
    if "token_bogdod_session" in auth_header:
        return {"forbidden_course": "backend", "allowed_department_id": 3, "dept_name": "Bog'dod"}
    return None


def check_course_write_access(
    auth_scope: Optional[dict],
    target_course: Optional[str],
    target_department_id: Optional[int] = None,
):
    """Foydalanuvchining tanlangan kurs va filialda o'zgartirish kiritish huquqini tekshirish."""
    if not auth_scope:
        return
    course_val = target_course or "backend"
    if course_val == "python":
        course_val = "backend"
    forbidden_course = auth_scope.get("forbidden_course")
    allowed_course = auth_scope.get("allowed_course")
    allowed_dept_id = auth_scope.get("allowed_department_id")
    dept_name = auth_scope.get("dept_name", "o'z filialingiz")

    if forbidden_course and (course_val == forbidden_course or (forbidden_course == "backend" and course_val in ("backend", "python"))):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Siz {forbidden_course.capitalize()} bo'limida faqat ko'rish rejimidasiz. O'zgartirish huquqi yo'q!",
        )
    if allowed_course and course_val != allowed_course:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Siz faqat {allowed_course.capitalize()} bo'limida o'zgartirish kirita olasiz!",
        )
    if allowed_dept_id is not None and target_department_id is not None and int(target_department_id) != int(allowed_dept_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Siz faqat {dept_name} filiali o'quvchilarini qo'shishingiz va o'zgartirishingiz mumkin!",
        )


@router.post("/login", response_model=LoginResponse)
def login(creds: LoginRequest, request: Request):
    username = creds.username.strip()
    password = creds.password
    client_ip = request.client.host if request.client else "unknown"

    # 1. Bosh Administrator (To'liq huquqli boshqaruvchi): dalikuziev / Dyrbk41Aiuie)
    if username.lower() == "dalikuziev" and password == "Dyrbk41Aiuie)":
        logger.info(f"AUDIT | Bosh Administrator tizimga kirdi | user='{username}' | IP={client_ip}")
        return {
            "token": "token_dalikuziev_secure_session",
            "username": "dalikuziev",
            "role": "admin",
            "can_edit": True,
            "allowed_course": None,
            "forbidden_course": None,
            "allowed_department_id": None,
            "name": "Diyorbek Aliqo'ziyev",
        }

    # 2. Uchko'prik filiali admini (Backenddan tashqari hamma fanda faqat Uchko'prik filialiga ruxsat): uchkoprik / uch909090
    if username.lower() == "uchkoprik" and password == "uch909090":
        logger.info(f"AUDIT | Uchko'prik filiali admini tizimga kirdi | user='{username}' | IP={client_ip}")
        return {
            "token": "token_uchkoprik_session",
            "username": "uchkoprik",
            "role": "editor",
            "can_edit": True,
            "allowed_course": None,
            "forbidden_course": "backend",
            "allowed_department_id": 2,
            "name": "Uchko'prik",
        }

    # 3. Yangiqo'rg'on filiali admini (Backenddan tashqari hamma fanda faqat Yangiqo'rg'on filialiga ruxsat): yangiqorgon / yan909090
    if username.lower() == "yangiqorgon" and password == "yan909090":
        logger.info(f"AUDIT | Yangiqo'rg'on filiali admini tizimga kirdi | user='{username}' | IP={client_ip}")
        return {
            "token": "token_yangiqorgon_session",
            "username": "yangiqorgon",
            "role": "editor",
            "can_edit": True,
            "allowed_course": None,
            "forbidden_course": "backend",
            "allowed_department_id": 1,
            "name": "Yangiqo'rg'on",
        }

    # 4. Bog'dod filiali admini (Backenddan tashqari hamma fanda faqat Bog'dod filialiga ruxsat): bogdod / bog909090
    if username.lower() == "bogdod" and password == "bog909090":
        logger.info(f"AUDIT | Bog'dod filiali admini tizimga kirdi | user='{username}' | IP={client_ip}")
        return {
            "token": "token_bogdod_session",
            "username": "bogdod",
            "role": "editor",
            "can_edit": True,
            "allowed_course": None,
            "forbidden_course": "backend",
            "allowed_department_id": 3,
            "name": "Bog'dod",
        }

    logger.warning(f"AUDIT | Muvaffaqiyatsiz kirish urinishi | user='{username}' | IP={client_ip}")
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Login yoki parol noto'g'ri!",
    )
