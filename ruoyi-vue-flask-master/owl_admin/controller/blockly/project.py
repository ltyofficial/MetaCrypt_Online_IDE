# -*- coding: utf-8 -*-
# @Author  : Trae AI

import json
from datetime import datetime
from typing import Any, Dict, List, Optional
from typing_extensions import Annotated
from pydantic import Field
from flask_login import login_required
from sqlalchemy import text

from owl_common.base.model import AjaxResponse, VoModel
from owl_common.descriptor.serializer import JsonSerializer
from owl_common.descriptor.validator import BodyValidator, PathValidator
from owl_common.domain.enum import BusinessType
from owl_common.utils import security_util as SecurityUtil
from owl_framework.descriptor.log import Log
from owl_framework.descriptor.permission import HasPerm, PreAuthorize

from ... import reg
from ...ext import db


def _ajax_success(msg: str, data: Any = "") -> AjaxResponse:
    return AjaxResponse.from_success(msg=msg, data=data)  # type: ignore[arg-type]


def _current_user_id() -> Optional[int]:
    login_user = SecurityUtil.get_login_user()
    user_obj = getattr(login_user, 'user', None) if login_user else None
    if user_obj is None:
        return None
    user_id = getattr(user_obj, 'user_id', None)
    return int(user_id) if user_id is not None else None


def _safe_metadata(raw: Any) -> Optional[Dict[str, Any]]:
    if isinstance(raw, str) and raw:
        try:
            parsed = json.loads(raw)
            return parsed if isinstance(parsed, dict) else None
        except Exception:
            return None
    return None


def _result_rowcount(result: Any) -> int:
    rc = getattr(result, 'rowcount', None)
    return int(rc) if rc is not None else 0


class ProjectSaveBody(VoModel):
    """项目保存请求体"""
    project_id: Annotated[str, Field(..., min_length=8, max_length=64, description='项目ID(UUID)')]
    python_code: Annotated[Optional[str], Field(default=None, description='Python代码')]
    js_code: Annotated[Optional[str], Field(default=None, description='JavaScript代码')]
    mcl_code: Annotated[Optional[str], Field(default=None, description='MCL代码')]
    metadata: Annotated[Optional[dict], Field(default=None, description='项目元数据(JSON)')]


@reg.api.route('/blockly/project/save', methods=['POST'])
@BodyValidator()
@login_required
@PreAuthorize(HasPerm("blockly:project:save"))
@Log(title='区块项目', business_type=BusinessType.UPDATE, is_save_request_data=True, is_save_response_data=True)
@JsonSerializer()
def blockly_project_save(dto: ProjectSaveBody) -> AjaxResponse:
    """
    保存/更新区块项目代码
    - 需要登录
    - 操作记录写入操作日志
    - 若记录存在则更新，否则插入
    """
    uid = _current_user_id()
    if uid is None:
        return AjaxResponse.from_error(msg='未登录或会话已失效')
    now = datetime.now()

    meta_json = None
    if dto.metadata is not None:
        try:
            meta_json = json.dumps(dto.metadata, ensure_ascii=False)
        except Exception:
            meta_json = None
    algo = None
    try:
        if isinstance(dto.metadata, dict):
            a = dto.metadata.get('algorithm_type')
            if isinstance(a, str) and a:
                algo = a
    except Exception:
        algo = None

    try:
        # 判断是否存在记录
        row = db.session.execute(
            text('SELECT project_id FROM sys_user_project WHERE project_id=:pid LIMIT 1'),
            { 'pid': dto.project_id }
        ).fetchone()

        if row:
            # 更新记录
            db.session.execute(
                text('''
                    UPDATE sys_user_project
                    SET user_id=:uid,
                        update_time=:ut,
                        python_code=:py,
                        js_code=:js,
                        mcl_code=:mcl,
                        metadata=:meta,
                        algorithm_type=:algo
                    WHERE project_id=:pid
                '''),
                {
                    'uid': uid,
                    'ut': now,
                    'py': dto.python_code,
                    'js': dto.js_code,
                    'mcl': dto.mcl_code,
                    'meta': meta_json,
                    'algo': algo,
                    'pid': dto.project_id,
                }
            )
        else:
            # 插入记录
            db.session.execute(
                text('''
                    INSERT INTO sys_user_project
                    (project_id, user_id, create_time, update_time, python_code, js_code, mcl_code, metadata, algorithm_type)
                    VALUES (:pid, :uid, :ct, :ut, :py, :js, :mcl, :meta, :algo)
                '''),
                {
                    'pid': dto.project_id,
                    'uid': uid,
                    'ct': now,
                    'ut': now,
                    'py': dto.python_code,
                    'js': dto.js_code,
                    'mcl': dto.mcl_code,
                    'meta': meta_json,
                    'algo': algo,
                }
            )

        db.session.commit()
        return AjaxResponse.from_success(msg='保存成功')
    except Exception as e:
        db.session.rollback()
        return AjaxResponse.from_error(msg='保存失败', data=str(e))


