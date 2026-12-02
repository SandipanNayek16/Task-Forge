from fastapi.testclient import TestClient
from dataclasses import replace
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool
from sqlalchemy.orm import sessionmaker
from app.main import app
import app.main as main_module
from app.config import settings
from app.db import Base, db, normalize_database_url


def test_normalize_database_url():
    assert (
        normalize_database_url("postgres://user:pass@host/db?sslmode=require")
        == "postgresql+psycopg://user:pass@host/db?sslmode=require"
    )
    assert (
        normalize_database_url("postgresql://user:pass@host/db?sslmode=require")
        == "postgresql+psycopg://user:pass@host/db?sslmode=require"
    )
    assert (
        normalize_database_url("postgresql+psycopg://user:pass@host/db")
        == "postgresql+psycopg://user:pass@host/db"
    )
    assert normalize_database_url("sqlite:///./local.db") == "sqlite:///./local.db"


def test_workflow():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    Session = sessionmaker(engine, expire_on_commit=False)

    def override():
        with Session() as s:
            yield s

    app.dependency_overrides[db] = override
    try:
        a, b, c = [TestClient(app) for _ in range(3)]

        def login(client, name):
            body = {"email": name + "@example.com", "password": "password123"}
            r = client.post("/api/v1/auth/register", json={**body, "name": name})
            assert r.status_code == 201
            uid = r.json()["data"]["id"]
            r = client.post("/api/v1/auth/login", json=body)
            assert r.status_code == 200
            client.headers["Authorization"] = (
                "Bearer " + r.json()["data"]["access_token"]
            )
            return uid

        login(a, "owner")
        member = login(b, "member")
        login(c, "outsider")
        p = a.post("/api/v1/projects", json={"name": "Demo"}).json()["data"]["id"]
        path = "/api/v1/projects/" + p
        project_summary = a.get("/api/v1/projects/summary").json()["data"]
        assert project_summary == [
            {
                "project_id": p,
                "total_tasks": 0,
                "completed_tasks": 0,
                "latest_task_update": None,
                "status_counts": {"todo": 0, "in_progress": 0, "completed": 0},
            }
        ]
        assert c.get("/api/v1/projects/summary").json()["data"] == []
        assert c.get(path).status_code == 404
        assert (
            a.post(path + "/members", json={"email": "member@example.com"}).status_code
            == 201
        )
        assert b.patch(path, json={"name": "Denied"}).status_code == 403
        t = b.post(
            path + "/tasks", json={"title": "Task", "assignee_id": member}
        ).json()["data"]["id"]
        member_summary = b.get("/api/v1/projects/summary").json()["data"]
        assert member_summary[0]["total_tasks"] == 1
        assert member_summary[0]["status_counts"] == {
            "todo": 1,
            "in_progress": 0,
            "completed": 0,
        }
        tp = "/api/v1/tasks/" + t
        assert a.patch(tp, json={"title": "Denied"}).status_code == 403
        assert b.patch(tp, json={"status": "completed"}).status_code == 403
        assert (
            b.patch(
                tp,
                json={
                    "description": "Done",
                    "due_date": "2027-01-01T00:00:00Z",
                    "status": "completed",
                },
            ).status_code
            == 200
        )
        assert a.delete(tp).status_code == 403
        assert c.get("/api/v1/tasks").json()["data"] == []
        assert a.get("/api/v1/dashboard/stats").json()["data"]["completed_tasks"] == 1
        summary = a.get("/api/v1/projects/summary").json()["data"]
        assert summary[0]["project_id"] == p
        assert summary[0]["total_tasks"] == 1
        assert summary[0]["completed_tasks"] == 1
        assert isinstance(summary[0]["latest_task_update"], str)
        assert summary[0]["status_counts"] == {
            "todo": 0,
            "in_progress": 0,
            "completed": 1,
        }
        assert a.post("/api/v1/auth/logout").status_code == 204
        assert a.get(path).status_code == 401
    finally:
        app.dependency_overrides.clear()
        engine.dispose()


def test_refresh_rotation_and_cookies(monkeypatch):
    monkeypatch.setattr(main_module, "settings", replace(settings, cookie_secure=True))
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    Session = sessionmaker(engine, expire_on_commit=False)

    def override():
        with Session() as s:
            yield s

    app.dependency_overrides[db] = override
    try:
        client = TestClient(app, base_url="https://testserver")
        body = {"email": "refresh@example.com", "password": "password123"}
        assert (
            client.post(
                "/api/v1/auth/register", json={**body, "name": "Refresh User"}
            ).status_code
            == 201
        )
        login_res = client.post("/api/v1/auth/login", json=body)
        assert login_res.status_code == 200
        set_cookie = login_res.headers.get("set-cookie", "")
        assert "HttpOnly" in set_cookie
        assert "SameSite=strict" in set_cookie
        assert "Secure" in set_cookie
        assert "Path=/api/v1/auth" in set_cookie
        old_cookie = client.cookies.get("refresh_token")
        assert old_cookie

        refresh_res = client.post("/api/v1/auth/refresh")
        assert refresh_res.status_code == 200
        new_access = refresh_res.json()["data"]["access_token"]
        new_cookie = client.cookies.get("refresh_token")
        assert new_cookie and new_cookie != old_cookie

        # Old refresh token must be rejected after rotation
        stale = TestClient(app, base_url="https://testserver")
        stale.cookies.set("refresh_token", old_cookie)
        assert stale.post("/api/v1/auth/refresh").status_code == 401

        # New access token works, and logout revokes both access and refresh
        client.headers["Authorization"] = "Bearer " + new_access
        assert client.get("/api/v1/auth/me").status_code == 200
        assert client.post("/api/v1/auth/logout").status_code == 204
        assert client.get("/api/v1/auth/me").status_code == 401
        assert client.post("/api/v1/auth/refresh").status_code == 401
    finally:
        app.dependency_overrides.clear()
        engine.dispose()
