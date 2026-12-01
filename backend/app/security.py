import os, secrets, hashlib
from datetime import datetime, timedelta, timezone
import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer
from .db import db
from .models import User, AuthSession
SECRET=os.getenv('JWT_SECRET','local-development-only-change-this-secret')
if os.getenv('ENVIRONMENT')=='production' and (len(SECRET)<32 or SECRET.startswith('local-development')): raise RuntimeError('Set a strong JWT_SECRET')
ph=PasswordHasher()
bearer=HTTPBearer(auto_error=False)
def digest(token): return hashlib.sha256(token.encode()).hexdigest()
def verify(password, hashed):
    try: return ph.verify(hashed,password)
    except VerificationError: return False
def issue(session):
    now=datetime.now(timezone.utc)
    return jwt.encode(dict(sub=session.user_id,sid=session.id,iat=now,exp=now+timedelta(minutes=15),iss='taskforge',aud='taskforge-api'),SECRET,algorithm='HS256')
def identity(credentials=Depends(bearer),s=Depends(db)):
    try:
        claims=jwt.decode(credentials.credentials,SECRET,algorithms=['HS256'],issuer='taskforge',audience='taskforge-api',options={'require':['exp','iat','sub','sid']})
        session=s.get(AuthSession,claims['sid'])
        if not session or session.user_id!=claims['sub'] or session.expires_at.replace(tzinfo=timezone.utc)<=datetime.now(timezone.utc): raise ValueError()
        user=s.get(User,session.user_id)
        if not user: raise ValueError()
        return user,session
    except (jwt.InvalidTokenError,ValueError,AttributeError,KeyError): raise HTTPException(401,'Invalid or expired session',headers={'WWW-Authenticate':'Bearer'})
def current(auth=Depends(identity)): return auth[0]
