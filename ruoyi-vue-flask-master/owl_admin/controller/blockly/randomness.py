# -*- coding: utf-8 -*-
# @Author  : Trae AI
# @Updated : 云原生架构改造 - 使用 Celery 分布式任务队列

import os
import json
import uuid
import tempfile
import subprocess
import traceback
from datetime import datetime
from typing import Optional, Any, Dict, List, Callable, cast
from typing_extensions import Annotated
from pydantic import Field
from flask import current_app, Flask
from concurrent.futures import ThreadPoolExecutor

from sqlalchemy import text

from owl_common.base.model import AjaxResponse, VoModel
from owl_common.descriptor.serializer import JsonSerializer
from owl_common.descriptor.validator import BodyValidator, PathValidator
from owl_common.domain.enum import BusinessType
from owl_common.utils import security_util as SecurityUtil
from owl_framework.descriptor.log import Log

from ... import reg
from ...ext import db
from ...utils.randomness_utils import _parse_csv_report
from ...utils.task_routing import route_task, route_randomness_task
from .randomness_adapters import raw_generate
from owl_system.mapper.sys_randomness_task import SysRandomnessTaskMapper

# Celery 任务导入 - 必须先导入 celery app 确保配置正确
from owl_admin.celery_app import celery as celery_app
from owl_admin.tasks.randomness_tasks import run_randomness_test as celery_run_randomness_test

# ============================================================
# 云原生架构：使用 Celery 分布式任务队列
# 支持智能路由：根据任务规模自动选择 GPU/CPU 队列
# ============================================================
_EXECUTOR = ThreadPoolExecutor(max_workers=os.cpu_count() or 4)
_JOBS = {}  # 内存缓存，用于快速查询（Celery 模式下仅作辅助）

# 是否启用 Celery（可通过环境变量控制）
CELERY_ENABLED = os.environ.get('CELERY_ENABLED', '1').strip().lower() in ('1', 'true', 'yes')


def _submit_async(fn, *args, **kwargs):
    """在后台线程执行函数时自动附带 Flask 应用上下文。"""
    app = cast(Flask, getattr(current_app, '_get_current_object', lambda: current_app)())

    def _runner():
        with app.app_context():
            fn(*args, **kwargs)

    return _EXECUTOR.submit(_runner)


def _ajax_success(msg: str, data: Any) -> AjaxResponse:
    return AjaxResponse.from_success(msg=msg, data=data)  # type: ignore[arg-type]


def _safe_insert_task(values: Dict[str, Any]) -> None:
    if not values:
        return
    try:
        SysRandomnessTaskMapper.insert_task(values)
    except Exception as exc:
        job_id = values.get('job_id')
        current_app.logger.exception('randomness task insert failed (job=%s)', job_id)


def _safe_update_task(job_id: str, values: Dict[str, Any]) -> None:
    if not values:
        return
    try:
        SysRandomnessTaskMapper.update_task(job_id, values)
    except Exception as exc:
        current_app.logger.exception('randomness task update failed (job=%s)', job_id)


def _resolve_randomness_root() -> str:
    """寻找 randomness-master 根目录"""
    # 优先：环境变量指定
    env_root = os.environ.get('RANDOMNESS_ROOT', '').strip()
    if env_root and os.path.isdir(env_root):
        return env_root
    # Docker 环境：/app/randomness-master
    docker_path = '/app/randomness-master'
    if os.path.isdir(docker_path):
        return docker_path
    # 与本项目同级的 randomness-master 目录
    default_path = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..', '..', 'randomness-master'))
    if os.path.isdir(default_path):
        return default_path
    # 回退：当前用户桌面下的 metacrypto/randomness-master
    desktop_default = os.path.join(os.path.expanduser('~'), 'Desktop', 'metacrypto', 'randomness-master')
    return desktop_default


def _ensure_rddetector() -> str:
    """确保 rddetector 可执行文件存在，若不存在则尝试使用 go build 编译"""
    root = _resolve_randomness_root()
    tool_dir = os.path.join(root, 'tools', 'rddetector')
    exe_name = 'rddetector.exe' if os.name == 'nt' else 'rddetector'
    override_path = (os.environ.get('RDD_EXEC_PATH') or '').strip()
    candidates = [override_path] if override_path else []
    candidates += [
        os.path.join(tool_dir, 'rddetector.exe'),
        os.path.join(tool_dir, 'rddetector'),
    ]
    exe_path = os.path.join(tool_dir, exe_name)
    force = (os.environ.get('RDD_FORCE_REBUILD', '').strip() == '1')
    if not force:
        for cand in candidates:
            if cand and os.path.isfile(cand):
                return cand
    # 尝试编译（启用 CGO 并确保 DLL 路径可见）
    try:
        env = os.environ.copy()
        env['CGO_ENABLED'] = '1'
        bin_dir = os.path.join(_resolve_randomness_root(), 'gpu', 'bin')
        env['PATH'] = bin_dir + os.pathsep + env.get('PATH', '')
        proc = subprocess.run(
            ['go', 'build', '-o', exe_name, '.'],
            cwd=tool_dir,
            env=env,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        )
        if proc.returncode != 0:
            msg = (proc.stderr or proc.stdout or '').strip() or f'returncode {proc.returncode}'
            raise RuntimeError(f'rddetector 编译失败: {msg}')
    except Exception as e:
        raise RuntimeError(f'rddetector 编译失败: {e}')
    for cand in candidates + [exe_path]:
        if cand and os.path.isfile(cand):
            return cand
    raise RuntimeError('rddetector 可执行文件未找到（已尝试: %s）' % ', '.join(candidates + [exe_path]))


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


