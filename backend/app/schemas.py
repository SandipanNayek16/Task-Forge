from datetime import datetime
from typing import Literal
from pydantic import BaseModel, EmailStr, Field, ConfigDict, field_validator
class Input(BaseModel):
    model_config=ConfigDict(extra='forbid',str_strip_whitespace=True)
class Register(Input):
    name:str=Field(min_length=1,max_length=100)
    email:EmailStr
    password:str=Field(min_length=8,max_length=128)
class Login(Input):
    email:EmailStr
    password:str=Field(max_length=128)
class ProjectInput(Input):
    name:str=Field(min_length=1,max_length=150)
    description:str=Field(default='',max_length=10000)
class MemberInput(Input):
    email:EmailStr
class TaskInput(Input):
    title:str=Field(min_length=1,max_length=200)
    description:str=Field(default='',max_length=10000)
    assignee_id:str|None=None
    priority:Literal['low','medium','high']='medium'
    due_date:datetime|None=None
class TaskPatch(Input):
    title:str|None=Field(default=None,min_length=1,max_length=200)
    description:str|None=Field(default=None,max_length=10000)
    assignee_id:str|None=None
    priority:Literal['low','medium','high']|None=None
    status:Literal['todo','in_progress','completed']|None=None
    due_date:datetime|None=None
