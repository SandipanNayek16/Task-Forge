from dataclasses import replace

import pytest

from app import main
from app.config import _read_settings, settings
from app.pbac import POLICIES, validate_policies


def test_production_settings_require_explicit_secure_values(monkeypatch):
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv(
        "DATABASE_URL", "postgresql+psycopg://taskforge:password@localhost/taskforge"
    )
    monkeypatch.setenv(
        "JWT_SECRET", "a-production-secret-long-enough-to-be-strong-123456"
    )
    monkeypatch.setenv("COOKIE_SECURE", "true")
    assert _read_settings().environment == "production"
    monkeypatch.setenv("DATABASE_URL", "sqlite:///./local.db")
    with pytest.raises(RuntimeError, match="PostgreSQL"):
        _read_settings()
    monkeypatch.setenv(
        "DATABASE_URL", "postgresql+psycopg://taskforge:password@localhost/taskforge"
    )
    monkeypatch.setenv("JWT_SECRET", "a" * 64)
    with pytest.raises(RuntimeError, match="JWT_SECRET"):
        _read_settings()
    monkeypatch.setenv(
        "JWT_SECRET", "a-production-secret-long-enough-to-be-strong-123456"
    )

    monkeypatch.setenv("ENVIRONMENT", "prodution")
    with pytest.raises(RuntimeError, match="ENVIRONMENT"):
        _read_settings()
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("COOKIE_SECURE", "false")
    with pytest.raises(RuntimeError, match="COOKIE_SECURE"):
        _read_settings()
    monkeypatch.setenv("COOKIE_SECURE", "true")
    monkeypatch.delenv("DATABASE_URL")
    with pytest.raises(RuntimeError, match="DATABASE_URL"):
        _read_settings()


def test_cloud_deployment_requires_environment(monkeypatch):
    monkeypatch.delenv("ENVIRONMENT", raising=False)
    monkeypatch.setenv("RENDER", "true")
    with pytest.raises(RuntimeError, match="ENVIRONMENT"):
        _read_settings()


def test_policy_validator_rejects_unknown_or_empty_conditions():
    policies = POLICIES.copy()
    broken = dict(policies)
    broken["task.update"] = {"all": ["member"], "any": []}
    with pytest.raises(RuntimeError):
        validate_policies(broken)
    broken = dict(policies)
    broken["task.update"] = {"all": ["member"], "any": ["admin"]}
    with pytest.raises(RuntimeError):
        validate_policies(broken)
    broken = dict(policies)
    broken["project.update"] = {"all": ["owner"], "unknown": ["member"]}
    with pytest.raises(RuntimeError):
        validate_policies(broken)


def test_sqlite_enforces_foreign_keys():
    from sqlalchemy import create_engine, event, text
    from app.db import Base, enable_sqlite_foreign_keys

    engine = create_engine("sqlite://")
    event.listen(engine, "connect", enable_sqlite_foreign_keys)
    Base.metadata.create_all(engine)
    with engine.connect() as connection:
        assert connection.scalar(text("PRAGMA foreign_keys")) == 1
    engine.dispose()


def test_auth_preserves_password_whitespace_and_sets_no_store(monkeypatch):
    from fastapi.testclient import TestClient
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    from sqlalchemy.pool import StaticPool
    from app.db import Base, db

    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    Session = sessionmaker(engine, expire_on_commit=False)

    def override():
        with Session() as session:
            yield session

    monkeypatch.setattr(
        main, "settings", replace(settings, cookie_secure=True, register_limit=1)
    )
    main.rate_limiter._events.clear()
    main.app.dependency_overrides[db] = override
    try:
        client = TestClient(main.app, base_url="https://testserver")
        user = {
            "name": "Whitespace User",
            "email": "spaces@example.com",
            "password": "  password123  ",
        }
        created = client.post("/api/v1/auth/register", json=user)
        assert created.status_code == 201
        assert created.headers["cache-control"] == "no-store"
        assert client.post("/api/v1/auth/register", json=user).status_code == 429
        login = client.post(
            "/api/v1/auth/login",
            json={"email": user["email"], "password": user["password"]},
        )
        assert login.status_code == 200
        cookie = login.headers["set-cookie"]
        assert (
            "Secure" in cookie and "HttpOnly" in cookie and "SameSite=strict" in cookie
        )
        assert "Path=/api/v1/auth" in cookie
        assert (
            client.post(
                "/api/v1/auth/login",
                json={"email": user["email"], "password": "password123"},
            ).status_code
            == 401
        )
    finally:
        main.app.dependency_overrides.clear()
        main.rate_limiter._events.clear()
        engine.dispose()


