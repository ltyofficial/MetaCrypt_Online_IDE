# -*- coding: utf-8 -*-
# Environment info collector for reproducibility
# Created: 2026-01-12

import os
import sys
import platform
import hashlib
import subprocess
import json
from typing import Dict, Any, Optional
from datetime import datetime, timezone


def get_python_runtime_info() -> Dict[str, Any]:
    """Collect Python runtime info"""
    return {
        'version': sys.version,
        'version_info': list(sys.version_info[:3]),
        'executable': sys.executable,
        'implementation': platform.python_implementation(),
    }


def get_os_info() -> Dict[str, Any]:
    """Collect OS info"""
    return {
        'system': platform.system(),
        'release': platform.release(),
        'version': platform.version(),
        'machine': platform.machine(),
        'processor': platform.processor(),
    }


def get_go_version() -> Optional[str]:
    """Get Go version if installed"""
    try:
        result = subprocess.run(
            ['go', 'version'],
            capture_output=True,
            text=True,
            timeout=5
        )
        if result.returncode == 0:
            parts = result.stdout.strip().split()
            if len(parts) >= 3:
                return parts[2]
    except Exception:
        pass
    return None


def get_cuda_info() -> Dict[str, Any]:
    """Collect CUDA info"""
    cuda_info = {
        'available': False,
        'version': None,
        'driver_version': None,
    }
    
    try:
        result = subprocess.run(
            ['nvidia-smi', '--query-gpu=driver_version', '--format=csv,noheader'],
            capture_output=True,
            text=True,
            timeout=10
        )
        if result.returncode == 0:
            cuda_info['driver_version'] = result.stdout.strip().split('\n')[0]
            cuda_info['available'] = True
    except Exception:
        pass
    
    try:
        result = subprocess.run(
            ['nvcc', '--version'],
            capture_output=True,
            text=True,
            timeout=5
        )
        if result.returncode == 0:
            for line in result.stdout.split('\n'):
                if 'release' in line.lower():
                    parts = line.split('release')
                    if len(parts) > 1:
                        ver = parts[1].split(',')[0].strip()
                        cuda_info['version'] = ver
                        cuda_info['available'] = True
                        break
    except Exception:
        pass
    
    return cuda_info


def get_gpu_info() -> Dict[str, Any]:
    """Collect GPU info"""
    gpu_info = {
        'name': None,
        'memory_mb': None,
        'compute_capability': None,
    }
    
    try:
        result = subprocess.run(
            ['nvidia-smi', '--query-gpu=name,memory.total', '--format=csv,noheader,nounits'],
            capture_output=True,
            text=True,
            timeout=10
        )
        if result.returncode == 0:
            line = result.stdout.strip().split('\n')[0]
            parts = [p.strip() for p in line.split(',')]
            if len(parts) >= 1:
                gpu_info['name'] = parts[0]
            if len(parts) >= 2:
                try:
                    gpu_info['memory_mb'] = int(float(parts[1]))
                except ValueError:
                    pass
    except Exception:
        pass
    
    return gpu_info


def get_lcplt_dll_info() -> Dict[str, Any]:
    """Get LCPLT DLL info"""
    dll_info = {
        'exists': False,
        'path': None,
        'hash': None,
    }
    
    randomness_root = os.environ.get('RANDOMNESS_ROOT', '')
    if randomness_root:
        dll_candidates = [
            os.path.join(randomness_root, 'gpu', 'bin', 'lcplt_cuda.dll'),
            os.path.join(randomness_root, 'gpu', 'bin', 'lcplt_cuda.so'),
        ]
        for dll_path in dll_candidates:
            if os.path.isfile(dll_path):
                dll_info['exists'] = True
                dll_info['path'] = dll_path
                try:
                    with open(dll_path, 'rb') as f:
                        dll_info['hash'] = 'sha256:' + hashlib.sha256(f.read()).hexdigest()[:16]
                except Exception:
                    pass
                break
    
    return dll_info


def get_celery_info(task_instance=None) -> Dict[str, Any]:
    """Get Celery worker info"""
    celery_info = {
        'worker_id': None,
        'hostname': None,
    }
    
    if task_instance and hasattr(task_instance, 'request'):
        req = task_instance.request
        celery_info['worker_id'] = getattr(req, 'id', None)
        celery_info['hostname'] = getattr(req, 'hostname', None)
    
    return celery_info


def collect_env_info(task_instance=None) -> Dict[str, Any]:
    """
    Collect complete execution environment info
    
    Args:
        task_instance: Celery task instance (optional)
    
    Returns:
        Dict with complete environment info
    """
    return {
        'runtime': {
            'python': get_python_runtime_info(),
            'go_version': get_go_version(),
        },
        'os': get_os_info(),
        'cuda': get_cuda_info(),
        'gpu': get_gpu_info(),
        'dependencies': {
            'lcplt_dll': get_lcplt_dll_info(),
        },
        'execution': {
            'celery': get_celery_info(task_instance),
            'collected_at': datetime.now(timezone.utc).isoformat(),
        },
    }


def compute_input_hash(seed_hex: Optional[str], n_bits: int, m_seq: int, primitive: str) -> str:
    """
    Compute input hash for reproducibility verification
    
    Args:
        seed_hex: Hex seed
        n_bits: Bits per sequence
        m_seq: Number of sequences
        primitive: Primitive function name
    
    Returns:
        SHA256 hash (64 hex chars)
    """
    input_str = json.dumps({
        'seed_hex': seed_hex or '',
        'n_bits': n_bits,
        'm_seq': m_seq,
        'primitive': primitive,
    }, sort_keys=True, separators=(',', ':'))
    
    return hashlib.sha256(input_str.encode('utf-8')).hexdigest()


def env_info_to_json(env_info: Dict[str, Any]) -> str:
    """Serialize env info to JSON string"""
    return json.dumps(env_info, ensure_ascii=False, indent=None)


if __name__ == '__main__':
    info = collect_env_info()
    print(json.dumps(info, indent=2, ensure_ascii=False))
