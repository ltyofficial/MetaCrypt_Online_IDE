# -*- coding: utf-8 -*-
# Distributed Task Routing - Smart queue selection based on task workload

"""
Queue Architecture:
    gpu_high    - Large tasks (>= 10^8 bits), high-end GPU nodes
    gpu_low     - Medium tasks (>= 10^7 bits), entry-level GPU nodes  
    cpu_high    - Small tasks (>= 10^6 bits), multi-core CPU nodes
    cpu_default - Micro tasks (< 10^6 bits), any node
"""

from typing import Tuple


# Queue definitions
QUEUE_GPU_HIGH = 'gpu_high'
QUEUE_GPU_LOW = 'gpu_low'
QUEUE_CPU_HIGH = 'cpu_high'
QUEUE_CPU_DEFAULT = 'cpu_default'

# Thresholds (total bits = n_bits * m_seq)
THRESHOLD_GPU_HIGH = 100_000_000   # >= 100M bits -> gpu_high
THRESHOLD_GPU_LOW = 10_000_000     # >= 10M bits -> gpu_low
THRESHOLD_CPU_HIGH = 1_000_000     # >= 1M bits -> cpu_high


def route_randomness_task(n_bits: int, m_seq: int = 1) -> Tuple[str, str]:
    """
    Route randomness test task to appropriate queue based on workload
    
    Args:
        n_bits: Bits per sequence
        m_seq: Number of sequences
    
    Returns:
        Tuple[queue_name, reason]: Selected queue and routing reason
    """
    total_bits = n_bits * m_seq
    
    if total_bits >= THRESHOLD_GPU_HIGH:
        return QUEUE_GPU_HIGH, f'Large task ({total_bits/1e6:.1f}M bits) -> GPU high-end'
    
    if total_bits >= THRESHOLD_GPU_LOW:
        return QUEUE_GPU_LOW, f'Medium task ({total_bits/1e6:.1f}M bits) -> GPU entry'
    
    if total_bits >= THRESHOLD_CPU_HIGH:
        return QUEUE_CPU_HIGH, f'Small task ({total_bits/1e6:.1f}M bits) -> CPU multi-core'
    
    return QUEUE_CPU_DEFAULT, f'Micro task ({total_bits/1e3:.1f}K bits) -> any node'


def get_all_queues() -> list:
    """Get all defined queue names"""
    return [QUEUE_GPU_HIGH, QUEUE_GPU_LOW, QUEUE_CPU_HIGH, QUEUE_CPU_DEFAULT]


def get_gpu_queues() -> list:
    """Get GPU-capable queue names"""
    return [QUEUE_GPU_HIGH, QUEUE_GPU_LOW]


def get_cpu_queues() -> list:
    """Get CPU-only queue names"""
    return [QUEUE_CPU_HIGH, QUEUE_CPU_DEFAULT]


# For backward compatibility with existing single-queue setup
QUEUE_RANDOMNESS_LEGACY = 'randomness'


def is_distributed_mode() -> bool:
    """
    Check if running in distributed multi-queue mode.
    Default is legacy (single-queue) mode for backward compatibility.
    Set CELERY_DISTRIBUTED_QUEUES=1 to enable multi-queue routing.
    """
    import os
    return os.environ.get('CELERY_DISTRIBUTED_QUEUES', '').lower() in ('1', 'true', 'yes')


def route_task(n_bits: int, m_seq: int = 1) -> str:
    """
    Main routing function with legacy mode support
    
    Args:
        n_bits: Bits per sequence
        m_seq: Number of sequences
    
    Returns:
        str: Target queue name
    """
    # 默认使用 legacy 单队列模式（randomness）
    # 只有显式设置 CELERY_DISTRIBUTED_QUEUES=1 才启用多队列路由
    if not is_distributed_mode():
        return QUEUE_RANDOMNESS_LEGACY
    
    queue, _ = route_randomness_task(n_bits, m_seq)
    return queue
