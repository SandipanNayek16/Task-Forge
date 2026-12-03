import logging
import hashlib
import hmac
import secrets
import threading
import time
from datetime import datetime, timedelta, timezone
from typing import Literal
from uuid import UUID

from fastapi import (
    APIRouter,
    Cookie,
    Depends,
    FastAPI,
    HTTPException,
    Query,
    Request,
    Response,
)
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import delete, func, select, text
from sqlalchemy.exc import IntegrityError

from .config import settings
from .db import db
from .models import AuthSession, Member, Project, Task, User
from .pbac import authorize, visible_projects
from .schemas import (
    Login,
    MemberInput,
    ProjectInput,
    ProjectPatch,
    Register,
    TaskInput,
    TaskPatch,
)
from .security import current, digest, identity, issue, ph, utc, verify
from .services import check_assignee, list_tasks, project, serialize, task

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("taskforge")
app = FastAPI(title="TaskForge API", version="1.0.0")
r = APIRouter(prefix="/api/v1")
Status = Literal["todo", "in_progress", "completed"]
Priority = Literal["low", "medium", "high"]


def ok(data=None):
    return {"success": True, "data": data}


@app.middleware("http")
async def sensitive_api_headers(request: Request, call_next):
    response = await call_next(request)
    if request.url.path.startswith("/api/v1/"):
        response.headers["Cache-Control"] = "no-store"
        response.headers["Pragma"] = "no-cache"
    return response


@app.exception_handler(HTTPException)
async def http_error(request, exc):
    return JSONResponse(
        status_code=exc.status_code,
        content={"success": False, "error": {"message": exc.detail}},
        headers=exc.headers,
    )


@app.exception_handler(RequestValidationError)
async def validation_error(request, exc):
    messages = [
        ".".join(map(str, error["loc"])) + ": " + error["msg"] for error in exc.errors()
    ]
    return JSONResponse(
        status_code=422,
        content={"success": False, "error": {"message": "; ".join(messages)}},
    )


@app.exception_handler(IntegrityError)
async def integrity_conflict(request, exc):
    return JSONResponse(
        status_code=409,
        content={"success": False, "error": {"message": "Resource conflict"}},
    )


@app.exception_handler(Exception)
async def unexpected_error(request, exc):
    # Do not log exception text: drivers can include connection metadata in it.
    log.error("Unhandled request error (%s)", type(exc).__name__)
    return JSONResponse(
        status_code=500,
        content={"success": False, "error": {"message": "Internal server error"}},
    )


class AuthRateLimiter:
    """Process-local limiter keyed only by the direct socket peer.

    Forwarded headers are deliberately ignored until a deployment supplies and
    verifies an explicit trusted-proxy configuration.
    """

    def __init__(self):
        self._events: dict[tuple[str, str], list[float]] = {}
        self._lock = threading.Lock()

    def check(
        self, request: Request, action: str, limit: int, subject: str | None = None
    ):
        peer = request.client.host if request.client else "unknown"
        now = time.monotonic()
        cutoff = now - settings.rate_limit_window_seconds
        with self._lock:
            limits = [((action, "peer:" + peer), max(limit * 20, 100))]
            if subject:
                subject_hash = hmac.new(
                    settings.jwt_secret.encode(),
                    subject.strip().lower().encode(),
                    hashlib.sha256,
                ).hexdigest()
                limits.append(((action, "subject:" + subject_hash), limit))
            for key, maximum in limits:
                events = [
                    event for event in self._events.get(key, []) if event > cutoff
                ]
                if len(events) >= maximum:
                    retry_after = max(
                        1, int(events[0] + settings.rate_limit_window_seconds - now)
                    )
                    self._events[key] = events
                    raise HTTPException(
                        429,
                        "Too many requests",
                        headers={"Retry-After": str(retry_after)},
                    )
                self._events[key] = events + [now]
            if len(self._events) > 10000:
                self._events = {
                    k: [v for v in values if v > cutoff]
                    for k, values in self._events.items()
                    if any(v > cutoff for v in values)
                }


rate_limiter = AuthRateLimiter()