def _run_rddetector(exe_path: str, input_dir: str, output_csv: str, threads: int = 2):
    """运行 rddetector 测试工具，返回 (stdout, stderr) 文本"""
    cmd = [exe_path, '-i', input_dir, '-o', output_csv, '-n', str(threads)]
    env = os.environ.copy()
    # 确保运行时能找到 lcplt_cuda.dll
    bin_dir = os.path.join(_resolve_randomness_root(), 'gpu', 'bin')
    env['PATH'] = bin_dir + os.pathsep + env.get('PATH', '')
    # 强制 GPU 路径并放宽最小比特阈值，确保 TIMINGS 可写入日志供前端展示
    env.setdefault('LCPLT_GPU', 'gpu')
    env.setdefault('LCPLT_MIN_BITS', '0')
    proc = subprocess.run(cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env)
    if not os.path.isfile(output_csv):
        raise RuntimeError('rddetector 未生成报告（请确保样本位数为 20000/1000000/100000000）')
    out = (proc.stdout or b'').decode('utf-8', errors='ignore')
    err = (proc.stderr or b'').decode('utf-8', errors='ignore')
    return out, err


def _infer_lcplt_method(sample_bits: int, stdout_text: str, stderr_text: str) -> str:
    """根据日志与环境判定 LC-PLT 使用模式：优先依据 TIMINGS 行，其次回退为 CPU"""
    text = (stdout_text or '') + '\n' + (stderr_text or '')
    timings_present = 'TIMINGS total=' in text
    fallback = 'GPU fallback' in text
    if timings_present:
        return 'lcplt-gpu'
    if fallback:
        return 'lcplt-cpu'
    # 无计时行与无回退日志时，进一步检查 CGO 与 DLL 可用性，不满足则认定 CPU
    cgo_enabled = (os.environ.get('CGO_ENABLED', '').strip() == '1')
    dll_path = os.path.join(_resolve_randomness_root(), 'gpu', 'bin', 'lcplt_cuda.dll')
    dll_exists = os.path.isfile(dll_path)
    if not cgo_enabled or not dll_exists:
        return 'lcplt-cpu'
    # 若仍无法判定，保守返回 CPU，避免误报 GPU
    return 'lcplt-cpu'


def _extract_lcplt_timings(stdout_text: str, stderr_text: str) -> Dict[str, float]:
    import re
    ret = {}
    text = (stdout_text or '') + '\n' + (stderr_text or '')
    m = re.findall(r"\[lcplt\] TIMINGS total=([0-9.]+) h2d=([0-9.]+) kernel=([0-9.]+) d2h=([0-9.]+)", text)
    if m:
        try:
            t, h, k, d = m[-1]
            ret = {
                'total_ms': float(t),
                'h2d_ms': float(h),
                'kernel_ms': float(k),
                'd2h_ms': float(d),
            }
        except Exception:
            ret = {}
    return ret


# _parse_csv_report 已移动至 randomness_utils.py，作为纯函数供路由调用与单元测试使用


