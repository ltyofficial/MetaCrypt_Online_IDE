# -*- coding: utf-8 -*-
# @Author  : agent

from typing import Optional

from owl_common.exception import ServiceException
from owl_common.utils import security_util
from owl_system.mapper.sys_user_project import SysUserProjectMapper
from owl_common.base.model import ExtraModel
from owl_common.domain.vo import ProjectSaveBody


class SysUserProjectService:

    @classmethod
    def save_project(cls, body: ProjectSaveBody) -> bool:
        user_id = security_util.get_user_id()
        if user_id is None:
            raise ServiceException("未登录，无法保存项目")

        return SysUserProjectMapper.upsert_project(
            user_id=user_id,
            project_id=body.project_id,
            python_code=body.python_code,
            js_code=body.js_code,
            mcl_code=body.mcl_code,
            metadata=body.metadata,
        )

    @classmethod
    def get_project(cls, project_id: str) -> Optional[dict]:
        user_id = security_util.get_user_id()
        if user_id is None:
            return None

        po = SysUserProjectMapper.select_by_id(user_id, project_id)
        if not po:
            return None
        return {
            "project_id": po.project_id,
            "python_code": po.python_code,
            "js_code": po.js_code,
            "mcl_code": po.mcl_code,
            "metadata": po.meta,
        }