@reg.api.route('/blockly/project/get/<string:projectId>', methods=['GET'])
@PathValidator()
@login_required
@PreAuthorize(HasPerm("blockly:project:query"))
@Log(title='区块项目', business_type=BusinessType.OTHER, is_save_request_data=True, is_save_response_data=True)
@JsonSerializer()
def blockly_project_get(projectId: str) -> AjaxResponse:
    """
    按ID查询区块项目代码与元数据
    - 需要登录
    - 仅返回当前用户拥有的项目
    """
    try:
        uid = _current_user_id()
        if uid is None:
            return AjaxResponse.from_error(msg='未登录或会话已失效')

        row = db.session.execute(
            text('''
                SELECT project_id, user_id, create_time, update_time,
                       python_code, js_code, mcl_code, metadata
                FROM sys_user_project
                WHERE project_id=:pid AND user_id=:uid
                LIMIT 1
            '''),
            { 'pid': projectId, 'uid': uid }
        ).mappings().fetchone()

        if not row:
            data = {
                'project_id': projectId,
                'python_code': None,
                'js_code': None,
                'mcl_code': None,
                'metadata': {},
                'create_time': None,
                'update_time': None,
            }
            return _ajax_success('未找到记录，返回默认数据', data)

        meta = _safe_metadata(row.get('metadata')) or {}

        data = {
            'project_id': row.get('project_id'),
            'python_code': row.get('python_code'),
            'js_code': row.get('js_code'),
            'mcl_code': row.get('mcl_code'),
            'metadata': meta,
            'create_time': row.get('create_time'),
            'update_time': row.get('update_time'),
        }

        return _ajax_success('查询成功', data)
    except Exception as e:
        return AjaxResponse.from_error(msg='查询失败', data=str(e))


class ProjectRenameBody(VoModel):
    """项目重命名请求体"""
    project_id: Annotated[str, Field(..., min_length=8, max_length=64, description='项目ID(UUID)')]
    name: Annotated[str, Field(..., min_length=1, max_length=128, description='新的项目名称')]


@reg.api.route('/blockly/project/list', methods=['GET'])
@login_required
@PreAuthorize(HasPerm("blockly:project:query"))
@Log(title='区块项目', business_type=BusinessType.OTHER, is_save_request_data=True, is_save_response_data=True)
@JsonSerializer()
def blockly_project_list() -> AjaxResponse:
    """
    查询当前用户的区块项目列表
    - 需要登录
    - 仅返回当前用户拥有的项目
    - 返回精简的项目元数据
    """
    try:
        uid = _current_user_id()
        if uid is None:
            return AjaxResponse.from_error(msg='未登录或会话已失效')

        rows = db.session.execute(
            text('''
                SELECT project_id, update_time, metadata
                FROM sys_user_project
                WHERE user_id=:uid
                ORDER BY update_time DESC
            '''),
            { 'uid': uid }
        ).mappings().fetchall()

        items: List[Dict[str, Any]] = []
        for row in rows:
            meta = _safe_metadata(row.get('metadata')) or {}
            name = meta.get('name') or '未命名'
            language = meta.get('language') or 'python'
            items.append({
                'projectId': row.get('project_id'),
                'name': name,
                'language': language,
                'updateTime': row.get('update_time')
            })

        return _ajax_success('查询成功', items)
    except Exception as e:
        return AjaxResponse.from_error(msg='查询失败', data=str(e))


@reg.api.route('/blockly/project/rename', methods=['PUT'])
@BodyValidator()
@login_required
@PreAuthorize(HasPerm("blockly:project:save"))
@Log(title='区块项目', business_type=BusinessType.UPDATE, is_save_request_data=True, is_save_response_data=True)
@JsonSerializer()
def blockly_project_rename(dto: ProjectRenameBody) -> AjaxResponse:
    """
    重命名项目（更新 metadata.name）
    - 需要登录
    - 仅允许修改当前用户拥有的项目
    """
    try:
        uid = _current_user_id()
        if uid is None:
            return AjaxResponse.from_error(msg='未登录或会话已失效')
        now = datetime.now()

        # 查询现有 metadata 仅在当前用户下
        row = db.session.execute(
            text('''
                SELECT metadata FROM sys_user_project
                WHERE project_id=:pid AND user_id=:uid
                LIMIT 1
            '''),
            { 'pid': dto.project_id, 'uid': uid }
        ).mappings().fetchone()

        if not row:
            return AjaxResponse.from_error(msg='未找到项目或无访问权限')

        meta = _safe_metadata(row.get('metadata')) or {}
        meta['name'] = dto.name
        meta_json = None
        try:
            meta_json = json.dumps(meta, ensure_ascii=False)
        except Exception:
            meta_json = None

        db.session.execute(
            text('''
                UPDATE sys_user_project
                SET metadata=:meta, update_time=:ut
                WHERE project_id=:pid AND user_id=:uid
            '''),
            { 'meta': meta_json, 'ut': now, 'pid': dto.project_id, 'uid': uid }
        )
        db.session.commit()
        return _ajax_success('重命名成功')
    except Exception as e:
        db.session.rollback()
        return AjaxResponse.from_error(msg='重命名失败', data=str(e))


@reg.api.route('/blockly/project/delete/<string:projectId>', methods=['DELETE'])
@PathValidator()
@login_required
@PreAuthorize(HasPerm("blockly:project:save"))
@Log(title='区块项目', business_type=BusinessType.DELETE, is_save_request_data=True, is_save_response_data=True)
@JsonSerializer()
def blockly_project_delete(projectId: str) -> AjaxResponse:
    """
    删除项目（仅限当前用户拥有的项目）
    """
    try:
        uid = _current_user_id()
        if uid is None:
            return AjaxResponse.from_error(msg='未登录或会话已失效')

        result = db.session.execute(
            text('''
                DELETE FROM sys_user_project
                WHERE project_id=:pid AND user_id=:uid
            '''),
            { 'pid': projectId, 'uid': uid }
        )
        affected = _result_rowcount(result)
        db.session.commit()

        if affected and affected > 0:
            return _ajax_success('删除成功', { 'projectId': projectId })
        else:
            return AjaxResponse.from_error(msg='未找到项目或无访问权限')
    except Exception as e:
        db.session.rollback()
        return AjaxResponse.from_error(msg='删除失败', data=str(e))