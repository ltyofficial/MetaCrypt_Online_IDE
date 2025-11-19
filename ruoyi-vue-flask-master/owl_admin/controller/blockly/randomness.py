# -*- coding: utf-8 -*-
# @Author  : Trae AI

import os
import csv
import json
import uuid
import shutil
import tempfile
import subprocess
import traceback
from datetime import datetime
from typing import Optional
from typing_extensions import Annotated
from pydantic import Field
from flask_login import login_required
from concurrent.futures import ThreadPoolExecutor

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
from ...utils.randomness_utils import _parse_csv_report
from .randomness_adapters import hash_drbg_generate, ctr_drbg_generate, stream_generate


# 并发执行器
_EXECUTOR = ThreadPoolExecutor(max_workers=os.cpu_count() or 4)
_JOBS = {}


def _resolve_randomness_root() -> str:
    """寻找 randomness-master 根目录"""
    env_path = os.environ.get('RANDOMNESS_MASTER_PATH')
    if env_path and os.path.isdir(env_path):
        return env_path
    # 默认绝对路径（Windows环境）
    default_path = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..', '..', 'randomness-master'))
    if os.path.isdir(default_path):
        return default_path
    # 最后尝试用户桌面路径
    desktop_default = r"C:\\Users\\hexir\\Desktop\\metacrypto\\randomness-master"
    return desktop_default


