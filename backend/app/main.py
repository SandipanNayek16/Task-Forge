import logging, os, secrets
from datetime import datetime, timedelta, timezone
from typing import Literal
from fastapi import FastAPI, Depends, HTTPException, Query, Request, Response, Cookie
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from sqlalchemy import select, func, text
from sqlalchemy.exc import IntegrityError
from .db import db
from .models import User, Project, Member, Task, AuthSession
from .schemas import Register, Login, ProjectInput, MemberInput, TaskInput, TaskPatch
from .security import ph, verify, digest, issue, identity, current, utc
from .pbac import authorize, visible_projects
from .services import serialize, project, task, check_assignee, list_tasks
logging.basicConfig(level=logging.INFO)
log=logging.getLogger('taskforge')
app=FastAPI(title='TaskForge API',version='1.0.0')
from fastapi import APIRouter
r=APIRouter(prefix='/api/v1')
def ok(data=None): return {'success':True,'data':data}
@app.exception_handler(HTTPException)
async def http_error(request,exc): return JSONResponse(status_code=exc.status_code,content={'success':False,'error':{'message':exc.detail}},headers=exc.headers)
@app.exception_handler(RequestValidationError)
async def validation(request,exc): return JSONResponse(status_code=422,content={'success':False,'error':{'message':'; '.join('.'.join(map(str,e['loc']))+': '+e['msg'] for e in exc.errors())}})
@app.exception_handler(IntegrityError)
async def conflict(request,exc): return JSONResponse(status_code=409,content={'success':False,'error':{'message':'Resource conflict'}})
@app.exception_handler(Exception)
async def unexpected(request,exc):
    log.exception('Unhandled request error'); return JSONResponse(status_code=500,content={'success':False,'error':{'message':'Internal server error'}})
@r.get('/health')
def health(s=Depends(db)):
    s.execute(text('SELECT 1')); return ok({'status':'healthy'})
@r.post('/auth/register',status_code=201)
def register(body:Register,s=Depends(db)):
    u=User(name=body.name,email=body.email.lower(),password_hash=ph.hash(body.password)); s.add(u); s.commit(); return ok(serialize(u))
def cookie_secure() -> bool:
    default = 'true' if os.getenv('ENVIRONMENT') == 'production' else 'false'
    return os.getenv('COOKIE_SECURE', default).lower() == 'true'
def tokens(response,session,raw):
    response.set_cookie('refresh_token',session.id+'.'+raw,httponly=True,secure=cookie_secure(),samesite='strict',max_age=604800,path='/api/v1/auth')
    return ok({'access_token':issue(session),'token_type':'bearer'})
@r.post('/auth/login')
def login(body:Login,response:Response,s=Depends(db)):
    u=s.scalar(select(User).where(User.email==body.email.lower()))
    if not u or not verify(body.password,u.password_hash): raise HTTPException(401,'Invalid credentials')
    raw=secrets.token_urlsafe(48); session=AuthSession(user_id=u.id,refresh_hash=digest(raw),expires_at=datetime.now(timezone.utc)+timedelta(days=7)); s.add(session); s.commit(); return tokens(response,session,raw)
@r.post('/auth/refresh')
def refresh(response:Response,refresh_token:str|None=Cookie(None),s=Depends(db)):
    sid,_,raw=(refresh_token or '').partition('.')
    if not sid or not raw: raise HTTPException(401,'Invalid refresh session')
    session=s.scalar(select(AuthSession).where(AuthSession.id==sid).with_for_update())
    if not session or not secrets.compare_digest(session.refresh_hash,digest(raw)) or utc(session.expires_at)<=datetime.now(timezone.utc): raise HTTPException(401,'Invalid refresh session')
    raw=secrets.token_urlsafe(48); session.refresh_hash=digest(raw); s.commit(); return tokens(response,session,raw)
@r.post('/auth/logout',status_code=204)
def logout(response:Response,auth=Depends(identity),s=Depends(db)):
    s.delete(auth[1]); s.commit(); response.delete_cookie('refresh_token',path='/api/v1/auth',httponly=True,secure=cookie_secure(),samesite='strict')
@r.get('/auth/me')
def me(u=Depends(current)): return ok(serialize(u))
@r.get('/projects')
def projects(u=Depends(current),s=Depends(db)):
    return ok([serialize(p) for p in s.scalars(select(Project).where(Project.id.in_(visible_projects(u.id))).order_by(Project.created_at.desc()))])
@r.post('/projects',status_code=201)
def create_project(body:ProjectInput,u=Depends(current),s=Depends(db)):
    p=Project(**body.model_dump(),owner_id=u.id); s.add(p); s.flush(); s.add(Member(project_id=p.id,user_id=u.id)); s.commit(); return ok(serialize(p))