class AdapterRunBody(VoModel):
    project_id: Annotated[str, Field(..., min_length=8, max_length=64, description='项目ID(UUID)')]
    primitive: Annotated[str, Field(..., description='项目代码中的原语函数名')]
    seed_hex: Annotated[Optional[str], Field(default=None, description='十六进制种子；为空时按用户ID派生')]
    n_bits: Annotated[Optional[int], Field(default=1_000_000, description='每序列位数')]
    m_seq: Annotated[Optional[int], Field(default=1, description='生成序列数（一次初始化，不重播种）')]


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
            _safe_insert_task({
                'job_id': job_id,
                'user_id': user_id,
                'project_id': dto.project_id,
                'name': '未知项目_第1次测试',
                'status': 'fail',
                'started_at': datetime.now(),
                'sample_bits': dto.n_bits or 1_000_000,
                'adapter': dto.adapter,
                'primitive': dto.primitive,
                'seed_hex': dto.seed_hex,
                'n_bits': dto.n_bits or 1_000_000,
                'm_seq': dto.m_seq or 1,
                'error': err,
            })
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
            count_val = SysRandomnessTaskMapper.count_by_user_project(user_id, dto.project_id)
            idx = count_val + 1
        except Exception:
            idx = 1
        job_name = f"{proj_name}_第{idx}次测试"

        # 写入初始任务记录
        _safe_insert_task({
            'job_id': job_id,
            'user_id': user_id,
            'project_id': dto.project_id,
            'name': job_name,
            'status': 'running',
            'started_at': datetime.now(),
            'sample_bits': dto.n_bits or 1_000_000,
            'primitive': dto.primitive,
            'seed_hex': dto.seed_hex,
            'n_bits': dto.n_bits or 1_000_000,
            'm_seq': dto.m_seq or 1,
        })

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
            _safe_update_task(job_id, {
                'status': 'fail',
                'finished_at': datetime.now(),
                'error': err,
            })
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
            _safe_update_task(job_id, {
                'status': 'fail',
                'finished_at': datetime.now(),
                'error': err,
            })
            return
        primitive_fn = cast(Callable[..., bytes], fn)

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
            _safe_update_task(job_id, {
                'status': 'fail',
                'finished_at': datetime.now(),
                'error': err,
            })
            return
        n_bits = int(dto.n_bits or 1_000_000)
        # 规范化 n_bits：保留用户输入值，仅设置下限和上限
        if n_bits < 20000:
            n_bits = 20000  # 最小 20K bits
        elif n_bits > 100_000_000:
            n_bits = 100_000_000  # 最大 100M bits
        # 其他值保留原样（如 10M bits）
        m_seq = int(dto.m_seq or 1)
        if m_seq < 1:
            m_seq = 1

        # 4. 生成序列（一次初始化，不重播种），固定使用 raw 直通
        adapter_val = 'raw'

        try:
            seq_list = raw_generate(primitive_fn, seed, n_bits, m_seq)
        except Exception as e:
            err = json.dumps({
                'userMessage': '样本生成失败，请检查原语函数签名与返回值是否为字节',
                'techCode': 'GENERATE_ERROR',
                'techStage': 'generate_seq',
                'techMessage': str(e),
                'techStack': traceback.format_exc()[:2048],
                'meta': { 'adapter': adapter_val, 'primitive': dto.primitive }
            }, ensure_ascii=False)
            _JOBS[job_id] = { 'status': 'error', 'error': err }
            _safe_update_task(job_id, {
                'status': 'fail',
                'finished_at': datetime.now(),
                'error': err,
            })
            return

        tmpdir = tempfile.mkdtemp(prefix='rdd_job_')
        # 写入多个样本文件
        for i, b in enumerate(seq_list, start=1):
            bin_path = os.path.join(tmpdir, f'seq_{i:04d}.bin')
            with open(bin_path, 'wb') as bf:
                bf.write(b)

        # 5. 运行 rddetector
        try:
            os.environ['RDD_FORCE_REBUILD'] = '1'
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
            _safe_update_task(job_id, {
                'status': 'fail',
                'finished_at': datetime.now(),
                'error': err,
            })
            return
        csv_path = os.path.join(tmpdir, 'report.csv')
        try:
            out_txt, err_txt = _run_rddetector(exe, tmpdir, csv_path, threads=2)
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
            _safe_update_task(job_id, {
                'status': 'fail',
                'finished_at': datetime.now(),
                'error': err,
            })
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
            _safe_update_task(job_id, {
                'status': 'fail',
                'finished_at': datetime.now(),
                'error': err,
            })
            return
        method_val = _infer_lcplt_method(n_bits, out_txt, err_txt)
        timings = _extract_lcplt_timings(out_txt, err_txt)
        if method_val == 'lcplt-gpu':
            current_app.logger.info('LC-PLT: GPU 已启用 (n_bits=%d)', n_bits)
        else:
            current_app.logger.info('LC-PLT: 使用 CPU 模式 (n_bits=%d)', n_bits)

        result.update({
            'jobId': job_id,
            'projectId': dto.project_id,
            'adapter': adapter_val,
            'primitive': dto.primitive,
            'seedHex': dto.seed_hex,
            'nBits': n_bits,
            'mSeq': m_seq,
            'algorithmType': algo_type,
            'method': method_val,
            'lcpltTimings': timings,
        })
        _JOBS[job_id] = { 'status': 'done', 'result': result, 'tmpdir': tmpdir }

        status_val = 'success'
        try:
            SysRandomnessTaskMapper.update_task(job_id, {
                'status': status_val,
                'finished_at': datetime.now(),
                'result_json': json.dumps(result, ensure_ascii=False),
                'error': None,
            })
        except Exception as e:
            err = json.dumps({
                'userMessage': '结果写库失败，请联系协助者处理',
                'techCode': 'DB_WRITE_ERROR',
                'techStage': 'persist',
                'techMessage': str(e),
                'techStack': traceback.format_exc()[:2048],
                'meta': {}
            }, ensure_ascii=False)
            _JOBS[job_id] = { 'status': 'error', 'error': err }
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
        _safe_update_task(job_id, {
            'status': 'fail',
            'finished_at': datetime.now(),
            'error': err,
        })