def cookie_secure() -> bool:
    return settings.cookie_secure


def tokens(response: Response, session: AuthSession, raw: str):
    response.set_cookie(
        "refresh_token",
        session.id + "." + raw,
        httponly=True,
        secure=cookie_secure(),
        samesite="strict",
        max_age=604800,
        path="/api/v1/auth",
    )
    return ok({"access_token": issue(session), "token_type": "bearer"})


def invalid_refresh(response: Response):
    response.delete_cookie(
        "refresh_token",
        path="/api/v1/auth",
        httponly=True,
        secure=cookie_secure(),
        samesite="strict",
    )
    raise HTTPException(
        401,
        "Invalid refresh session",
        headers={"Set-Cookie": response.headers["set-cookie"]},
    )


def validate_id(value: str) -> str:
    try:
        return str(UUID(value))
    except (ValueError, AttributeError):
        raise HTTPException(404, "Resource not found")


@r.get("/health")
def health(s=Depends(db)):
    s.execute(text("SELECT 1"))
    return ok({"status": "healthy"})


@r.post("/auth/register", status_code=201)
def register(body: Register, request: Request, s=Depends(db)):
    rate_limiter.check(request, "register", settings.register_limit, str(body.email))
    s.execute(
        delete(AuthSession).where(AuthSession.expires_at <= datetime.now(timezone.utc))
    )
    user = User(
        name=body.name,
        email=str(body.email).lower(),
        password_hash=ph.hash(body.password),
    )
    s.add(user)
    s.commit()
    return ok(serialize(user))


@r.post("/auth/login")
def login(body: Login, request: Request, response: Response, s=Depends(db)):
    rate_limiter.check(request, "login", settings.login_limit, str(body.email))
    s.execute(
        delete(AuthSession).where(AuthSession.expires_at <= datetime.now(timezone.utc))
    )
    user = s.scalar(select(User).where(User.email == str(body.email).lower()))
    if not user or not verify(body.password, user.password_hash):
        raise HTTPException(401, "Invalid credentials")
    raw = secrets.token_urlsafe(48)
    session = AuthSession(
        user_id=user.id,
        refresh_hash=digest(raw),
        expires_at=datetime.now(timezone.utc) + timedelta(days=7),
    )
    s.add(session)
    s.commit()
    return tokens(response, session, raw)


@r.post("/auth/refresh")
def refresh(
    request: Request,
    response: Response,
    refresh_token: str | None = Cookie(None),
    s=Depends(db),
):
    sid, _, raw = (refresh_token or "").partition(".")
    if not sid or not raw or len(refresh_token or "") > 256:
        invalid_refresh(response)
    try:
        sid = str(UUID(sid))
    except ValueError:
        invalid_refresh(response)
    rate_limiter.check(request, "refresh", settings.refresh_limit, sid)
    session = s.scalar(
        select(AuthSession).where(AuthSession.id == sid).with_for_update()
    )
    if not session or not secrets.compare_digest(session.refresh_hash, digest(raw)):
        invalid_refresh(response)
    if utc(session.expires_at) <= datetime.now(timezone.utc):
        s.delete(session)
        s.commit()
        invalid_refresh(response)
    raw = secrets.token_urlsafe(48)
    session.refresh_hash = digest(raw)
    s.commit()
    return tokens(response, session, raw)


@r.post("/auth/logout", status_code=204)
def logout(response: Response, auth=Depends(identity), s=Depends(db)):
    s.delete(auth[1])
    s.commit()
    response.delete_cookie(
        "refresh_token",
        path="/api/v1/auth",
        httponly=True,
        secure=cookie_secure(),
        samesite="strict",
    )


@r.get("/auth/me")
def me(user=Depends(current)):
    return ok(serialize(user))


@r.get("/projects")
def projects(user=Depends(current), s=Depends(db)):
    return ok(
        [
            serialize(item)
            for item in s.scalars(
                select(Project)
                .where(Project.id.in_(visible_projects(user.id)))
                .order_by(Project.created_at.desc())
            )
        ]
    )


