# -*- coding: utf-8 -*-
# @Author  : agent

from typing import Optional
from sqlalchemy import select, update, insert

from owl_admin.ext import db
from owl_common.sqlalchemy.transaction import Transactional
from owl_system.domain.po import SysUserProjectPo


class SysUserProjectMapper:

    @classmethod
    def select_by_id(cls, user_id: int, project_id: str) -> Optional[SysUserProjectPo]:
        stmt = select(SysUserProjectPo).where(
            SysUserProjectPo.project_id == project_id,
            SysUserProjectPo.user_id == user_id
        )
        return db.session.execute(stmt).scalars().first()

    @classmethod
    @Transactional(db.session)
    def upsert_project(
        cls,
        user_id: int,
        project_id: str,
        python_code: Optional[str],
        js_code: Optional[str],
        mcl_code: Optional[str],
        metadata: Optional[dict],
    ) -> bool:
        exists = cls.select_by_id(user_id, project_id)
        if exists:
            stmt = update(SysUserProjectPo).where(
                SysUserProjectPo.project_id == project_id,
                SysUserProjectPo.user_id == user_id,
            ).values(
                python_code=python_code,
                js_code=js_code,
                mcl_code=mcl_code,
                meta=metadata,
                update_time=db.func.now(),
            )
            result = db.session.execute(stmt)
            return result.rowcount is not None and result.rowcount > 0
        else:
            stmt = insert(SysUserProjectPo).values(
                project_id=project_id,
                user_id=user_id,
                python_code=python_code,
                js_code=js_code,
                mcl_code=mcl_code,
                meta=metadata,
            )
            db.session.execute(stmt)
            return True