def _start_job_celery(job_id: str, user_id: int, dto: AdapterRunBody):
    """
    使用 Celery 分布式任务队列启动随机性测试
    """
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
                'meta': { 'projectId': dto.project_id }
            }, ensure_ascii=False)
            _JOBS[job_id] = { 'status': 'error', 'error': err }
            _safe_insert_task({
                'job_id': job_id,
                'user_id': user_id,
                'project_id': dto.project_id,
                'name': '未知项目_第1次测试',
                'status': 'fail',
                'started_at': datetime.now(),
                'sample_bits': dto.n_bits or 1_000_000,
                'adapter': 'raw',
                'primitive': dto.primitive,
                'seed_hex': dto.seed_hex,
                'n_bits': dto.n_bits or 1_000_000,
                'm_seq': dto.m_seq or 1,
                'error': err,
            })
            return None
        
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
        
        # 任务命名
        try:
            count_val = SysRandomnessTaskMapper.count_by_user_project(user_id, dto.project_id)
            idx = count_val + 1
        except Exception:
            idx = 1
        job_name = f"{proj_name}_第{idx}次测试"
        
        # 规范化参数
        n_bits = int(dto.n_bits or 1_000_000)
        # 规范化 n_bits：保留用户输入值，仅设置下限和上限
        if n_bits < 20000:
            n_bits = 20000  # 最小 20K bits
        elif n_bits > 100_000_000:
            n_bits = 100_000_000  # 最大 100M bits
        # 其他值保留原样（如 10M bits）
        m_seq = int(dto.m_seq or 1)
        if m_seq < 1:
            m_seq = 1
        
        # 智能路由：根据任务规模选择队列
        target_queue, routing_reason = route_randomness_task(n_bits, m_seq)
        current_app.logger.info(f'Task routing: {routing_reason}')
        
        # 写入初始任务记录
        _safe_insert_task({
            'job_id': job_id,
            'user_id': user_id,
            'project_id': dto.project_id,
            'name': job_name,
            'status': 'pending',  # Celery 任务排队中
            'started_at': datetime.now(),
            'sample_bits': n_bits,
            'adapter': 'raw',
            'primitive': dto.primitive,
            'seed_hex': dto.seed_hex,
            'n_bits': n_bits,
            'm_seq': m_seq,
            'target_queue': target_queue,  # 记录目标队列
        })
        
        # 提交 Celery 任务 - 使用智能路由选择的队列
        task = celery_app.send_task(
            'owl_admin.tasks.randomness_tasks.run_randomness_test',
            kwargs={
                'job_id': job_id,
                'user_id': user_id,
                'project_id': dto.project_id,
                'python_code': py_code,
                'primitive': dto.primitive,
                'seed_hex': dto.seed_hex,
                'n_bits': n_bits,
                'm_seq': m_seq,
                'job_name': job_name,
                'algo_type': algo_type,
            },
            queue=target_queue  # 智能路由
        )
        
        # 更新任务状态，记录 Celery task ID
        _safe_update_task(job_id, {
            'status': 'running',
        })
        
        _JOBS[job_id] = {
            'status': 'running',
            'celeryTaskId': task.id,
            'targetQueue': target_queue,
            'startedAt': datetime.now().isoformat()
        }
        
        current_app.logger.info(f'Celery task submitted: job_id={job_id}, queue={target_queue}, celery_task_id={task.id}')
        return task.id
        
    except Exception as e:
        current_app.logger.exception(f'Failed to submit Celery task: {e}')
        err = json.dumps({
            'userMessage': '任务提交失败',
            'techCode': 'CELERY_SUBMIT_ERROR',
            'techStage': 'submit',
            'techMessage': str(e),
            'techStack': traceback.format_exc()[:2048],
            'meta': {}
        }, ensure_ascii=False)
        _JOBS[job_id] = { 'status': 'error', 'error': err }
        _safe_update_task(job_id, {
            'status': 'fail',
            'finished_at': datetime.now(),
            'error': err,
        })
        return None


@reg.api.route('/blockly/randomness/start', methods=['POST'])
@BodyValidator()
@Log(title='随机性测试(适配器)', business_type=BusinessType.OTHER, is_save_request_data=True, is_save_response_data=True)
@JsonSerializer()
def blockly_randomness_start(dto: AdapterRunBody) -> AjaxResponse:
    """
    按标准适配器启动随机性测试任务（云原生版本）：
    - 优先使用 Celery 分布式任务队列
    - 可通过 CELERY_ENABLED=0 降级到 ThreadPoolExecutor
    """
    login_user = SecurityUtil.get_login_user()
    user_obj = getattr(login_user, 'user', None) if login_user else None
    if user_obj is None or getattr(user_obj, 'user_id', None) is None:
        return AjaxResponse.from_error(msg='未登录或会话已失效')
    uid = int(user_obj.user_id)

    job_id = uuid.uuid4().hex
    
    if CELERY_ENABLED:
        # 云原生模式：使用 Celery 分布式任务队列
        celery_task_id = _start_job_celery(job_id, uid, dto)
        if celery_task_id:
            return _ajax_success('任务已提交到队列', {
                'jobId': job_id,
                'celeryTaskId': celery_task_id,
                'mode': 'celery'
            })
        else:
            return AjaxResponse.from_error(msg='任务提交失败')
    else:
        # 降级模式：使用 ThreadPoolExecutor
        _JOBS[job_id] = { 'status': 'running', 'startedAt': datetime.now().isoformat() }
        _submit_async(_start_job_adapter, job_id, uid, dto)
        return _ajax_success('任务已启动', {
            'jobId': job_id,
            'mode': 'threadpool'
        })


