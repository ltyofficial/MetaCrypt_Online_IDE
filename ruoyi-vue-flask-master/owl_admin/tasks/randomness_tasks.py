# -*- coding: utf-8 -*-

# Randomness Test Celery Task

import os

import json

import tempfile

import subprocess

import traceback

from datetime import datetime

from typing import Optional, Dict, Any, Callable, cast

# Import our celery app BEFORE shared_task to ensure correct binding

from owl_admin.celery_app import celery  # noqa: F401

from celery import shared_task

from celery.exceptions import SoftTimeLimitExceeded

from sqlalchemy import create_engine, text

from sqlalchemy.orm import sessionmaker

# 环境信息采集

from owl_admin.utils.env_collector import (

    collect_env_info, 

    compute_input_hash, 

    env_info_to_json

)

def _get_db_session():

    """Create standalone database session for Celery worker"""

    db_host = os.environ.get('DB_HOST', 'localhost')

    db_port = os.environ.get('DB_PORT', '3306')

    db_user = os.environ.get('DB_USER', 'root')

    db_pass = os.environ.get('DB_PASS', '555666')

    db_name = os.environ.get('DB_NAME', 'ruoyi2owl')

    url = f'mysql+pymysql://{db_user}:{db_pass}@{db_host}:{db_port}/{db_name}?charset=utf8mb4'

    engine = create_engine(url, pool_pre_ping=True)

    Session = sessionmaker(bind=engine)

    return Session()

def _parse_csv_report(csv_path: str) -> dict:

    """Parse rddetector CSV report into structured result"""

    import csv

    tests = []

    rows = []

    with open(csv_path, 'r', encoding='utf-8') as f:

        reader = csv.reader(f)

        for row in reader:

            rows.append(row)

    if not rows or len(rows) < 2:

        raise RuntimeError('CSV report content insufficient')

    header = rows[0]

    data_row = rows[1]

    def _clean(n: str):

        n = (n or '').strip()

        if 'P ' in n:

            n = n.split('P ', 1)[1]

        if 'Q ' in n:

            n = n.split('Q ', 1)[1]

        if n.startswith('['):

            try:

                idx_end = n.index(']')

                n = n[idx_end + 1:].strip()

            except Exception:

                pass

        return n

    i = 1

    test_index = 1

    while i < len(header) - 1:

        name_p = header[i]

        name_q = header[i + 1] if i + 1 < len(header) else ''

        test_name = _clean(name_p) or _clean(name_q) or f'Test {test_index}'

        p_value = None

        q_value = None

        try:

            p_value = float(data_row[i]) if data_row[i] not in (None, '') else None

        except Exception:

            p_value = None

        try:

            q_value = float(data_row[i + 1]) if i + 1 < len(data_row) and data_row[i + 1] not in (None, '') else None

        except Exception:

            q_value = None

        tests.append({'name': test_name, 'p': p_value, 'q': q_value})

        i += 2

        test_index += 1

    alpha = 0.01

    p_values = [t['p'] for t in tests if t['p'] is not None]

    q_values = [t['q'] for t in tests if t['q'] is not None]

    failed = sum(1 for t in tests if t['p'] is not None and t['p'] < alpha)

    overall_pass = failed == 0

    def _stats(vals):

        if not vals:

            return {'min': None, 'max': None, 'mean': None}

        return {

            'min': min(vals),

            'max': max(vals),

            'mean': sum(vals) / len(vals)

        }

    summary = {

        'alpha': alpha,

        'failed': failed,

        'pass': overall_pass,

        'totalTests': len(tests),

        'evaluated': len(p_values),

        'passRate': ((len(p_values) - failed) / len(p_values)) if len(p_values) > 0 else None,

        'p': _stats(p_values),

        'q': _stats(q_values)

    }

    return {

        'tests': tests,

        'summary': summary

    }

def _to_bytes(data) -> bytes:

    """Convert data to bytes"""

    if isinstance(data, (bytes, bytearray)):

        return bytes(data)

    if isinstance(data, str):

        return data.encode('utf-8')

    raise TypeError('primitive must return bytes/bytearray')

