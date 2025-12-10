# -*- coding: utf-8 -*-

from __future__ import annotations

from typing import Any, Dict, List, Optional

from sqlalchemy import func, insert, select, update, delete

from owl_admin.ext import db
from owl_common.sqlalchemy.transaction import Transactional
from owl_system.domain.po import SysRandomnessTaskPo


class SysRandomnessTaskMapper:
    """Data access helper for sys_randomness_task."""

    @classmethod
    def count_by_user_project(cls, user_id: int, project_id: str) -> int:
        stmt = select(func.count(SysRandomnessTaskPo.job_id)).where(
            SysRandomnessTaskPo.user_id == user_id,
            SysRandomnessTaskPo.project_id == project_id,
        )
        return int(db.session.execute(stmt).scalar() or 0)

    @classmethod
    def select_status(cls, job_id: str) -> Optional[str]:
        stmt = select(SysRandomnessTaskPo.status).where(SysRandomnessTaskPo.job_id == job_id)
        return db.session.execute(stmt).scalar_one_or_none()

    @classmethod
    def select_result_json(cls, job_id: str) -> Optional[str]:
        stmt = select(SysRandomnessTaskPo.result_json).where(SysRandomnessTaskPo.job_id == job_id)
        return db.session.execute(stmt).scalar_one_or_none()

    @classmethod
    def select_by_job_id(cls, job_id: str) -> Optional[SysRandomnessTaskPo]:
        stmt = select(SysRandomnessTaskPo).where(SysRandomnessTaskPo.job_id == job_id)
        return db.session.execute(stmt).scalar_one_or_none()

    @classmethod
    def select_by_user(cls, user_id: int) -> List[SysRandomnessTaskPo]:
        stmt = (
            select(SysRandomnessTaskPo)
            .where(SysRandomnessTaskPo.user_id == user_id)
            .order_by(SysRandomnessTaskPo.started_at.desc())
        )
        return list(db.session.execute(stmt).scalars())

    @classmethod
    @Transactional(db.session)
    def insert_task(cls, values: Dict[str, Any]) -> None:
        if not values:
            return
        stmt = insert(SysRandomnessTaskPo).values(**values)
        db.session.execute(stmt)

    @classmethod
    @Transactional(db.session)
    def update_task(cls, job_id: str, values: Dict[str, Any]) -> int:
        if not values:
            return 0
        stmt = (
            update(SysRandomnessTaskPo)
            .where(SysRandomnessTaskPo.job_id == job_id)
            .values(**values)
        )
        result = db.session.execute(stmt)
        return int(result.rowcount or 0)

    @classmethod
    @Transactional(db.session)
    def delete_task(cls, job_id: str) -> int:
        stmt = delete(SysRandomnessTaskPo).where(SysRandomnessTaskPo.job_id == job_id)
        result = db.session.execute(stmt)
        return int(result.rowcount or 0)
