import json
from pathlib import Path
from fastapi import HTTPException
from sqlalchemy import select
from .models import Member
POLICIES=json.loads(Path(__file__).with_name('policies.json').read_text())
def visible_projects(user_id):
    return select(Member.project_id).where(Member.user_id==user_id)
def allowed(action, facts):
    rule=POLICIES.get(action)
    return bool(rule and all(facts.get(k,False) for k in rule.get('all',[])) and ('any' not in rule or any(facts.get(k,False) for k in rule['any'])))
def facts(db,user,project,task=None):
    return dict(member=db.get(Member,(project.id,user.id)) is not None,owner=project.owner_id==user.id,creator=task is not None and task.created_by==user.id,assignee=task is not None and task.assignee_id==user.id,todo=task is not None and task.status=='todo',complete=bool(task and task.assignee_id and task.title.strip() and task.description.strip() and task.priority and task.due_date))
def authorize(db,user,action,project,task=None):
    if not allowed(action,facts(db,user,project,task)):
        raise HTTPException(404 if action in ('project.view','task.view') else 403, 'Resource not found' if action in ('project.view','task.view') else 'Policy denied: '+action)