def _raw_generate(primitive_func: Callable[..., bytes], seed: bytes, n_bits: int, m_seq: int) -> list:

    """Generate random bytes using primitive function (standalone, no Flask dependency)

    For large data (>=1M bits) with multiple sequences (>=4), use multi-threading 

    for parallel generation to improve performance.

    """

    import math

    import inspect

    from concurrent.futures import ThreadPoolExecutor, as_completed

    n_bytes = math.ceil(n_bits / 8)

    sig = inspect.signature(primitive_func)

    params = list(sig.parameters.values())

    def _call() -> bytes:

        if len(params) == 1:

            return _to_bytes(primitive_func(n_bytes))

        if len(params) >= 2:

            try:

                return _to_bytes(primitive_func(n_bytes, seed))

            except TypeError:

                return _to_bytes(primitive_func(seed, n_bytes))

        return _to_bytes(primitive_func())

    def _generate_one(idx: int) -> tuple:

        """Generate single sequence, returns (index, data)"""

        data = _call()

        if len(data) < n_bytes:

            raise ValueError(f'Primitive returned insufficient bytes at seq {idx}')

        return (idx, bytes(data[:n_bytes]))

    # Use parallel generation for large data

    use_parallel = (n_bits >= 1_000_000 and m_seq >= 4)

    if use_parallel:

        # 使用线程池并行生成（线程数 = min(m_seq, CPU核心数, 8)）

        max_workers = min(m_seq, os.cpu_count() or 4, 8)

        results = [None] * m_seq

        with ThreadPoolExecutor(max_workers=max_workers) as executor:

            futures = {executor.submit(_generate_one, i): i for i in range(m_seq)}

            for future in as_completed(futures):

                idx, data = future.result()

                results[idx] = data

        return results

    else:

        # 小数据量串行生成

        out_list = []

        for _ in range(m_seq):

            data = _call()

            if len(data) < n_bytes:

                raise ValueError('Primitive returned insufficient bytes')

            out_list.append(bytes(data[:n_bytes]))

        return out_list

def _resolve_randomness_root() -> str:

    env_root = os.environ.get('RANDOMNESS_ROOT', '').strip()

    if env_root and os.path.isdir(env_root):

        return env_root

    docker_path = '/app/randomness-master'

    if os.path.isdir(docker_path):

        return docker_path

    default_path = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..', 'randomness-master'))

    if os.path.isdir(default_path):

        return default_path

    desktop_default = os.path.join(os.path.expanduser('~'), 'Desktop', 'metacrypto', 'randomness-master')

    return desktop_default

def _ensure_rddetector() -> str:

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

            raise RuntimeError(f'rddetector build failed: {msg}')

    except Exception as e:

        raise RuntimeError(f'rddetector build failed: {e}')

    for cand in candidates + [exe_path]:

        if cand and os.path.isfile(cand):

            return cand

    raise RuntimeError('rddetector executable not found')

def _run_rddetector(exe_path: str, input_dir: str, output_csv: str, threads: int = 2):

    cmd = [exe_path, '-i', input_dir, '-o', output_csv, '-n', str(threads)]

    env = os.environ.copy()

    bin_dir = os.path.join(_resolve_randomness_root(), 'gpu', 'bin')

    env['PATH'] = bin_dir + os.pathsep + env.get('PATH', '')

    env.setdefault('LCPLT_GPU', 'gpu')

    env.setdefault('LCPLT_MIN_BITS', '0')

    proc = subprocess.run(cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env)

    if not os.path.isfile(output_csv):

        raise RuntimeError('rddetector did not generate report')

    out = (proc.stdout or b'').decode('utf-8', errors='ignore')

    err = (proc.stderr or b'').decode('utf-8', errors='ignore')

    return out, err

def _infer_lcplt_method(sample_bits: int, stdout_text: str, stderr_text: str) -> str:

    text = (stdout_text or '') + '\n' + (stderr_text or '')

    if 'TIMINGS total=' in text:

        return 'lcplt-gpu'

    if 'GPU fallback' in text:

        return 'lcplt-cpu'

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

            pass

    return ret

def _safe_update_task(job_id: str, values: Dict[str, Any]) -> None:

    """Update task in database using standalone session"""

    if not values:

        return

    try:

        session = _get_db_session()

        try:

            # Build SET clause dynamically

            set_parts = []

            params = {'job_id': job_id}

            for key, val in values.items():

                set_parts.append(f"{key} = :{key}")

                params[key] = val

            query = text(f"UPDATE sys_randomness_task SET {', '.join(set_parts)} WHERE job_id = :job_id")

            session.execute(query, params)

            session.commit()

        finally:

            session.close()

    except Exception as e:

        print(f"[Celery] Failed to update task {job_id}: {e}")

def _make_error_json(user_msg: str, tech_code: str, tech_stage: str, tech_msg: str, stack: str = '', meta: dict = None) -> str:

    return json.dumps({

        'userMessage': user_msg,

        'techCode': tech_code,

        'techStage': tech_stage,

        'techMessage': tech_msg,

        'techStack': stack[:2048] if stack else '',

        'meta': meta or {}

    }, ensure_ascii=False)

@shared_task(bind=True, max_retries=3, default_retry_delay=60, 

             soft_time_limit=3500, time_limit=3600,  # 1小时超时，支持100M bits

             track_started=True,

             acks_late=True,  # 任务完成后才确认，Worker关闭时可重试

             reject_on_worker_lost=True)  # Worker丢失时拒绝任务以便重新分配