# 步骤定义：用于进度显示
PIPELINE_STAGES = [
    {'id': 'initializing', 'name': '初始化', 'progress': 0},
    {'id': 'preparing_seed', 'name': '准备参数', 'progress': 10},
    {'id': 'generating_samples', 'name': '生成样本', 'progress': 20},
    {'id': 'writing_samples', 'name': '写入文件', 'progress': 40},
    {'id': 'running_rddetector', 'name': '执行检测', 'progress': 50},
    {'id': 'parsing_results', 'name': '解析结果', 'progress': 80},
    {'id': 'saving_results', 'name': '保存结果', 'progress': 90},
    {'id': 'completed', 'name': '完成', 'progress': 100},
]


@reg.api.route('/blockly/randomness/progress/<string:jobId>', methods=['GET'])
@PathValidator()
@JsonSerializer()
def blockly_randomness_progress(jobId: str) -> AjaxResponse:
    """获取任务实时进度，包括当前步骤和各步骤耗时"""
    from celery.result import AsyncResult
    
    try:
        _ensure_task_table()
        
        # 1. 先从数据库获取基础信息（n_bits, m_seq 在任务创建时就写入了）
        task = SysRandomnessTaskMapper.select_by_job_id(jobId)
        if not task:
            return AjaxResponse.from_error(msg='未找到任务')
        
        base_info = {
            'jobId': jobId,
            'nBits': task.n_bits,
            'mSeq': task.m_seq,
            'status': task.status,
            'targetQueue': task.target_queue,
            'stages': PIPELINE_STAGES,
        }
        
        # 2. 如果任务已完成，从 result_json 获取 pipelineTimings
        if task.status in ('success', 'fail'):
            timings = {}
            current_stage = 'completed' if task.status == 'success' else 'error'
            if task.result_json:
                try:
                    result = json.loads(task.result_json)
                    timings = result.get('pipelineTimings', {})
                except:
                    pass
            return _ajax_success('查询成功', {
                **base_info,
                'currentStage': current_stage,
                'progress': 100 if task.status == 'success' else 0,
                'timings': timings,
            })
        
        # 3. 任务运行中，尝试从 Celery 获取实时进度
        if CELERY_ENABLED:
            try:
                # 查找 Celery 任务 ID（可能存储在内存缓存或数据库）
                celery_task_id = _JOBS.get(jobId, {}).get('celeryTaskId')
                if celery_task_id:
                    result = AsyncResult(celery_task_id, app=celery_app)
                    if result.state == 'STARTED' and result.info:
                        meta = result.info
                        return _ajax_success('查询成功', {
                            **base_info,
                            'currentStage': meta.get('stage', 'initializing'),
                            'progress': meta.get('progress', 0),
                            'timings': meta.get('timings', {}),
                        })
            except Exception as e:
                current_app.logger.warning(f'Failed to get Celery task state: {e}')
        
        # 4. 默认返回运行中状态
        return _ajax_success('查询成功', {
            **base_info,
            'currentStage': 'running',
            'progress': 0,
            'timings': {},
        })
        
    except Exception as e:
        return AjaxResponse.from_error(msg=f'查询进度失败: {e}')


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
            status_val = SysRandomnessTaskMapper.select_status(jobId)
            if not status_val:
                return AjaxResponse.from_error(msg='未找到任务')
            # 兼容显示：running/done/error
            mapped = 'running' if status_val == 'running' else ('done' if status_val in ('success', 'fail') else 'error')
            return _ajax_success('查询成功', { 'status': mapped })
        except Exception as e:
            return AjaxResponse.from_error(msg=f'查询失败: {e}')
    return _ajax_success('查询成功', { 'status': info.get('status') })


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
            resj = SysRandomnessTaskMapper.select_result_json(jobId)
            if resj is None:
                return AjaxResponse.from_error(msg='未找到任务')
            if not resj:
                return AjaxResponse.from_error(msg='任务未完成')
            ret = json.loads(resj)
            if 'method' not in ret:
                sample_bits = int(ret.get('sampleBits') or ret.get('nBits') or 0)
                m = _infer_lcplt_method(sample_bits, '', '')
                ret['method'] = m
            if not ret.get('lcpltTimings'):
                po = SysRandomnessTaskMapper.select_by_job_id(jobId)
                if po:
                    t_total = getattr(po, 'lcplt_total_ms', None)
                    t_h2d = getattr(po, 'lcplt_h2d_ms', None)
                    t_kernel = getattr(po, 'lcplt_kernel_ms', None)
                    t_d2h = getattr(po, 'lcplt_d2h_ms', None)
                    if any(v is not None for v in [t_total, t_h2d, t_kernel, t_d2h]):
                        ret['lcpltTimings'] = {
                            'total_ms': float(t_total) if t_total is not None else None,
                            'h2d_ms': float(t_h2d) if t_h2d is not None else None,
                            'kernel_ms': float(t_kernel) if t_kernel is not None else None,
                            'd2h_ms': float(t_d2h) if t_d2h is not None else None,
                        }
            return _ajax_success('查询成功', ret)
        except Exception as e:
            return AjaxResponse.from_error(msg=f'查询失败: {e}')
    if info.get('status') != 'done':
        return AjaxResponse.from_error(msg='任务未完成')
    return _ajax_success('查询成功', info.get('result'))


