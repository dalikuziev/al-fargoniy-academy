import secrets
import time
from threading import Lock

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, SecretStr

from ..accounts import ACCOUNTS, verify_password
from ..database import get_db

router = APIRouter(prefix="/auth", tags=["Autentifikatsiya"])
bearer = HTTPBearer(auto_error=False)
SESSION_TTL = 8 * 60 * 60
_sessions = {}
_lock = Lock()


class LoginRequest(BaseModel):
    username: str
    password: SecretStr


def profile(username: str):
    name, role = ACCOUNTS[username]
    return dict(username=username, name=name, role=role, can_edit=role == "admin")


@router.post("/login")
def login(creds: LoginRequest):
    username = creds.username.strip().lower()
    if not verify_password(username, creds.password.get_secret_value()):
        raise HTTPException(401, "Login yoki parol noto'g'ri!")
    token = secrets.token_urlsafe(32)
    now = time.monotonic()
    with _lock:
        for key, (_, expiry) in list(_sessions.items()):
            if expiry <= now:
                del _sessions[key]
        _sessions[token] = (username, now + SESSION_TTL)
    return dict(token=token, **profile(username))


def current_user(credentials: HTTPAuthorizationCredentials = Depends(bearer)):
    token = credentials.credentials if credentials else ""
    with _lock:
        username, expiry = _sessions.get(token, (None, 0))
        if username not in ACCOUNTS or expiry <= time.monotonic():
            _sessions.pop(token, None)
            raise HTTPException(401, "Tizimga qayta kiring.")
    return profile(username)


@router.get("/me")
def me(user=Depends(current_user)):
    return user


@router.post("/logout", status_code=204)
def logout(credentials: HTTPAuthorizationCredentials = Depends(bearer)):
    if credentials:
        with _lock:
            _sessions.pop(credentials.credentials, None)


def authorize_crm(request: Request, user=Depends(current_user), db=Depends(get_db)):
    db.info["can_edit"] = user["can_edit"]
    if not user["can_edit"] and request.method not in {"GET", "HEAD"}:
        raise HTTPException(403, "Faqat ko'rish uchun ruxsat berilgan.")
