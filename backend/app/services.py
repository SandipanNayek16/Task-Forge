from fastapi import HTTPException
from sqlalchemy import select, func, or_
from .models import Project, Task, Member
from .pbac import authorize, visible_projects


def serialize(obj):
    return {
        c.name: getattr(obj, c.name)
        for c in obj.__table__.columns
        if c.name not in ("password_hash", "refresh_hash")
    }


def project(s, u, id, lock=False):
    p = s.scalar(
        select(Project).where(Project.id == id).with_for_update()
        if lock
        else select(Project).where(Project.id == id)
    )
    if not p:
        raise HTTPException(404, "Project not found")
    authorize(s, u, "project.view", p)
    return p


def task(s, u, id, lock=False):
    t = s.scalar(select(Task).where(Task.id == id))
    if not t:
        raise HTTPException(404, "Task not found")
    p = project(s, u, t.project_id, lock)
    if lock:
        # All task mutations lock the project first. Re-read after acquiring that
        # lock so a concurrent delete or membership change cannot use stale state.
        t = s.scalar(select(Task).where(Task.id == id).with_for_update())
        if not t:
            raise HTTPException(404, "Task not found")
        if t.project_id != p.id:
            raise HTTPException(409, "Task project changed")
    authorize(s, u, "task.view", p, t)
    return t, p


def check_assignee(s, p, id):
    if id is not None and not s.get(Member, (p.id, id)):
        raise HTTPException(422, "Assignee must be a project member")


def list_tasks(s, u, project_id, search, status, priority, page, limit, mine=False):
    q = select(Task).where(
        Task.project_id.in_(visible_projects(u.id)), Task.parent_task_id.is_(None)
    )
    if project_id:
        q = q.where(Task.project_id == project_id)
    if search:
        q = q.where(
            or_(
                Task.title.icontains(search, autoescape=True),
                Task.description.icontains(search, autoescape=True),
            )
        )
    if status:
        q = q.where(Task.status == status)
    if priority:
        q = q.where(Task.priority == priority)
    if mine:
        q = q.where(Task.assignee_id == u.id)
    total = s.scalar(select(func.count()).select_from(q.subquery()))
    return dict(
        data=[
            serialize(t)
            for t in s.scalars(
                q.order_by(Task.created_at.desc(), Task.id)
                .offset((page - 1) * limit)
                .limit(limit)
            )
        ],
        pagination=dict(
            page=page,
            limit=limit,
            total=total,
            total_pages=(total + limit - 1) // limit,
        ),
    )
