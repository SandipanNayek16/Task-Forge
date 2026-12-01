from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool
from sqlalchemy.orm import sessionmaker
from app.main import app
from app.db import Base,db

def test_workflow():
    engine=create_engine('sqlite://',connect_args={'check_same_thread':False},poolclass=StaticPool)
    Base.metadata.create_all(engine); Session=sessionmaker(engine,expire_on_commit=False)
    def override():
        with Session() as s: yield s
    app.dependency_overrides[db]=override
    try:
        a,b,c=[TestClient(app) for _ in range(3)]
        def login(client,name):
            body={'email':name+'@example.com','password':'password123'}
            r=client.post('/api/v1/auth/register',json={**body,'name':name}); assert r.status_code==201
            uid=r.json()['data']['id']; r=client.post('/api/v1/auth/login',json=body); assert r.status_code==200
            client.headers['Authorization']='Bearer '+r.json()['data']['access_token']; return uid
        owner=login(a,'owner'); member=login(b,'member'); login(c,'outsider')
        p=a.post('/api/v1/projects',json={'name':'Demo'}).json()['data']['id']; path='/api/v1/projects/'+p
        assert c.get(path).status_code==404
        assert a.post(path+'/members',json={'email':'member@example.com'}).status_code==201
        assert b.patch(path,json={'name':'Denied'}).status_code==403
        t=b.post(path+'/tasks',json={'title':'Task','assignee_id':member}).json()['data']['id']; tp='/api/v1/tasks/'+t
        assert a.patch(tp,json={'title':'Denied'}).status_code==403
        assert b.patch(tp,json={'status':'completed'}).status_code==403
        assert b.patch(tp,json={'description':'Done','due_date':'2027-01-01T00:00:00Z','status':'completed'}).status_code==200
        assert a.delete(tp).status_code==403
        assert c.get('/api/v1/tasks').json()['data']==[]
        assert a.get('/api/v1/dashboard/stats').json()['data']['completed_tasks']==1
        assert a.post('/api/v1/auth/logout').status_code==204
        assert a.get(path).status_code==401
    finally: app.dependency_overrides.clear(); engine.dispose()