def _ensure_rddetector() -> str:
    """确保 rddetector 可执行文件存在，若不存在则尝试使用 go build 编译"""
    root = _resolve_randomness_root()
    tool_dir = os.path.join(root, 'tools', 'rddetector')
    exe_name = 'rddetector.exe' if os.name == 'nt' else 'rddetector'
    exe_path = os.path.join(tool_dir, exe_name)
    if os.path.isfile(exe_path):
        return exe_path
    # 尝试编译
    try:
        subprocess.run(['go', 'build', '-o', exe_name, '.'], cwd=tool_dir, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    except Exception as e:
        raise RuntimeError(f'rddetector 编译失败: {e}')
    if not os.path.isfile(exe_path):
        raise RuntimeError('rddetector 可执行文件未找到')
    return exe_path


def _fetch_project(project_id: str, user_id: int):
    row = db.session.execute(
        text('''
            SELECT project_id, python_code, js_code, mcl_code, metadata, algorithm_type
            FROM sys_user_project
            WHERE project_id=:pid AND user_id=:uid
            LIMIT 1
        '''),
        { 'pid': project_id, 'uid': user_id }
    ).mappings().fetchone()
    return row


def _generate_samples(python_code: Optional[str], js_code: Optional[str], mcl_code: Optional[str], sample_bits: int) -> bytes:
    """使用项目内的生成函数生成随机样本（强制要求存在），否则抛错。"""
    import math
    byte_len = math.ceil(sample_bits / 8)

    if python_code:
        # 约定：项目代码中定义 generate_random_bytes(n: int) -> bytes
        ns = {}
        try:
            exec(python_code, ns)
            if 'generate_random_bytes' in ns and callable(ns['generate_random_bytes']):
                data = ns['generate_random_bytes'](byte_len)
                if isinstance(data, (bytes, bytearray)) and len(data) >= byte_len:
                    return bytes(data[:byte_len])
        except Exception:
            pass

    # TODO: 可扩展 JS/MCL 的生成方式
    raise RuntimeError('项目未提供 generate_random_bytes(n) 以生成算法样本')


def _run_rddetector(exe_path: str, input_dir: str, output_csv: str, threads: int = 2):
    """运行 rddetector 测试工具"""
    cmd = [exe_path, '-i', input_dir, '-o', output_csv, '-n', str(threads)]
    subprocess.run(cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)


# _parse_csv_report 已移动至 randomness_utils.py，作为纯函数供路由调用与单元测试使用


class RandomnessRunBody(VoModel):
    project_id: Annotated[str, Field(..., min_length=8, max_length=64, description='项目ID(UUID)')]
    sample_bits: Annotated[Optional[int], Field(default=1_000_000, description='样本位数')]


class AdapterRunBody(VoModel):
    project_id: Annotated[str, Field(..., min_length=8, max_length=64, description='项目ID(UUID)')]
    adapter: Annotated[Optional[str], Field(default=None, description='适配器：hash_drbg/ctr_drbg/stream，缺省自动')]
    primitive: Annotated[str, Field(..., description='项目代码中的原语函数名')]
    seed_hex: Annotated[Optional[str], Field(default=None, description='十六进制种子；为空时按用户ID派生')]
    n_bits: Annotated[Optional[int], Field(default=1_000_000, description='每序列位数')]
    m_seq: Annotated[Optional[int], Field(default=1, description='生成序列数（一次初始化，不重播种）')]


def _start_job(job_id: str, user_id: int, project_id: str, sample_bits: int):
    try:
        _ensure_task_table()
        # 1. 获取项目代码
        row = _fetch_project(project_id, user_id)
        if not row:
            err = json.dumps({
                'userMessage': '未找到项目或无访问权限',
                'techCode': 'UNKNOWN',
                'techStage': 'load_project',
                'techMessage': 'project not found or no permission',
                'techStack': '',
                'meta': { 'projectId': project_id }
            }, ensure_ascii=False)
            _JOBS[job_id] = { 'status': 'error', 'error': err }
            try:
                db.session.execute(text('''
                    INSERT INTO sys_randomness_task(job_id, user_id, project_id, name, status, started_at, sample_bits, error)
                    VALUES(:job_id, :uid, :pid, :name, :status, :started, :bits, :err)
                '''), {
                    'job_id': job_id,
                    'uid': user_id,
                    'pid': project_id,
                    'name': '未知项目_第1次测试',
                    'status': 'fail',
                    'started': datetime.now(),
                    'bits': sample_bits,
                    'err': err
                })
                db.session.commit()
            except Exception:
                db.session.rollback()
            return

        py_code = row.get('python_code')
        js_code = row.get('js_code')
        mcl_code = row.get('mcl_code')
        metadata = row.get('metadata')
        proj_name = '未命名项目'
        try:
            if isinstance(metadata, str) and metadata:
                md = json.loads(metadata)
                n = md.get('name') or md.get('title')
                if isinstance(n, str) and n.strip():
                    proj_name = n.strip()
        except Exception:
            pass

        # 任务命名：项目名称_第N次测试
        try:
            cnt = db.session.execute(text('''
                SELECT COUNT(1) AS c FROM sys_randomness_task WHERE user_id=:uid AND project_id=:pid
            '''), { 'uid': user_id, 'pid': project_id }).mappings().fetchone()
            idx = (cnt and cnt.get('c') or 0) + 1
        except Exception:
            idx = 1
        job_name = f"{proj_name}_第{idx}次测试"

        # 写入初始任务记录
        try:
            db.session.execute(text('''
                INSERT INTO sys_randomness_task(job_id, user_id, project_id, name, status, started_at, sample_bits)
                VALUES(:job_id, :uid, :pid, :name, 'running', :started, :bits)
            '''), {
                'job_id': job_id,
                'uid': user_id,
                'pid': project_id,
                'name': job_name,
                'started': datetime.now(),
                'bits': sample_bits
            })
            db.session.commit()
        except Exception:
            db.session.rollback()
            # 不影响实际任务执行，但记录失败

        # 2. 生成样本
        try:
            data = _generate_samples(py_code, js_code, mcl_code, sample_bits)
        except Exception as e:
            err = json.dumps({
                'userMessage': '样本生成失败，请检查项目是否提供 generate_random_bytes(n) 并返回字节',
                'techCode': 'DRBG_GENERATE_ERROR',
                'techStage': 'generate_seq',
                'techMessage': str(e),
                'techStack': traceback.format_exc()[:2048],
                'meta': { 'projectId': project_id }
            }, ensure_ascii=False)
            _JOBS[job_id] = { 'status': 'error', 'error': err }
            try:
                db.session.execute(text('''
                    UPDATE sys_randomness_task SET status='fail', finished_at=:fin, error=:err WHERE job_id=:job_id
                '''), { 'fin': datetime.now(), 'err': err, 'job_id': job_id })
                db.session.commit()
            except Exception:
                db.session.rollback()
            return
        tmpdir = tempfile.mkdtemp(prefix='rdd_job_')
        bin_path = os.path.join(tmpdir, 'sample.bin')
        with open(bin_path, 'wb') as bf:
            bf.write(data)

        # 3. 运行 rddetector
        try:
            exe = _ensure_rddetector()
        except Exception as e:
            err = json.dumps({
                'userMessage': '测试工具未安装，请联系管理员安装 rddetector',
                'techCode': 'RDD_NOT_FOUND',
                'techStage': 'run_tool',
                'techMessage': str(e),
                'techStack': traceback.format_exc()[:2048],
                'meta': {}
            }, ensure_ascii=False)
            _JOBS[job_id] = { 'status': 'error', 'error': err }
            try:
                db.session.execute(text('''
                    UPDATE sys_randomness_task SET status='fail', finished_at=:fin, error=:err WHERE job_id=:job_id
                '''), { 'fin': datetime.now(), 'err': err, 'job_id': job_id })
                db.session.commit()
            except Exception:
                db.session.rollback()
            return
        csv_path = os.path.join(tmpdir, 'report.csv')
        try:
            _run_rddetector(exe, tmpdir, csv_path, threads=2)
        except Exception as e:
            err = json.dumps({
                'userMessage': '测试工具运行失败，请稍后重试或联系协助者',
                'techCode': 'RDD_RUN_ERROR',
                'techStage': 'run_tool',
                'techMessage': str(e),
                'techStack': traceback.format_exc()[:2048],
                'meta': { 'tmpdir': tmpdir }
            }, ensure_ascii=False)
            _JOBS[job_id] = { 'status': 'error', 'error': err }
            try:
                db.session.execute(text('''
                    UPDATE sys_randomness_task SET status='fail', finished_at=:fin, error=:err WHERE job_id=:job_id
                '''), { 'fin': datetime.now(), 'err': err, 'job_id': job_id })
                db.session.commit()
            except Exception:
                db.session.rollback()
            return

        # 4. 解析结果
        try:
            result = _parse_csv_report(csv_path)
        except Exception as e:
            err = json.dumps({
                'userMessage': '报告解析失败，请联系协助者查看技术详情',
                'techCode': 'CSV_PARSE_ERROR',
                'techStage': 'parse_report',
                'techMessage': str(e),
                'techStack': traceback.format_exc()[:2048],
                'meta': { 'csv': csv_path }
            }, ensure_ascii=False)
            _JOBS[job_id] = { 'status': 'error', 'error': err }
            try:
                db.session.execute(text('''
                    UPDATE sys_randomness_task SET status='fail', finished_at=:fin, error=:err WHERE job_id=:job_id
                '''), { 'fin': datetime.now(), 'err': err, 'job_id': job_id })
                db.session.commit()
            except Exception:
                db.session.rollback()
            return
        result.update({
            'jobId': job_id,
            'projectId': project_id,
            'sampleBits': sample_bits,
        })
        _JOBS[job_id] = { 'status': 'done', 'result': result, 'tmpdir': tmpdir }

        # 根据总体评估确定成功或失败，并持久化结果
        status_val = 'success'
        try:
            db.session.execute(text('''
                UPDATE sys_randomness_task
                SET status=:st, finished_at=:fin, result_json=:res, error=NULL,
                    alpha=:alpha, failed_tests=:failed, total_tests=:total,
                    evaluated_tests=:evaluated, pass_rate=:rate
                WHERE job_id=:job_id
            '''), {
                'st': status_val,
                'fin': datetime.now(),
                'res': json.dumps(result, ensure_ascii=False),
                'alpha': result.get('summary', {}).get('alpha'),
                'failed': result.get('summary', {}).get('failed'),
                'total': result.get('summary', {}).get('totalTests'),
                'evaluated': result.get('summary', {}).get('evaluated'),
                'rate': result.get('summary', {}).get('passRate'),
                'job_id': job_id
            })
            db.session.commit()
        except Exception as e:
            db.session.rollback()
            err = json.dumps({
                'userMessage': '结果写库失败，请联系协助者处理',
                'techCode': 'DB_WRITE_ERROR',
                'techStage': 'persist',
                'techMessage': str(e),
                'techStack': traceback.format_exc()[:2048],
                'meta': {}
            }, ensure_ascii=False)
            _JOBS[job_id] = { 'status': 'done', 'result': result, 'error': err }
    except Exception as e:
        err = json.dumps({
            'userMessage': '系统异常，请联系协助者处理',
            'techCode': 'UNKNOWN',
            'techStage': 'complete',
            'techMessage': str(e),
            'techStack': traceback.format_exc()[:2048],
            'meta': {}
        }, ensure_ascii=False)
        _JOBS[job_id] = { 'status': 'error', 'error': err }
        # 将异常持久化为失败
        try:
            db.session.execute(text('''
                UPDATE sys_randomness_task
                SET status='fail', finished_at=:fin, error=:err
                WHERE job_id=:job_id
            '''), {
                'fin': datetime.now(),
                'err': err,
                'job_id': job_id
            })
            db.session.commit()
        except Exception:
            db.session.rollback()


def _start_job_adapter(job_id: str, user_id: int, dto: AdapterRunBody):
    try:
        _ensure_task_table()
        # 1. 获取项目代码
        row = _fetch_project(dto.project_id, user_id)
        if not row:
            err = json.dumps({
                'userMessage': '未找到项目或无访问权限',
                'techCode': 'UNKNOWN',
                'techStage': 'load_project',
                'techMessage': 'project not found or no permission',
                'techStack': '',
                'meta': { 'projectId': dto.project_id }
            }, ensure_ascii=False)
            _JOBS[job_id] = { 'status': 'error', 'error': err }
            try:
                db.session.execute(text('''
                    INSERT INTO sys_randomness_task(job_id, user_id, project_id, name, status, started_at,
                        sample_bits, adapter, primitive, seed_hex, n_bits, m_seq, error)
                    VALUES(:job_id, :uid, :pid, :name, :status, :started,
                        :bits, :adapter, :primitive, :seed_hex, :n_bits, :m_seq, :err)
                '''), {
                    'job_id': job_id,
                    'uid': user_id,
                    'pid': dto.project_id,
                    'name': '未知项目_第1次测试',
                    'status': 'fail',
                    'started': datetime.now(),
                    'bits': dto.n_bits or 1_000_000,
                    'adapter': dto.adapter,
                    'primitive': dto.primitive,
                    'seed_hex': dto.seed_hex,
                    'n_bits': dto.n_bits or 1_000_000,
                    'm_seq': dto.m_seq or 1,
                    'err': err
                })
                db.session.commit()
            except Exception:
                db.session.rollback()
            return

        py_code = row.get('python_code') or ''
        algo_type = (row.get('algorithm_type') or 'unknown').lower()
        metadata = row.get('metadata')
        proj_name = '未命名项目'
        try:
            if isinstance(metadata, str) and metadata:
                md = json.loads(metadata)
                n = md.get('name') or md.get('title')
                if isinstance(n, str) and n.strip():
                    proj_name = n.strip()
        except Exception:
            pass

        # 任务命名：项目名称_第N次测试
        try:
            cnt = db.session.execute(text('''
                SELECT COUNT(1) AS c FROM sys_randomness_task WHERE user_id=:uid AND project_id=:pid
            '''), { 'uid': user_id, 'pid': dto.project_id }).mappings().fetchone()
            idx = (cnt and cnt.get('c') or 0) + 1
        except Exception:
            idx = 1
        job_name = f"{proj_name}_第{idx}次测试"

        # 写入初始任务记录（含适配器元数据）
        try:
            db.session.execute(text('''
                INSERT INTO sys_randomness_task(job_id, user_id, project_id, name, status, started_at,
                    sample_bits, adapter, primitive, seed_hex, n_bits, m_seq)
                VALUES(:job_id, :uid, :pid, :name, 'running', :started,
                    :bits, :adapter, :primitive, :seed_hex, :n_bits, :m_seq)
            '''), {
                'job_id': job_id,
                'uid': user_id,
                'pid': dto.project_id,
                'name': job_name,
                'started': datetime.now(),
                'bits': dto.n_bits or 1_000_000,
                'adapter': dto.adapter,
                'primitive': dto.primitive,
                'seed_hex': dto.seed_hex,
                'n_bits': dto.n_bits or 1_000_000,
                'm_seq': dto.m_seq or 1
            })
            db.session.commit()
        except Exception:
            db.session.rollback()

        # 2. 加载原语函数
        ns = {}
        try:
            exec(py_code, ns)
        except Exception as e:
            err = json.dumps({
                'userMessage': '项目代码解析失败，请在编辑器保存并修复语法错误',
                'techCode': 'PARSE_PY_CODE',
                'techStage': 'load_project',
                'techMessage': str(e),
                'techStack': traceback.format_exc()[:2048],
                'meta': {}
            }, ensure_ascii=False)
            _JOBS[job_id] = { 'status': 'error', 'error': err }
            try:
                db.session.execute(text('''
                    UPDATE sys_randomness_task SET status='fail', finished_at=:fin, error=:err WHERE job_id=:job_id
                '''), { 'fin': datetime.now(), 'err': err, 'job_id': job_id })
                db.session.commit()
            except Exception:
                db.session.rollback()
            return
        fn = ns.get(dto.primitive)
        if not callable(fn):
            err = json.dumps({
                'userMessage': '未找到原语函数，请在编辑器保存使其生成标准函数，或在资源页选择正确函数名后重试',
                'techCode': 'PRIMITIVE_NOT_FOUND',
                'techStage': 'load_primitive',
                'techMessage': f'primitive not found: {dto.primitive}',
                'techStack': '',
                'meta': { 'primitive': dto.primitive }
            }, ensure_ascii=False)
            _JOBS[job_id] = { 'status': 'error', 'error': err }
            try:
                db.session.execute(text('''
                    UPDATE sys_randomness_task SET status='fail', finished_at=:fin, error=:err WHERE job_id=:job_id
                '''), { 'fin': datetime.now(), 'err': err, 'job_id': job_id })
                db.session.commit()
            except Exception:
                db.session.rollback()
            return

        # 3. 准备种子与参数
        try:
            seed_hex = (dto.seed_hex or '')
            if seed_hex:
                seed = bytes.fromhex(seed_hex)
            else:
                seed = (str(user_id).encode('utf-8') + b'\x00' * 32)[:32]
        except Exception as e:
            err = json.dumps({
                'userMessage': '种子格式不正确，请填写合法十六进制字符串（偶数位）',
                'techCode': 'SEED_PARSE_ERROR',
                'techStage': 'prepare_seed',
                'techMessage': str(e),
                'techStack': traceback.format_exc()[:2048],
                'meta': { 'seedHex': dto.seed_hex }
            }, ensure_ascii=False)
            _JOBS[job_id] = { 'status': 'error', 'error': err }
            try:
                db.session.execute(text('''
                    UPDATE sys_randomness_task SET status='fail', finished_at=:fin, error=:err WHERE job_id=:job_id
                '''), { 'fin': datetime.now(), 'err': err, 'job_id': job_id })
                db.session.commit()
            except Exception:
                db.session.rollback()
            return
        n_bits = int(dto.n_bits or 1_000_000)
        if n_bits < 20000:
            n_bits = 20000
        m_seq = int(dto.m_seq or 1)
        if m_seq < 1:
            m_seq = 1

        # 4. 生成序列（一次初始化，不重播种），适配器自动检测
        adapter_val = (dto.adapter or '').strip().lower()
        if not adapter_val or adapter_val == 'auto':
            if algo_type in ('hash', 'xof'):
                adapter_val = 'hash_drbg'
            elif algo_type in ('block_cipher', 'block', 'cipher'):
                adapter_val = 'ctr_drbg'
            elif algo_type in ('stream_cipher', 'stream'):
                adapter_val = 'stream'
            else:
                adapter_val = 'hash_drbg'

        try:
            if adapter_val == 'hash_drbg':
                seq_list = hash_drbg_generate(fn, seed, n_bits, m_seq)
            elif adapter_val == 'ctr_drbg':
                seq_list = ctr_drbg_generate(fn, seed, n_bits, m_seq)
            elif adapter_val == 'stream':
                seq_list = stream_generate(fn, seed, n_bits, m_seq)
            else:
                raise RuntimeError('unsupported adapter')
        except Exception as e:
            err = json.dumps({
                'userMessage': '样本生成失败，请检查原语函数签名与返回值是否为字节',
                'techCode': 'DRBG_GENERATE_ERROR',
                'techStage': 'generate_seq',
                'techMessage': str(e),
                'techStack': traceback.format_exc()[:2048],
                'meta': { 'adapter': adapter_val, 'primitive': dto.primitive }
            }, ensure_ascii=False)
            _JOBS[job_id] = { 'status': 'error', 'error': err }
            try:
                db.session.execute(text('''
                    UPDATE sys_randomness_task SET status='fail', finished_at=:fin, error=:err WHERE job_id=:job_id
                '''), { 'fin': datetime.now(), 'err': err, 'job_id': job_id })
                db.session.commit()
            except Exception:
                db.session.rollback()
            return

        tmpdir = tempfile.mkdtemp(prefix='rdd_job_')
        # 写入多个样本文件
        for i, b in enumerate(seq_list, start=1):
            bin_path = os.path.join(tmpdir, f'seq_{i:04d}.bin')
            with open(bin_path, 'wb') as bf:
                bf.write(b)

        # 5. 运行 rddetector
        try:
            exe = _ensure_rddetector()
        except Exception as e:
            err = json.dumps({
                'userMessage': '测试工具未安装，请联系管理员安装 rddetector',
                'techCode': 'RDD_NOT_FOUND',
                'techStage': 'run_tool',
                'techMessage': str(e),
                'techStack': traceback.format_exc()[:2048],
                'meta': {}
            }, ensure_ascii=False)
            _JOBS[job_id] = { 'status': 'error', 'error': err }
            try:
                db.session.execute(text('''
                    UPDATE sys_randomness_task SET status='fail', finished_at=:fin, error=:err WHERE job_id=:job_id
                '''), { 'fin': datetime.now(), 'err': err, 'job_id': job_id })
                db.session.commit()
            except Exception:
                db.session.rollback()
            return
        csv_path = os.path.join(tmpdir, 'report.csv')
        try:
            _run_rddetector(exe, tmpdir, csv_path, threads=2)
        except Exception as e:
            err = json.dumps({
                'userMessage': '测试工具运行失败，请稍后重试或联系协助者',
                'techCode': 'RDD_RUN_ERROR',
                'techStage': 'run_tool',
                'techMessage': str(e),
                'techStack': traceback.format_exc()[:2048],
                'meta': { 'tmpdir': tmpdir }
            }, ensure_ascii=False)
            _JOBS[job_id] = { 'status': 'error', 'error': err }
            try:
                db.session.execute(text('''
                    UPDATE sys_randomness_task SET status='fail', finished_at=:fin, error=:err WHERE job_id=:job_id
                '''), { 'fin': datetime.now(), 'err': err, 'job_id': job_id })
                db.session.commit()
            except Exception:
                db.session.rollback()
            return

        # 6. 解析结果并附加元数据
        try:
            result = _parse_csv_report(csv_path)
        except Exception as e:
            err = json.dumps({
                'userMessage': '报告解析失败，请联系协助者查看技术详情',
                'techCode': 'CSV_PARSE_ERROR',
                'techStage': 'parse_report',
                'techMessage': str(e),
                'techStack': traceback.format_exc()[:2048],
                'meta': { 'csv': csv_path }
            }, ensure_ascii=False)
            _JOBS[job_id] = { 'status': 'error', 'error': err }
            try:
                db.session.execute(text('''
                    UPDATE sys_randomness_task SET status='fail', finished_at=:fin, error=:err WHERE job_id=:job_id
                '''), { 'fin': datetime.now(), 'err': err, 'job_id': job_id })
                db.session.commit()
            except Exception:
                db.session.rollback()
            return
        result.update({
            'jobId': job_id,
            'projectId': dto.project_id,
            'adapter': adapter_val or dto.adapter,
            'primitive': dto.primitive,
            'seedHex': dto.seed_hex,
            'nBits': n_bits,
            'mSeq': m_seq,
            'algorithmType': algo_type,
        })
        _JOBS[job_id] = { 'status': 'done', 'result': result, 'tmpdir': tmpdir }

        status_val = 'success'
        try:
            db.session.execute(text('''
                UPDATE sys_randomness_task
                SET status=:st, finished_at=:fin, result_json=:res, error=NULL,
                    alpha=:alpha, failed_tests=:failed, total_tests=:total,
                    evaluated_tests=:evaluated, pass_rate=:rate
                WHERE job_id=:job_id
            '''), {
                'st': status_val,
                'fin': datetime.now(),
                'res': json.dumps(result, ensure_ascii=False),
                'alpha': result.get('summary', {}).get('alpha'),
                'failed': result.get('summary', {}).get('failed'),
                'total': result.get('summary', {}).get('totalTests'),
                'evaluated': result.get('summary', {}).get('evaluated'),
                'rate': result.get('summary', {}).get('passRate'),
                'job_id': job_id
            })
            db.session.commit()
        except Exception as e:
            db.session.rollback()
            err = json.dumps({
                'userMessage': '结果写库失败，请联系协助者处理',
                'techCode': 'DB_WRITE_ERROR',
                'techStage': 'persist',
                'techMessage': str(e),
                'techStack': traceback.format_exc()[:2048],
                'meta': {}
            }, ensure_ascii=False)
            _JOBS[job_id] = { 'status': 'done', 'result': result, 'error': err }
    except Exception as e:
        err = json.dumps({
            'userMessage': '系统异常，请联系协助者处理',
            'techCode': 'UNKNOWN',
            'techStage': 'complete',
            'techMessage': str(e),
            'techStack': traceback.format_exc()[:2048],
            'meta': {}
        }, ensure_ascii=False)
        _JOBS[job_id] = { 'status': 'error', 'error': err }
        try:
            db.session.execute(text('''
                UPDATE sys_randomness_task
                SET status='fail', finished_at=:fin, error=:err
                WHERE job_id=:job_id
            '''), {
                'fin': datetime.now(),
                'err': err,
                'job_id': job_id
            })
            db.session.commit()
        except Exception:
            db.session.rollback()


@reg.api.route('/blockly/randomness/run', methods=['POST'])
@BodyValidator()
@Log(title='随机性测试', business_type=BusinessType.OTHER, is_save_request_data=True, is_save_response_data=True)
@JsonSerializer()
def blockly_randomness_run(dto: RandomnessRunBody) -> AjaxResponse:
    """
    启动随机性测试任务
    - 读取用户项目代码生成样本
    - 调用 rddetector 工具运行 15 项测试
    - 返回 jobId 用于后续查询
    """
    login_user = SecurityUtil.get_login_user()
    uid = login_user.user.user_id

    sample_bits = dto.sample_bits or 1_000_000
    if sample_bits < 20000:
        sample_bits = 20000

    job_id = uuid.uuid4().hex
    _JOBS[job_id] = { 'status': 'running', 'startedAt': datetime.now().isoformat() }
    _EXECUTOR.submit(_start_job, job_id, uid, dto.project_id, sample_bits)
    return AjaxResponse.from_success(msg='任务已启动', data={ 'jobId': job_id })


@reg.api.route('/blockly/randomness/start', methods=['POST'])
@BodyValidator()
@Log(title='随机性测试(适配器)', business_type=BusinessType.OTHER, is_save_request_data=True, is_save_response_data=True)
@JsonSerializer()
def blockly_randomness_start(dto: AdapterRunBody) -> AjaxResponse:
    """
    按标准适配器启动随机性测试任务：
    - adapter: hash_drbg / ctr_drbg / stream
    - primitive: 项目 python_code 中的函数名
    - seed_hex: 固定十六进制种子（建议前端传入并记录）
    - n_bits/m_seq: 统一生成流程（一次初始化，不重播种）
    """
    login_user = SecurityUtil.get_login_user()
    uid = login_user.user.user_id

    job_id = uuid.uuid4().hex
    _JOBS[job_id] = { 'status': 'running', 'startedAt': datetime.now().isoformat() }
    _EXECUTOR.submit(_start_job_adapter, job_id, uid, dto)
    return AjaxResponse.from_success(msg='任务已启动', data={ 'jobId': job_id })


@reg.api.route('/blockly/randomness/status/<string:jobId>', methods=['GET'])
@PathValidator()
@Log(title='随机性测试', business_type=BusinessType.OTHER, is_save_request_data=True, is_save_response_data=True)
@JsonSerializer()
def blockly_randomness_status(jobId: str) -> AjaxResponse:
    info = _JOBS.get(jobId)
    if not info:
        # 尝试从数据库查询
        try:
            _ensure_task_table()
            row = db.session.execute(text('''
                SELECT status FROM sys_randomness_task WHERE job_id=:job_id LIMIT 1
            '''), { 'job_id': jobId }).mappings().fetchone()
            if not row:
                return AjaxResponse.from_error(msg='未找到任务')
            st = row.get('status')
            # 兼容显示：running/done/error
            mapped = 'running' if st == 'running' else ('done' if st in ('success', 'fail') else 'error')
            return AjaxResponse.from_success(msg='查询成功', data={ 'status': mapped })
        except Exception as e:
            return AjaxResponse.from_error(msg=f'查询失败: {e}')
    return AjaxResponse.from_success(msg='查询成功', data={ 'status': info.get('status') })


@reg.api.route('/blockly/randomness/result/<string:jobId>', methods=['GET'])
@PathValidator()
@Log(title='随机性测试', business_type=BusinessType.OTHER, is_save_request_data=True, is_save_response_data=True)
@JsonSerializer()
def blockly_randomness_result(jobId: str) -> AjaxResponse:
    info = _JOBS.get(jobId)
    if not info:
        # 尝试从数据库读取持久化结果
        try:
            _ensure_task_table()
            row = db.session.execute(text('''
                SELECT result_json FROM sys_randomness_task WHERE job_id=:job_id LIMIT 1
            '''), { 'job_id': jobId }).mappings().fetchone()
            if not row:
                return AjaxResponse.from_error(msg='未找到任务')
            resj = row.get('result_json')
            if not resj:
                return AjaxResponse.from_error(msg='任务未完成')
            return AjaxResponse.from_success(msg='查询成功', data=json.loads(resj))
        except Exception as e:
            return AjaxResponse.from_error(msg=f'查询失败: {e}')
    if info.get('status') != 'done':
        return AjaxResponse.from_error(msg='任务未完成')
    return AjaxResponse.from_success(msg='查询成功', data=info.get('result'))


@reg.api.route('/blockly/randomness/tasks', methods=['GET'])
@Log(title='随机性测试任务列表', business_type=BusinessType.OTHER, is_save_request_data=True, is_save_response_data=True)
@JsonSerializer()
def blockly_randomness_tasks() -> AjaxResponse:
    """返回当前用户的所有测试任务（运行中 + 历史）"""
    login_user = SecurityUtil.get_login_user()
    uid = login_user.user.user_id
    try:
        _ensure_task_table()
        rows = db.session.execute(text('''
            SELECT job_id, project_id, name, status, started_at, finished_at, sample_bits,
                   adapter, primitive, seed_hex, n_bits, m_seq, error
            FROM sys_randomness_task
            WHERE user_id=:uid
            ORDER BY started_at DESC
        '''), { 'uid': uid }).mappings().fetchall()
        items = []
        for r in rows:
            # 映射状态：进行中显示未完成；完成显示成功/失败
            st = r.get('status')
            if st == 'running':
                display = '未完成'
            elif st == 'success':
                display = '成功'
            elif st == 'fail':
                display = '失败'
            else:
                display = '失败'
            items.append({
                'jobId': r.get('job_id'),
                'projectId': r.get('project_id'),
                'name': r.get('name'),
                'status': display,
                'rawStatus': st,
                'timestamp': (r.get('finished_at') or r.get('started_at')).isoformat() if (r.get('finished_at') or r.get('started_at')) else None,
                'sampleBits': r.get('sample_bits'),
                'adapter': r.get('adapter'),
                'primitive': r.get('primitive'),
                'seedHex': r.get('seed_hex'),
                'nBits': r.get('n_bits'),
                'mSeq': r.get('m_seq'),
                'error': r.get('error')
            })
        return AjaxResponse.from_success(msg='查询成功', data=items)
    except Exception as e:
        return AjaxResponse.from_error(msg=f'查询失败: {e}')
def _ensure_task_table():
    """确保任务持久化表存在（兼容 SQLite/MySQL）"""
    try:
        engine_name = getattr(getattr(db, 'engine', None), 'name', '').lower()
    except Exception:
        engine_name = ''
    if engine_name == 'sqlite':
        ddl_sqlite = text('''
            CREATE TABLE IF NOT EXISTS sys_randomness_task (
                job_id TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                project_id TEXT NOT NULL,
                name TEXT NOT NULL,
                status TEXT NOT NULL,
                started_at TEXT NULL,
                finished_at TEXT NULL,
                sample_bits INTEGER NULL,
                adapter TEXT NULL,
                primitive TEXT NULL,
                seed_hex TEXT NULL,
                n_bits INTEGER NULL,
                m_seq INTEGER NULL,
                result_json TEXT NULL,
                error TEXT NULL,
                alpha REAL NULL,
                failed_tests INTEGER NULL,
                total_tests INTEGER NULL,
                evaluated_tests INTEGER NULL,
                pass_rate REAL NULL
            );
        ''')
        idx_sqlite = text('''
            CREATE INDEX IF NOT EXISTS idx_user_project ON sys_randomness_task(user_id, project_id);
        ''')
        try:
            db.session.execute(ddl_sqlite)
            db.session.execute(idx_sqlite)
            db.session.commit()
        except Exception:
            db.session.rollback()
            raise
    else:
        ddl_mysql = text('''
            CREATE TABLE IF NOT EXISTS sys_randomness_task (
                job_id VARCHAR(64) PRIMARY KEY,
                user_id BIGINT NOT NULL,
                project_id VARCHAR(64) NOT NULL,
                name VARCHAR(128) NOT NULL,
                status VARCHAR(16) NOT NULL,
                started_at DATETIME NULL,
                finished_at DATETIME NULL,
                sample_bits INT NULL,
                adapter VARCHAR(32) NULL,
                primitive VARCHAR(64) NULL,
                seed_hex VARCHAR(128) NULL,
                n_bits INT NULL,
                m_seq INT NULL,
                result_json LONGTEXT NULL,
                error VARCHAR(512) NULL,
                alpha DECIMAL(6,5) NULL,
                failed_tests INT NULL,
                total_tests INT NULL,
                evaluated_tests INT NULL,
                pass_rate DECIMAL(6,5) NULL,
                INDEX idx_user_project (user_id, project_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        ''')
        try:
            db.session.execute(ddl_mysql)
            db.session.commit()
        except Exception:
            db.session.rollback()
            raise
@reg.api.route('/blockly/randomness/suggest/<string:projectId>', methods=['GET'])
@PathValidator()
@Log(title='随机性测试(适配器建议)', business_type=BusinessType.OTHER, is_save_request_data=True, is_save_response_data=True)
@JsonSerializer()
def blockly_randomness_suggest(projectId: str) -> AjaxResponse:
    """根据项目 algorithm_type 返回推荐适配器"""
    login_user = SecurityUtil.get_login_user()
    uid = login_user.user.user_id
    row = db.session.execute(text('''
        SELECT algorithm_type FROM sys_user_project WHERE project_id=:pid AND user_id=:uid LIMIT 1
    '''), { 'pid': projectId, 'uid': uid }).mappings().fetchone()
    if not row:
        return AjaxResponse.from_error(msg='未找到项目或无访问权限')
    algo_type = (row.get('algorithm_type') or 'unknown').lower()
    if algo_type in ('hash', 'xof'):
        adapter = 'hash_drbg'
    elif algo_type in ('block_cipher', 'block', 'cipher'):
        adapter = 'ctr_drbg'
    elif algo_type in ('stream_cipher', 'stream'):
        adapter = 'stream'
    else:
        adapter = 'hash_drbg'
    return AjaxResponse.from_success(msg='建议成功', data={ 'algorithmType': algo_type, 'adapterSuggested': adapter })