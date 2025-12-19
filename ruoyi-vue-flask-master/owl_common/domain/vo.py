# -*- coding: utf-8 -*-
# @Author  : shaw-lee

from typing_extensions import Annotated
from pydantic import BeforeValidator, Field, SecretStr

from owl_common.base.transformer import str_to_int
from owl_common.base.model import VoModel


class LoginBody(VoModel):
    
    username: Annotated[str, Field(..., example='admin')]
    
    password: Annotated[SecretStr, Field(..., example='admin')]
    
    code: Annotated[str, Field(default=None, example='1213')]
    
    uuid: Annotated[str, Field(default=None, example='1234567890')]
    
    
class RegisterBody(LoginBody):
    email: Annotated[str, Field(..., example='user@example.com')]


class ProjectSaveBody(VoModel):
    
    project_id: Annotated[str, Field(..., example='a5bb3b8f-0e5e-4f37-9f5b-3c3c7a3b5e9a')]
    
    python_code: Annotated[str | None, Field(default=None)]
    
    js_code: Annotated[str | None, Field(default=None)]
    
    mcl_code: Annotated[str | None, Field(default=None)]
    
    metadata: Annotated[dict | None, Field(default=None, description='extra meta data')]