def run_randomness_test(self, job_id: str, user_id: int, project_id: str, 

                        python_code: str, primitive: str, seed_hex: Optional[str],

                        n_bits: int, m_seq: int, job_name: str, algo_type: str):

    """Execute randomness test as Celery task

    任务配置说明:

    - soft_time_limit: 3500秒 (软超时，触发 SoftTimeLimitExceeded)

    - time_limit: 3600秒 (硬超时，强制终止)

    - acks_late: Worker关闭时任务返回队列重试

    - reject_on_worker_lost: Worker丢失时任务重新分配

    """

    import time

    timings = {}  # 全流程耗时记录

    task_start_time = time.time()

    try:

        self.update_state(state='STARTED', meta={'progress': 0, 'stage': 'initializing'})

        # 1. Parse project code

        stage_start = time.time()

        ns = {}

        try:

            exec(python_code, ns)

        except Exception as e:

            err = _make_error_json(

                'Project code parse failed',

                'PARSE_PY_CODE', 'load_project', str(e),

                traceback.format_exc()

            )

            _safe_update_task(job_id, {

                'status': 'fail',

                'finished_at': datetime.now(),

                'error': err,

            })

            return {'status': 'error', 'error': err}

        fn = ns.get(primitive)

        if not callable(fn):

            err = _make_error_json(

                'Primitive function not found',

                'PRIMITIVE_NOT_FOUND', 'load_primitive',

                f'primitive not found: {primitive}'

            )

            _safe_update_task(job_id, {

                'status': 'fail',

                'finished_at': datetime.now(),

                'error': err,

            })

            return {'status': 'error', 'error': err}

        primitive_fn = cast(Callable[..., bytes], fn)

        timings['parse_code_ms'] = round((time.time() - stage_start) * 1000, 2)

        # 2. Prepare seed

        stage_start = time.time()

        self.update_state(state='STARTED', meta={'progress': 10, 'stage': 'preparing_seed', 'timings': timings.copy()})

        try:

            if seed_hex:

                seed = bytes.fromhex(seed_hex)

            else:

                seed = (str(user_id).encode('utf-8') + b'\x00' * 32)[:32]

        except Exception as e:

            err = _make_error_json(

                'Invalid seed format',

                'SEED_PARSE_ERROR', 'prepare_seed', str(e),

                traceback.format_exc()

            )

            _safe_update_task(job_id, {

                'status': 'fail',

                'finished_at': datetime.now(),

                'error': err,

            })

            return {'status': 'error', 'error': err}

        # Normalize bit count: 保留用户输入值，仅设置下限和上限

        if n_bits < 20000:

            n_bits = 20000  # 最小 20K bits

        elif n_bits > 100_000_000:

            n_bits = 100_000_000  # 最大 100M bits

        # 其他值保留原样（如 10M bits）

        if m_seq < 1:

            m_seq = 1

        timings['prepare_seed_ms'] = round((time.time() - stage_start) * 1000, 2)

        # 3. Generate samples

        stage_start = time.time()

        self.update_state(state='STARTED', meta={'progress': 20, 'stage': 'generating_samples', 'timings': timings.copy()})

        try:

            seq_list = _raw_generate(primitive_fn, seed, n_bits, m_seq)

        except NotImplementedError as e:

            # Worker 关闭导致的 kill_job 错误，不标记为失败，让任务重试

            if 'kill_job' in str(e):

                raise  # 重新抛出，让 Celery 处理重试

            err = _make_error_json(

                'Sample generation failed',

                'GENERATE_ERROR', 'generate_seq', str(e),

                traceback.format_exc()

            )

            _safe_update_task(job_id, {

                'status': 'fail',

                'finished_at': datetime.now(),

                'error': err,

            })

            return {'status': 'error', 'error': err}

        except Exception as e:

            err = _make_error_json(

                'Sample generation failed',

                'GENERATE_ERROR', 'generate_seq', str(e),

                traceback.format_exc()

            )

            _safe_update_task(job_id, {

                'status': 'fail',

                'finished_at': datetime.now(),

                'error': err,

            })

            return {'status': 'error', 'error': err}

        timings['generate_samples_ms'] = round((time.time() - stage_start) * 1000, 2)

        # 4. Write temp files

        stage_start = time.time()

        self.update_state(state='STARTED', meta={'progress': 40, 'stage': 'writing_samples', 'timings': timings.copy()})

        tmpdir = tempfile.mkdtemp(prefix='rdd_celery_')

        for i, b in enumerate(seq_list, start=1):

            bin_path = os.path.join(tmpdir, f'seq_{i:04d}.bin')

            with open(bin_path, 'wb') as bf:

                bf.write(b)

        timings['write_files_ms'] = round((time.time() - stage_start) * 1000, 2)

        # 5. Run rddetector

        stage_start = time.time()

        self.update_state(state='STARTED', meta={'progress': 50, 'stage': 'running_rddetector', 'timings': timings.copy()})

        try:

            exe = _ensure_rddetector()

        except Exception as e:

            err = _make_error_json(

                'Test tool not installed',

                'RDD_NOT_FOUND', 'run_tool', str(e),

                traceback.format_exc()

            )

            _safe_update_task(job_id, {

                'status': 'fail',

                'finished_at': datetime.now(),

                'error': err,

            })

            return {'status': 'error', 'error': err}

        csv_path = os.path.join(tmpdir, 'report.csv')

        try:

            out_txt, err_txt = _run_rddetector(exe, tmpdir, csv_path, threads=2)

        except Exception as e:

            err = _make_error_json(

                'Test tool execution failed',

                'RDD_RUN_ERROR', 'run_tool', str(e),

                traceback.format_exc()

            )

            _safe_update_task(job_id, {

                'status': 'fail',

                'finished_at': datetime.now(),

                'error': err,

            })

            return {'status': 'error', 'error': err}

        timings['rddetector_ms'] = round((time.time() - stage_start) * 1000, 2)

        # 6. Parse results

        stage_start = time.time()

        self.update_state(state='STARTED', meta={'progress': 80, 'stage': 'parsing_results', 'timings': timings.copy()})

        try:

            result = _parse_csv_report(csv_path)

        except Exception as e:

            err = _make_error_json(

                'Report parse failed',

                'CSV_PARSE_ERROR', 'parse_report', str(e),

                traceback.format_exc()

            )

            _safe_update_task(job_id, {

                'status': 'fail',

                'finished_at': datetime.now(),

                'error': err,

            })

            return {'status': 'error', 'error': err}

        timings['parse_results_ms'] = round((time.time() - stage_start) * 1000, 2)

        # 7. Extract metadata

        method_val = _infer_lcplt_method(n_bits, out_txt, err_txt)

        lcplt_timings = _extract_lcplt_timings(out_txt, err_txt)

        # 合并 LC-PLT 内部耗时到 timings

        timings.update(lcplt_timings)

        # 计算总耗时

        timings['total_task_ms'] = round((time.time() - task_start_time) * 1000, 2)

        # 获取 worker 节点标识

        worker_node = os.environ.get('WORKER_NODE_ID', '') or self.request.hostname or 'unknown'

        result.update({

            'jobId': job_id,

            'projectId': project_id,

            'adapter': 'raw',

            'primitive': primitive,

            'seedHex': seed_hex,

            'nBits': n_bits,

            'mSeq': m_seq,

            'algorithmType': algo_type,

            'method': method_val,

            'lcpltTimings': lcplt_timings,

            'pipelineTimings': timings,  # 全流程耗时

            'celeryTaskId': self.request.id,

            'workerHostname': self.request.hostname,

            'workerNode': worker_node,

        })

        # 7.5 采集环境信息（可复现性支持）

        env_info = collect_env_info(self)

        input_hash = compute_input_hash(seed_hex, n_bits, m_seq, primitive)

        # 8. Update database

        self.update_state(state='STARTED', meta={'progress': 90, 'stage': 'saving_results', 'timings': timings.copy()})

        _safe_update_task(job_id, {

            'status': 'success',

            'finished_at': datetime.now(),

            'result_json': json.dumps(result, ensure_ascii=False),

            'error': None,

            'lcplt_total_ms': lcplt_timings.get('total_ms'),

            'lcplt_h2d_ms': lcplt_timings.get('h2d_ms'),

            'lcplt_kernel_ms': lcplt_timings.get('kernel_ms'),

            'lcplt_d2h_ms': lcplt_timings.get('d2h_ms'),

            # 可复现性字段

            'env_json': env_info_to_json(env_info),

            'input_hash': input_hash,

            'exec_path': method_val,

            # 分布式计算字段

            'worker_node': worker_node,

        })

        # Cleanup temp files

        try:

            import shutil

            shutil.rmtree(tmpdir, ignore_errors=True)

        except Exception:

            pass

        return {'status': 'success', 'result': result}

    except SoftTimeLimitExceeded:

        err = _make_error_json(

            'Task execution timeout',

            'SOFT_TIMEOUT', 'execution',

            'Task exceeded soft time limit'

        )

        _safe_update_task(job_id, {

            'status': 'fail',

            'finished_at': datetime.now(),

            'error': err,

        })

        return {'status': 'timeout', 'error': err}

    except Exception as exc:

        err = _make_error_json(

            'System error',

            'UNKNOWN', 'execution', str(exc),

            traceback.format_exc()

        )

        _safe_update_task(job_id, {

            'status': 'fail',

            'finished_at': datetime.now(),

            'error': err,

        })

        if self.request.retries < self.max_retries:

            raise self.retry(exc=exc)

        return {'status': 'error', 'error': err}
