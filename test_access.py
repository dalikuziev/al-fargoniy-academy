"""Run with python test_access.py against a disposable database."""
import os
import secrets
import tempfile
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from app import accounts


def run(directory):
    os.environ["DATABASE_URL"] = "sqlite:///" + (directory / "test.db").as_posix()
    from app.main import app, engine, SessionLocal
    from app.models import Payment, Student, MonthRollover
    from app.routers import auth

    assert engine.url.database == (directory / "test.db").as_posix()
    keys = {name: secrets.token_urlsafe(24) for name in accounts.ACCOUNTS}
    assert set(keys) == {"dalikuziev", "uchkoprik", "yangiqorgon"}
    accounts.HASH_FILE = directory / ".crm-passwords"
    with patch.object(accounts, "getpass", side_effect=[p for p in keys.values() for _ in range(2)]):
        accounts.configure()
    assert all(p not in accounts.HASH_FILE.read_text() for p in keys.values())

    writes = [
        ("POST", "/students"), ("PUT", "/students/1"), ("DELETE", "/students/1"),
        ("PATCH", "/payments/1/toggle"), ("POST", "/payments/quick-toggle/1"),
        ("PATCH", "/payments/1"), ("POST", "/payments/record"),
    ]

    def counts():
        with SessionLocal() as db:
            return [db.query(model).count() for model in (Payment, Student, MonthRollover)]

    with TestClient(app) as client:
        def sign_in(name):
            response = client.post("/api/auth/login", json={"username": name, "password": keys[name]})
            assert response.status_code == 200
            info = response.json()
            client.headers["Authorization"] = "Bearer " + info["token"]
            return info

        for name in ("bogdod", "dalikuziev"):
            assert client.post("/api/auth/login", json={"username": name, "password": keys["uchkoprik"]}).status_code == 401
        for token in ("", "Bearer invalid"):
            client.headers["Authorization"] = token
            assert client.get("/api/students").status_code == 401
            for method, path in writes:
                assert client.request(method, "/api" + path, json={}).status_code == 401

        admin = sign_in("dalikuziev")
        assert admin["can_edit"]
        payload = dict(full_name="Test User", phone="+998901234567", department_id=1)
        assert client.post("/api/students?month=2026-11", json=payload).status_code == 201
        assert client.post("/api/students", json=dict(payload, course="frontend")).status_code == 422
        assert client.post("/api/auth/logout").status_code == 204
        assert client.get("/api/auth/me").status_code == 401
        before = counts()
        for name in ("uchkoprik", "yangiqorgon"):
            info = sign_in(name)
            assert info["role"] == "viewer" and info["can_edit"] is False
            assert client.get("/api/students?month=2026-11").json()[0]["full_name"] == "Test User"
            for path in ("/students", "/payments/summary", "/departments", "/departments/1/students"):
                assert client.get("/api" + path + "?month=2099-12").status_code == 200
            for method, path in writes:
                response = client.request(method, "/api" + path, json=dict(payload, role="admin", can_edit=True))
                assert response.status_code == 403, (method, path, response.status_code)
            assert counts() == before
            with patch.object(auth, "SESSION_TTL", -1):
                sign_in(name)
                assert client.get("/api/auth/me").status_code == 401
        print("Access tests passed")
    engine.dispose()


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        run(Path(tmp))