@reg.api.route('/blockly/randomness/tasks', methods=['GET'])
@Log(title='随机性测试任务列表', business_type=BusinessType.OTHER, is_save_request_data=True, is_save_response_data=True)
@JsonSerializer()
def blockly_randomness_tasks() -> AjaxResponse:
    """返回当前用户的所有测试任务（运行中 + 历史）"""
    login_user = SecurityUtil.get_login_user()
    user_obj = getattr(login_user, 'user', None) if login_user else None
    if user_obj is None or getattr(user_obj, 'user_id', None) is None:
        return AjaxResponse.from_error(msg='未登录或会话已失效')
    uid = int(user_obj.user_id)
    try:
        _ensure_task_table()
        rows = SysRandomnessTaskMapper.select_by_user(uid)
        items: List[Dict[str, Any]] = []
        for task in rows:
            # 映射状态：进行中显示未完成；完成显示成功/失败
            st = task.status
            if st == 'running':
                display = '未完成'
            elif st == 'success':
                display = '成功'
            elif st == 'fail':
                display = '失败'
            else:
                display = '失败'
            timestamp_src = task.finished_at or task.started_at
            timestamp_val = timestamp_src.isoformat() if timestamp_src else None
            items.append({
                'jobId': task.job_id,
                'projectId': task.project_id,
                'name': task.name,
                'status': display,
                'rawStatus': st,
                'timestamp': timestamp_val,
                'sampleBits': task.sample_bits,
                'adapter': task.adapter,
                'primitive': task.primitive,
                'seedHex': task.seed_hex,
                'nBits': task.n_bits,
                'mSeq': task.m_seq,
                'error': task.error,
            })
        return _ajax_success('查询成功', items)
    except Exception as e:
        return AjaxResponse.from_error(msg=f'查询失败: {e}')
def _ensure_task_table():
    """确保任务持久化表存在"""
    ddl = text('''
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
            error LONGTEXT NULL,
            INDEX idx_user_project (user_id, project_id),
            alpha DECIMAL(6,5) NULL,
            failed_tests INT NULL,
            total_tests INT NULL,
            evaluated_tests INT NULL,
            pass_rate DECIMAL(6,5) NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    ''')
    try:
        db.session.execute(ddl)
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise
    try:
        db.session.execute(text('ALTER TABLE sys_randomness_task MODIFY COLUMN error LONGTEXT NULL'))
        db.session.commit()
    except Exception:
        db.session.rollback()
    # 观测性字段：LC-PLT 阶段耗时（毫秒）
    try:
        db.session.execute(text('ALTER TABLE sys_randomness_task ADD COLUMN lcplt_total_ms DECIMAL(12,3) NULL'))
        db.session.commit()
    except Exception:
        db.session.rollback()
    try:
        db.session.execute(text('ALTER TABLE sys_randomness_task ADD COLUMN lcplt_h2d_ms DECIMAL(12,3) NULL'))
        db.session.commit()
    except Exception:
        db.session.rollback()
    try:
        db.session.execute(text('ALTER TABLE sys_randomness_task ADD COLUMN lcplt_kernel_ms DECIMAL(12,3) NULL'))
        db.session.commit()
    except Exception:
        db.session.rollback()
    try:
        db.session.execute(text('ALTER TABLE sys_randomness_task ADD COLUMN lcplt_d2h_ms DECIMAL(12,3) NULL'))
        db.session.commit()
    except Exception:
        db.session.rollback()
