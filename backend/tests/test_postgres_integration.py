import os
import threading
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, delete
from sqlalchemy.orm import sessionmaker

from app.main import app
from app.db import Base, db
from app.models import AuthSession, Member, Project, Task, User


@pytest.mark.skipif(
    not os.getenv("TEST_POSTGRES_URL"), reason="TEST_POSTGRES_URL is not configured"
)
def test_postgres_api_and_concurrent_task_mutations():
    """Uses the disposable PostgreSQL service configured in CI, never DATABASE_URL."""
    url = os.environ["TEST_POSTGRES_URL"]
    if not url.startswith("postgresql+"):
        pytest.fail("TEST_POSTGRES_URL must use a PostgreSQL SQLAlchemy driver")
    engine = create_engine(url, pool_pre_ping=True)
    Base.metadata.create_all(engine)
    Session = sessionmaker(engine, expire_on_commit=False)

    def override():
        with Session() as session:
            yield session

    app.dependency_overrides[db] = override
    email = f"pg-{uuid4()}@example.com"
    password = "postgres-test-password"
    try:
        with TestClient(app) as client:
            created = client.post(
                "/api/v1/auth/register",
                json={"name": "Postgres CI", "email": email, "password": password},
            )
            assert created.status_code == 201
            login = client.post(
                "/api/v1/auth/login", json={"email": email, "password": password}
            )
            assert login.status_code == 200
            client.headers["Authorization"] = (
                "Bearer " + login.json()["data"]["access_token"]
            )
            project = client.post(
                "/api/v1/projects",
                json={
                    "name": "Postgres transaction test",
                    "description": "Keep this field",
                },
            )
            assert project.status_code == 201
            project_id = project.json()["data"]["id"]
            patched = client.patch(
                f"/api/v1/projects/{project_id}",
                json={"name": "Updated transaction test"},
            )
            assert patched.status_code == 200
            assert patched.json()["data"]["description"] == "Keep this field"
            maximum_title = "T" * 200
            maximum_description = "D" * 10000
            task = client.post(
                f"/api/v1/projects/{project_id}/tasks",
                json={"title": maximum_title, "description": maximum_description},
            )
            assert task.status_code == 201
            task_id = task.json()["data"]["id"]
            path = f"/api/v1/tasks/{task_id}"
            detail = client.get(path).json()["data"]
            assert len(detail["title"]) == 200
            assert len(detail["description"]) == 10000
            barrier = threading.Barrier(2)

            def mutate(method):
                with TestClient(app) as concurrent_client:
                    concurrent_client.headers["Authorization"] = (
                        "Bearer " + login.json()["data"]["access_token"]
                    )
                    barrier.wait(timeout=5)
                    if method == "patch":
                        return concurrent_client.patch(
                            path, json={"title": "Updated concurrently"}
                        ).status_code
                    return concurrent_client.delete(path).status_code

            with ThreadPoolExecutor(max_workers=2) as pool:
                statuses = list(pool.map(mutate, ("patch", "delete")))
            assert statuses[0] in (200, 404)
            assert statuses[1] in (204, 404)
            assert all(status < 500 for status in statuses)
    finally:
        with Session() as session:
            user = session.scalar(select_user(email))
            if user:
                session.execute(delete(Task).where(Task.created_by == user.id))
                session.execute(delete(Member).where(Member.user_id == user.id))
                session.execute(delete(Project).where(Project.owner_id == user.id))
                session.execute(
                    delete(AuthSession).where(AuthSession.user_id == user.id)
                )
                session.delete(user)
                session.commit()
        app.dependency_overrides.clear()
        engine.dispose()


def select_user(email):
    from sqlalchemy import select

    return select(User).where(User.email == email)