@r.get('/projects/{id}')
def get_project(id:str,u=Depends(current),s=Depends(db)): return ok(serialize(project(s,u,id)))
@r.patch('/projects/{id}')
def update_project(id:str,body:ProjectInput,u=Depends(current),s=Depends(db)):
    p=project(s,u,id,True); authorize(s,u,'project.update',p)
    for k,v in body.model_dump().items(): setattr(p,k,v)
    s.commit(); return ok(serialize(p))
@r.delete('/projects/{id}',status_code=204)
def delete_project(id:str,u=Depends(current),s=Depends(db)):
    p=project(s,u,id,True); authorize(s,u,'project.delete',p)
    from sqlalchemy import delete
    s.execute(delete(Task).where(Task.project_id==id)); s.execute(delete(Member).where(Member.project_id==id)); s.delete(p); s.commit()
@r.get('/projects/{id}/members')
def members(id:str,u=Depends(current),s=Depends(db)):
    project(s,u,id); return ok([serialize(x) for x in s.scalars(select(User).join(Member,Member.user_id==User.id).where(Member.project_id==id))])
@r.post('/projects/{id}/members',status_code=201)
def add_member(id:str,body:MemberInput,u=Depends(current),s=Depends(db)):
    p=project(s,u,id,True); authorize(s,u,'member.manage',p); target=s.scalar(select(User).where(User.email==body.email.lower()))
    if not target: raise HTTPException(404,'Registered user not found')
    s.add(Member(project_id=id,user_id=target.id)); s.commit(); return ok(serialize(target))
@r.delete('/projects/{id}/members/{user_id}',status_code=204)
def remove_member(id:str,user_id:str,u=Depends(current),s=Depends(db)):
    p=project(s,u,id,True); authorize(s,u,'member.manage',p)
    if user_id==p.owner_id: raise HTTPException(409,'Owner cannot be removed')
    m=s.get(Member,(id,user_id))
    if not m: raise HTTPException(404,'Member not found')
    if s.scalar(select(func.count()).select_from(Task).where(Task.project_id==id,Task.assignee_id==user_id)): raise HTTPException(409,'Reassign member tasks before removal')
    s.delete(m); s.commit()
@r.post('/projects/{id}/tasks',status_code=201)
def create_task(id:str,body:TaskInput,u=Depends(current),s=Depends(db)):
    p=project(s,u,id,True); authorize(s,u,'task.create',p); check_assignee(s,p,body.assignee_id)
    t=Task(**body.model_dump(),project_id=id,created_by=u.id); s.add(t); s.commit(); return ok(serialize(t))
Status=Literal['todo','in_progress','completed']; Priority=Literal['low','medium','high']
@r.get('/tasks')
@r.get('/projects/{id}/tasks')
def tasks(id:str|None=None,search:str=Query('',max_length=200),status:Status|None=None,priority:Priority|None=None,page:int=Query(1,ge=1),limit:int=Query(20,ge=1,le=100),mine:bool=False,u=Depends(current),s=Depends(db)):
    if id: project(s,u,id)
    return {'success':True,**list_tasks(s,u,id,search,status,priority,page,limit,mine)}
@r.get('/tasks/{id}')
def get_task(id:str,u=Depends(current),s=Depends(db)): return ok(serialize(task(s,u,id)[0]))
@r.patch('/tasks/{id}')
def update_task(id:str,body:TaskPatch,u=Depends(current),s=Depends(db)):
    t,p=task(s,u,id,True); authorize(s,u,'task.update',p,t)
    for k,v in body.model_dump(exclude_unset=True).items():
        if v is None and k not in ('assignee_id','due_date'): raise HTTPException(422,k+' cannot be null')
        setattr(t,k,v)
    with s.no_autoflush:
        check_assignee(s,p,t.assignee_id)
        if t.status=='completed': authorize(s,u,'task.complete',p,t)
    s.commit(); return ok(serialize(t))
@r.delete('/tasks/{id}',status_code=204)
def delete_task(id:str,u=Depends(current),s=Depends(db)):
    t,p=task(s,u,id,True); authorize(s,u,'task.delete',p,t); s.delete(t); s.commit()
@r.get('/dashboard/stats')
def stats(u=Depends(current),s=Depends(db)):
    ids=visible_projects(u.id); q=select(Task).where(Task.project_id.in_(ids)); total=s.scalar(select(func.count()).select_from(q.subquery())); completed=s.scalar(select(func.count()).select_from(q.where(Task.status=='completed').subquery())); active=s.scalar(select(func.count(func.distinct(Task.project_id))).where(Task.project_id.in_(ids),Task.status!='completed'))
    return ok(dict(total_projects=s.scalar(select(func.count()).select_from(ids.subquery())),active_projects=active,total_tasks=total,completed_tasks=completed,pending_tasks=total-completed))
app.include_router(r)
