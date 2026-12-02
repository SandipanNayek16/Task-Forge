import json
from pathlib import Path
from fastapi import HTTPException
from sqlalchemy import select
from .models import Member

POLICIES = json.loads(Path(__file__).with_name("policies.json").read_text())
POLICY_KEYS = {
    "project.view",
    "project.update",
    "project.delete",
    "member.manage",
    "task.view",
    "task.create",
    "task.update",
    "task.delete",
    "task.complete",
}
PREDICATES = {"member", "owner", "creator", "assignee", "todo", "complete"}


def validate_policies(policies):
    if not isinstance(policies, dict) or set(policies) != POLICY_KEYS:
        raise RuntimeError(
            "policies.json must define exactly the required policy actions"
        )
    for action, rule in policies.items():
        if (
            not isinstance(rule, dict)
            or set(rule) - {"all", "any"}
            or "all" not in rule
        ):
            raise RuntimeError(f"Malformed policy rule: {action}")
        for condition, predicates in rule.items():
            if not isinstance(predicates, list) or not predicates:
                raise RuntimeError(
                    f"Policy condition must be a non-empty list: {action}.{condition}"
                )
            if any(not isinstance(p, str) or p not in PREDICATES for p in predicates):
                raise RuntimeError(f"Unknown policy predicate: {action}.{condition}")
            if len(set(predicates)) != len(predicates):
                raise RuntimeError(f"Duplicate policy predicate: {action}.{condition}")


validate_policies(POLICIES)


def visible_projects(user_id):
    return select(Member.project_id).where(Member.user_id == user_id)


def allowed(action, facts):
    rule = POLICIES.get(action)
    return bool(
        rule
        and all(facts.get(k, False) for k in rule.get("all", []))
        and ("any" not in rule or any(facts.get(k, False) for k in rule["any"]))
    )


def facts(db, user, project, task=None):
    return dict(
        member=db.get(Member, (project.id, user.id)) is not None,
        owner=project.owner_id == user.id,
        creator=task is not None and task.created_by == user.id,
        assignee=task is not None and task.assignee_id == user.id,
        todo=task is not None and task.status == "todo",
        complete=bool(
            task
            and task.assignee_id
            and task.title.strip()
            and task.description.strip()
            and task.priority
            and task.due_date
        ),
    )


def authorize(db, user, action, project, task=None):
    if not allowed(action, facts(db, user, project, task)):
        raise HTTPException(
            404 if action in ("project.view", "task.view") else 403,
            "Resource not found"
            if action in ("project.view", "task.view")
            else "Policy denied: " + action,
        )