@reg.api.route('/blockly/randomness/delete/<string:jobId>', methods=['DELETE', 'POST'])
@PathValidator()
@Log(title='删除随机性测试任务', business_type=BusinessType.DELETE, is_save_request_data=True, is_save_response_data=True)
@JsonSerializer()
def blockly_randomness_delete(jobId: str) -> AjaxResponse:
    login_user = SecurityUtil.get_login_user()
    user_obj = getattr(login_user, 'user', None) if login_user else None
    if user_obj is None or getattr(user_obj, 'user_id', None) is None:
        return AjaxResponse.from_error(msg='未登录或会话已失效')
    uid = int(user_obj.user_id)
    try:
        _ensure_task_table()
        task = SysRandomnessTaskMapper.select_by_job_id(jobId)
        if not task:
            return AjaxResponse.from_error(msg='未找到任务')
        if int(task.user_id) != uid:
            return AjaxResponse.from_error(msg='无权限删除该任务')
        deleted = SysRandomnessTaskMapper.delete_task(jobId)
        _JOBS.pop(jobId, None)
        return _ajax_success('删除成功', { 'deleted': deleted })
    except Exception as e:
        return AjaxResponse.from_error(msg=f'删除失败: {e}')


# ============================================================
# 可复现性 API：复现历史任务
# ============================================================

class ReproduceBody(VoModel):
    """复现任务请求体"""
    job_id: Annotated[str, Field(description='要复现的原任务ID')]
    override_seed: Annotated[Optional[str], Field(default=None, description='覆盖种子（null表示使用原始值）')]
    override_n_bits: Annotated[Optional[int], Field(default=None, description='覆盖位数（null表示使用原始值）')]
    force_cpu: Annotated[Optional[bool], Field(default=False, description='强制CPU执行以对比')]


@reg.api.route('/blockly/randomness/reproduce', methods=['POST'])
@BodyValidator()
@Log(title='复现随机性测试任务', business_type=BusinessType.OTHER, is_save_request_data=True, is_save_response_data=True)
@JsonSerializer()
def blockly_randomness_reproduce(dto: ReproduceBody) -> AjaxResponse:
    """
    复现历史任务：读取原任务参数并重新执行
    
    Args:
        dto: 复现请求体，包含原任务ID及可选覆盖参数
    
    Returns:
        新任务ID及复现对比信息
    """
    jobId = dto.job_id
    login_user = SecurityUtil.get_login_user()
    user_obj = getattr(login_user, 'user', None) if login_user else None
    if user_obj is None or getattr(user_obj, 'user_id', None) is None:
        return AjaxResponse.from_error(msg='未登录或会话已失效')
    uid = int(user_obj.user_id)
    
    try:
        _ensure_task_table()
        _ensure_reproducibility_columns()
        
        # 1. 读取原任务
        original_task = SysRandomnessTaskMapper.select_by_job_id(jobId)
        if not original_task:
            return AjaxResponse.from_error(msg='未找到原任务')
        
        # 验证权限（只能复现自己的任务）
        if int(original_task.user_id) != uid:
            return AjaxResponse.from_error(msg='无权限复现该任务')
        
        # 检查原任务状态
        if original_task.status != 'success':
            return AjaxResponse.from_error(msg='只能复现成功的任务')
        
        # 2. 提取原任务参数
        project_id = original_task.project_id
        primitive = original_task.primitive
        seed_hex = original_task.seed_hex
        n_bits = original_task.n_bits
        m_seq = original_task.m_seq
        
        # 应用覆盖参数
        if dto:
            if dto.override_seed is not None:
                seed_hex = dto.override_seed
            if dto.override_n_bits is not None:
                n_bits = dto.override_n_bits
        
        # 3. 创建新任务
        new_job_id = uuid.uuid4().hex
        
        # 构建 AdapterRunBody
        reproduce_dto = AdapterRunBody(
            project_id=project_id,
            primitive=primitive,
            seed_hex=seed_hex,
            n_bits=n_bits,
            m_seq=m_seq
        )
        
        # 4. 提交任务
        if CELERY_ENABLED:
            celery_task_id = _start_job_celery(new_job_id, uid, reproduce_dto)
            if not celery_task_id:
                return AjaxResponse.from_error(msg='复现任务提交失败')
        else:
            _JOBS[new_job_id] = { 'status': 'running', 'startedAt': datetime.now().isoformat() }
            _submit_async(_start_job_adapter, new_job_id, uid, reproduce_dto)
        
        # 5. 更新新任务的 reproduced_from 字段
        _safe_update_task(new_job_id, {
            'reproduced_from': jobId,
        })
        
        # 6. 更新原任务的 reproduce_count
        try:
            db.session.execute(
                text('UPDATE sys_randomness_task SET reproduce_count = COALESCE(reproduce_count, 0) + 1 WHERE job_id = :job_id'),
                {'job_id': jobId}
            )
            db.session.commit()
        except Exception:
            db.session.rollback()
        
        return _ajax_success('复现任务已提交', {
            'newJobId': new_job_id,
            'originalJobId': jobId,
            'params': {
                'projectId': project_id,
                'primitive': primitive,
                'seedHex': seed_hex,
                'nBits': n_bits,
                'mSeq': m_seq,
            },
            'mode': 'celery' if CELERY_ENABLED else 'threadpool'
        })
        
    except Exception as e:
        current_app.logger.exception(f'Reproduce task failed: {e}')
        return AjaxResponse.from_error(msg=f'复现失败: {e}')