@r.get("/projects/summary")
def project_summaries(user=Depends(current), s=Depends(db)):
    items = list(
        s.scalars(
            select(Project)
            .where(Project.id.in_(visible_projects(user.id)))
            .order_by(Project.created_at.desc())
        )
    )
    if not items:
        return ok([])
    ids = [item.id for item in items]
    grouped = s.execute(
        select(Task.project_id, Task.status, func.count(), func.max(Task.updated_at))
        .where(Task.project_id.in_(ids))
        .group_by(Task.project_id, Task.status)
    ).all()
    counts: dict[str, dict[str, int]] = {project_id: {} for project_id in ids}
    last_update: dict[str, datetime] = {}
    for project_id, status, amount, updated_at in grouped:
        counts[project_id][status] = amount
        if updated_at and (
            project_id not in last_update or updated_at > last_update[project_id]
        ):
            last_update[project_id] = updated_at
    return ok(
        [
            {
                "project_id": item.id,
                "total_tasks": sum(counts[item.id].values()),
                "completed_tasks": counts[item.id].get("completed", 0),
                "latest_task_update": (
                    last_update[item.id].isoformat() if item.id in last_update else None
                ),
                "status_counts": {
                    status: counts[item.id].get(status, 0)
                    for status in ("todo", "in_progress", "completed")
                },
            }
            for item in items
        ]
    )


@r.post("/projects", status_code=201)
def create_project(body: ProjectInput, user=Depends(current), s=Depends(db)):
    item = Project(**body.model_dump(), owner_id=user.id)
    s.add(item)
    s.flush()
    s.add(Member(project_id=item.id, user_id=user.id))
    s.commit()
    return ok(serialize(item))


@r.get("/projects/{id}")
def get_project(id: str, user=Depends(current), s=Depends(db)):
    return ok(serialize(project(s, user, validate_id(id))))


@r.patch("/projects/{id}")
def update_project(id: str, body: ProjectPatch, user=Depends(current), s=Depends(db)):
    item = project(s, user, validate_id(id), True)
    authorize(s, user, "project.update", item)
    changes = body.model_dump(exclude_unset=True)
    if not changes:
        raise HTTPException(422, "At least one project field is required")
    if any(value is None for value in changes.values()):
        raise HTTPException(422, "Project fields cannot be null")
    for key, value in changes.items():
        setattr(item, key, value)
    s.commit()
    return ok(serialize(item))


@r.delete("/projects/{id}", status_code=204)
def delete_project(id: str, user=Depends(current), s=Depends(db)):
    item = project(s, user, validate_id(id), True)
    authorize(s, user, "project.delete", item)
    s.execute(delete(Task).where(Task.project_id == item.id))
    s.execute(delete(Member).where(Member.project_id == item.id))
    s.delete(item)
    s.commit()


@r.get("/projects/{id}/members")
def members(id: str, user=Depends(current), s=Depends(db)):
    project_id = validate_id(id)
    project(s, user, project_id)
    return ok(
        [
            serialize(member)
            for member in s.scalars(
                select(User)
                .join(Member, Member.user_id == User.id)
                .where(Member.project_id == project_id)
            )
        ]
    )


@r.post("/projects/{id}/members", status_code=201)
def add_member(id: str, body: MemberInput, user=Depends(current), s=Depends(db)):
    item = project(s, user, validate_id(id), True)
    authorize(s, user, "member.manage", item)
    target = s.scalar(select(User).where(User.email == str(body.email).lower()))
    if not target:
        raise HTTPException(404, "No TaskForge account exists for that email")
    if s.get(Member, (item.id, target.id)):
        raise HTTPException(409, "That person is already a project member")
    s.add(Member(project_id=item.id, user_id=target.id))
    s.commit()
    return ok(serialize(target))