def test_partial_project_patch_and_member_assignment_constraints():
    from fastapi.testclient import TestClient
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    from sqlalchemy.pool import StaticPool
    from app.db import Base, db

    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    Session = sessionmaker(engine, expire_on_commit=False)

    def override():
        with Session() as session:
            yield session

    main.app.dependency_overrides[db] = override
    try:
        owner, member = TestClient(main.app), TestClient(main.app)

        def register_login(client, name):
            email = name + "@example.com"
            password = "password123"
            assert (
                client.post(
                    "/api/v1/auth/register",
                    json={"name": name, "email": email, "password": password},
                ).status_code
                == 201
            )
            token = client.post(
                "/api/v1/auth/login", json={"email": email, "password": password}
            ).json()["data"]["access_token"]
            client.headers["Authorization"] = "Bearer " + token
            return email

        register_login(owner, "patch-owner")
        register_login(member, "patch-member")
        project = owner.post(
            "/api/v1/projects", json={"name": "Original", "description": "Keep me"}
        ).json()["data"]
        path = "/api/v1/projects/" + project["id"]
        updated = owner.patch(path, json={"name": "Renamed"})
        assert updated.status_code == 200
        assert updated.json()["data"]["description"] == "Keep me"
        assert owner.patch(path, json={}).status_code == 422
        assert owner.get("/api/v1/projects/not-a-uuid").status_code == 404
        assert owner.get("/api/v1/tasks?page=0").status_code == 422
        assert owner.get("/api/v1/tasks?limit=101").status_code == 422
        assert (
            owner.post(
                path + "/tasks",
                json={"title": "Bad assignment", "assignee_id": "not-a-uuid"},
            ).status_code
            == 422
        )
        assert (
            owner.post(
                path + "/members", json={"email": "patch-member@example.com"}
            ).status_code
            == 201
        )
        duplicate_member = owner.post(
            path + "/members", json={"email": "patch-member@example.com"}
        )
        assert duplicate_member.status_code == 409
        assert "already a project member" in duplicate_member.json()["error"]["message"]
        missing_member = owner.post(
            path + "/members", json={"email": "missing-member@example.com"}
        )
        assert missing_member.status_code == 404
        assert "No TaskForge account" in missing_member.json()["error"]["message"]
        task = owner.post(
            path + "/tasks",
            json={
                "title": "Assigned",
                "assignee_id": member.get("/api/v1/auth/me").json()["data"]["id"],
            },
        )
        assert task.status_code == 201
        member_id = member.get("/api/v1/auth/me").json()["data"]["id"]
        assert owner.delete(path + "/members/" + member_id).status_code == 409
        task_id = task.json()["data"]["id"]
        assert (
            owner.patch(
                "/api/v1/tasks/" + task_id, json={"assignee_id": None}
            ).status_code
            == 200
        )
        assert owner.delete(path + "/members/" + member_id).status_code == 204
        assert owner.get("/api/v1/dashboard/stats").status_code == 200
        assert member.get("/api/v1/projects").json()["data"] == []
        assert member.get(path).status_code == 404
    finally:
        main.app.dependency_overrides.clear()
        engine.dispose()


def test_expired_refresh_session_is_removed():
    from datetime import datetime, timedelta, timezone
    from fastapi.testclient import TestClient
    from sqlalchemy import create_engine, select
    from sqlalchemy.orm import sessionmaker
    from sqlalchemy.pool import StaticPool
    from app.db import Base, db
    from app.models import AuthSession

    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    Session = sessionmaker(engine, expire_on_commit=False)

    def override():
        with Session() as session:
            yield session

    main.app.dependency_overrides[db] = override
    try:
        client = TestClient(main.app, base_url="https://testserver")
        body = {
            "name": "Expired session",
            "email": "expired@example.com",
            "password": "password123",
        }
        assert client.post("/api/v1/auth/register", json=body).status_code == 201
        login = client.post(
            "/api/v1/auth/login",
            json={"email": body["email"], "password": body["password"]},
        )
        assert login.status_code == 200
        with Session() as session:
            auth_session = session.scalar(select(AuthSession))
            auth_session.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
            session.commit()
        refresh = client.post("/api/v1/auth/refresh")
        assert refresh.status_code == 401
        assert "Max-Age=0" in refresh.headers.get("set-cookie", "")
        with Session() as session:
            assert session.scalar(select(AuthSession)) is None
    finally:
        main.app.dependency_overrides.clear()
        engine.dispose()


def test_subtasks_stay_shallow_and_within_the_parent_project():
    from fastapi.testclient import TestClient
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    from sqlalchemy.pool import StaticPool
    from app.db import Base, db

    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    Session = sessionmaker(engine, expire_on_commit=False)

    def override():
        with Session() as session:
            yield session

    main.app.dependency_overrides[db] = override
    try:
        client = TestClient(main.app)
        credentials = {"email": "subtasks@example.com", "password": "password123"}
        assert (
            client.post(
                "/api/v1/auth/register",
                json={**credentials, "name": "Subtask Owner"},
            ).status_code
            == 201
        )
        token = client.post("/api/v1/auth/login", json=credentials).json()["data"][
            "access_token"
        ]
        client.headers["Authorization"] = "Bearer " + token
        first_project = client.post(
            "/api/v1/projects", json={"name": "Parent project"}
        ).json()["data"]["id"]
        other_project = client.post(
            "/api/v1/projects", json={"name": "Other project"}
        ).json()["data"]["id"]
        parent = client.post(
            f"/api/v1/projects/{first_project}/tasks", json={"title": "Prepare launch"}
        ).json()["data"]
        other_parent = client.post(
            f"/api/v1/projects/{other_project}/tasks", json={"title": "Other work"}
        ).json()["data"]

        created = client.post(
            f"/api/v1/projects/{first_project}/tasks",
            json={"title": "Draft release notes", "parent_task_id": parent["id"]},
        )
        assert created.status_code == 201
        assert created.json()["data"]["parent_task_id"] == parent["id"]
        assert len(
            client.get(f"/api/v1/projects/{first_project}/tasks").json()["data"]
        ) == 1
        listed_subtasks = client.get(
            f"/api/v1/tasks/{parent['id']}/subtasks"
        ).json()["data"]
        assert len(listed_subtasks) == 1
        assert listed_subtasks[0]["id"] == created.json()["data"]["id"]

        nested = client.post(
            f"/api/v1/projects/{first_project}/tasks",
            json={
                "title": "Too deeply nested",
                "parent_task_id": created.json()["data"]["id"],
            },
        )
        cross_project = client.post(
            f"/api/v1/projects/{first_project}/tasks",
            json={"title": "Wrong project", "parent_task_id": other_parent["id"]},
        )
        assert nested.status_code == 422
        assert cross_project.status_code == 422
    finally:
        main.app.dependency_overrides.clear()
        engine.dispose()