@reg.api.route('/blockly/randomness/compare/<string:jobId1>/<string:jobId2>', methods=['GET'])
@PathValidator()
@Log(title='对比随机性测试结果', business_type=BusinessType.OTHER, is_save_request_data=True, is_save_response_data=True)
@JsonSerializer()
def blockly_randomness_compare(jobId1: str, jobId2: str) -> AjaxResponse:
    """
    对比两个任务的测试结果
    
    用于验证复现一致性：比较 P-value、执行路径等
    """
    login_user = SecurityUtil.get_login_user()
    user_obj = getattr(login_user, 'user', None) if login_user else None
    if user_obj is None or getattr(user_obj, 'user_id', None) is None:
        return AjaxResponse.from_error(msg='未登录或会话已失效')
    uid = int(user_obj.user_id)
    
    try:
        _ensure_task_table()
        
        task1 = SysRandomnessTaskMapper.select_by_job_id(jobId1)
        task2 = SysRandomnessTaskMapper.select_by_job_id(jobId2)
        
        if not task1 or not task2:
            return AjaxResponse.from_error(msg='未找到任务')
        
        # 验证权限
        if int(task1.user_id) != uid or int(task2.user_id) != uid:
            return AjaxResponse.from_error(msg='无权限查看该任务')
        
        # 解析结果 JSON
        result1 = json.loads(task1.result_json) if task1.result_json else {}
        result2 = json.loads(task2.result_json) if task2.result_json else {}
        
        # 提取 P-values
        tests1 = result1.get('tests', [])
        tests2 = result2.get('tests', [])
        
        p_values_match = True
        p_value_diffs = []
        
        for t1, t2 in zip(tests1, tests2):
            p1 = t1.get('p')
            p2 = t2.get('p')
            if p1 is not None and p2 is not None:
                diff = abs(p1 - p2)
                p_value_diffs.append({
                    'name': t1.get('name'),
                    'p1': p1,
                    'p2': p2,
                    'diff': diff
                })
                if diff > 1e-9:
                    p_values_match = False
        
        # 对比环境信息
        env1 = json.loads(task1.env_json) if hasattr(task1, 'env_json') and task1.env_json else {}
        env2 = json.loads(task2.env_json) if hasattr(task2, 'env_json') and task2.env_json else {}
        
        env_diffs = []
        if env1 and env2:
            # 比较关键环境字段
            for key in ['cuda.version', 'gpu.name', 'runtime.go_version']:
                v1 = _get_nested(env1, key)
                v2 = _get_nested(env2, key)
                if v1 != v2:
                    env_diffs.append(f'{key}: {v1} -> {v2}')
        
        return _ajax_success('对比完成', {
            'pValueMatch': p_values_match,
            'pValueDiffs': p_value_diffs,
            'maxPValueDiff': max((d['diff'] for d in p_value_diffs), default=0),
            'envMatch': len(env_diffs) == 0,
            'envDiffs': env_diffs,
            'inputHash1': getattr(task1, 'input_hash', None),
            'inputHash2': getattr(task2, 'input_hash', None),
            'inputHashMatch': getattr(task1, 'input_hash', None) == getattr(task2, 'input_hash', None),
        })
        
    except Exception as e:
        current_app.logger.exception(f'Compare tasks failed: {e}')
        return AjaxResponse.from_error(msg=f'对比失败: {e}')


def _get_nested(d: dict, key: str):
    """获取嵌套字典值，key 格式如 'a.b.c'"""
    keys = key.split('.')
    for k in keys:
        if isinstance(d, dict):
            d = d.get(k)
        else:
            return None
    return d


def _ensure_reproducibility_columns():
    """确保可复现性相关列存在"""
    alter_statements = [
        'ALTER TABLE sys_randomness_task ADD COLUMN env_json LONGTEXT NULL',
        'ALTER TABLE sys_randomness_task ADD COLUMN input_hash VARCHAR(64) NULL',
        'ALTER TABLE sys_randomness_task ADD COLUMN reproduced_from VARCHAR(64) NULL',
        'ALTER TABLE sys_randomness_task ADD COLUMN reproduce_count INT DEFAULT 0',
        'ALTER TABLE sys_randomness_task ADD COLUMN exec_path VARCHAR(32) NULL',
    ]
    for stmt in alter_statements:
        try:
            db.session.execute(text(stmt))
            db.session.commit()
        except Exception:
            db.session.rollback()


# 兼容携带 /api 前缀的路由配置
@reg.api.route('/api/blockly/randomness/delete/<string:jobId>', methods=['DELETE', 'POST'])
@PathValidator()
@Log(title='删除随机性测试任务(/api兼容)', business_type=BusinessType.DELETE, is_save_request_data=True, is_save_response_data=True)
@JsonSerializer()
def blockly_randomness_delete_api(jobId: str) -> AjaxResponse:
    return blockly_randomness_delete(jobId)