@r.delete("/projects/{id}/members/{user_id}", status_code=204)
def remove_member(id: str, user_id: str, user=Depends(current), s=Depends(db)):
    project_id, member_id = validate_id(id), validate_id(user_id)
    item = project(s, user, project_id, True)
    authorize(s, user, "member.manage", item)
    if member_id == item.owner_id:
        raise HTTPException(409, "Owner cannot be removed")
    member = s.get(Member, (project_id, member_id))
    if not member:
        raise HTTPException(404, "Member not found")
    assigned = s.scalar(
        select(func.count())
        .select_from(Task)
        .where(Task.project_id == project_id, Task.assignee_id == member_id)
    )
    if assigned:
        raise HTTPException(409, "Reassign member tasks before removal")
    s.delete(member)
    s.commit()


@r.post("/projects/{id}/tasks", status_code=201)
def create_task(id: str, body: TaskInput, user=Depends(current), s=Depends(db)):
    item = project(s, user, validate_id(id), True)
    authorize(s, user, "task.create", item)
    if body.parent_task_id:
        parent, parent_project = task(s, user, body.parent_task_id, True)
        if parent_project.id != item.id:
            raise HTTPException(422, "A subtask must belong to its parent task's project")
        if parent.parent_task_id is not None:
            raise HTTPException(422, "Subtasks cannot contain nested subtasks")
    check_assignee(s, item, body.assignee_id)
    created = Task(**body.model_dump(), project_id=item.id, created_by=user.id)
    s.add(created)
    s.commit()
    return ok(serialize(created))


@r.get("/tasks")
@r.get("/projects/{id}/tasks")
def tasks(
    id: str | None = None,
    search: str = Query("", max_length=200),
    status: Status | None = None,
    priority: Priority | None = None,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    mine: bool = False,
    user=Depends(current),
    s=Depends(db),
):
    project_id = validate_id(id) if id else None
    if project_id:
        project(s, user, project_id)
    return {
        "success": True,
        **list_tasks(s, user, project_id, search, status, priority, page, limit, mine),
    }


@r.get("/tasks/{id}")
def get_task(id: str, user=Depends(current), s=Depends(db)):
    return ok(serialize(task(s, user, validate_id(id))[0]))


@r.get("/tasks/{id}/subtasks")
def subtasks(id: str, user=Depends(current), s=Depends(db)):
    parent, _ = task(s, user, validate_id(id))
    if parent.parent_task_id is not None:
        return ok([])
    return ok(
        [
            serialize(item)
            for item in s.scalars(
                select(Task)
                .where(Task.parent_task_id == parent.id)
                .order_by(Task.created_at, Task.id)
            )
        ]
    )


@r.patch("/tasks/{id}")
def update_task(id: str, body: TaskPatch, user=Depends(current), s=Depends(db)):
    item, project_item = task(s, user, validate_id(id), True)
    authorize(s, user, "task.update", project_item, item)
    changes = body.model_dump(exclude_unset=True)
    for key, value in changes.items():
        if value is None and key not in ("assignee_id", "due_date"):
            raise HTTPException(422, key + " cannot be null")
        setattr(item, key, value)
    with s.no_autoflush:
        check_assignee(s, project_item, item.assignee_id)
        if item.status == "completed":
            authorize(s, user, "task.complete", project_item, item)
    s.commit()
    return ok(serialize(item))


@r.delete("/tasks/{id}", status_code=204)
def delete_task(id: str, user=Depends(current), s=Depends(db)):
    item, project_item = task(s, user, validate_id(id), True)
    authorize(s, user, "task.delete", project_item, item)
    s.delete(item)
    s.commit()


@r.get("/dashboard/stats")
def stats(user=Depends(current), s=Depends(db)):
    ids = visible_projects(user.id)
    query = select(Task).where(Task.project_id.in_(ids))
    total = s.scalar(select(func.count()).select_from(query.subquery()))
    completed = s.scalar(
        select(func.count()).select_from(
            query.where(Task.status == "completed").subquery()
        )
    )
    active = s.scalar(
        select(func.count(func.distinct(Task.project_id))).where(
            Task.project_id.in_(ids), Task.status != "completed"
        )
    )
    return ok(
        dict(
            total_projects=s.scalar(select(func.count()).select_from(ids.subquery())),
            active_projects=active,
            total_tasks=total,
            completed_tasks=completed,
            pending_tasks=total - completed,
        )
    )


app.include_router(r)
