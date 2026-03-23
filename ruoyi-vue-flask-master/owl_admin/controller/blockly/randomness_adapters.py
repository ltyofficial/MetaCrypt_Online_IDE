# -*- coding: utf-8 -*-

"""
随机序列生成适配器

提供多种方式生成随机序列：
1. raw_generate: 直接调用用户原语函数（CPU）
2. gpu_generate: 使用 MCL CUDA Compiler 加速（GPU）
"""

import math
import inspect
from typing import Callable, List, Optional


def _to_bytes(data) -> bytes:
    if isinstance(data, (bytes, bytearray)):
        return bytes(data)
    if isinstance(data, str):
        return data.encode('utf-8')
    raise TypeError('primitive 返回类型必须是 bytes/bytearray')


def raw_generate(primitive_func: Callable[..., bytes], seed: bytes, n_bits: int, m_seq: int) -> List[bytes]:
    """直接调用原始原语生成字节，不做额外扩展逻辑，适用于评估原算法本身。

    支持的签名：
    1) primitive_func(n_bytes: int) -> bytes
    2) primitive_func(n_bytes: int, seed: bytes) -> bytes
    3) primitive_func(seed: bytes, n_bytes: int) -> bytes
    要求返回长度不少于 n_bytes；不足则报错，避免额外扩展影响评估。
    """
    n_bytes = math.ceil(n_bits / 8)
    sig = inspect.signature(primitive_func)
    params = list(sig.parameters.values())

    def _call() -> bytes:
        if len(params) == 1:
            return _to_bytes(primitive_func(n_bytes))
        if len(params) >= 2:
            # 兼容 (n_bytes, seed) 或 (seed, n_bytes)
            try:
                return _to_bytes(primitive_func(n_bytes, seed))
            except TypeError:
                return _to_bytes(primitive_func(seed, n_bytes))
        # 极端情况下，尝试无参调用
        return _to_bytes(primitive_func())

    out_list: List[bytes] = []
    for _ in range(m_seq):
        data = _call()
        if len(data) < n_bytes:
            raise ValueError('原语返回长度不足，无法用于随机性评估')
        out_list.append(bytes(data[:n_bytes]))
    return out_list


def gpu_generate(mcl_code: str, main_func: str, seed: bytes, n_bits: int, m_seq: int) -> List[bytes]:
    """
    使用 MCL CUDA Compiler 进行 GPU 加速生成

    参数:
        mcl_code: 前端生成的 MCL 伪代码（包含密码算法）
        main_func: 主生成函数名（如 'generate', 'sm4_encrypt' 等）
        seed: 随机种子
        n_bits: 每序列的位数
        m_seq: 生成的序列数量

    返回:
        生成的字节序列列表

    说明:
        - 使用 CTR 模式并行：output[i] = UserFunc(seed || counter + i)
        - 每个 GPU 线程独立计算一个输出块
        - 支持 S-box 密码算法（如 SM4）的 GPU 加速
        - 相比纯 CPU 可达 100x+ 加速
    """
    try:
        from owl_admin.mcl_cuda_compiler import (
            generate_random_sequence, CUDA_AVAILABLE,
            sm4_key_schedule, SM4_SBOX,
        )
    except ImportError as e:
        raise ImportError(f'MCL CUDA Compiler 模块未安装: {e}')

    if not CUDA_AVAILABLE:
        raise RuntimeError('CUDA 不可用，请检查 GPU 驱动和 Numba 安装')

    n_bytes = math.ceil(n_bits / 8)
    out_list: List[bytes] = []

    # 检测是否包含 SM4/需要轮密钥的算法
    extra_params = None
    if 'PARAM_ARRAY rk' in mcl_code or 'SM4_SBOX_SUBSTITUTE' in mcl_code:
        # 提取 S-box（使用 SM4 标准 S-box 或从 MCL 代码提取）
        sbox = SM4_SBOX
        # 使用种子的前 16 字节作为 SM4 密钥
        key = (seed + b'\x00' * 16)[:16]
        import numpy as np
        rk = sm4_key_schedule(key, sbox)
        extra_params = {'rk': rk}

    for seq_idx in range(m_seq):
        # 每个序列使用不同的种子派生
        # 格式: seed || seq_index (4 bytes, big-endian)
        seq_seed = seed + seq_idx.to_bytes(4, 'big')

        # 调用 MCL CUDA Compiler 生成
        result = generate_random_sequence(
            mcl_code=mcl_code,
            seed=seq_seed,
            n_bits=n_bits,
            use_gpu=True,
            extra_params=extra_params,
        )

        if len(result) < n_bytes:
            raise ValueError(f'GPU 生成长度不足: 期望 {n_bytes}，实际 {len(result)}')

        out_list.append(bytes(result[:n_bytes]))

    return out_list


def is_gpu_available() -> bool:
    """检查 GPU 加速是否可用"""
    try:
        from owl_admin.mcl_cuda_compiler import CUDA_AVAILABLE
        return CUDA_AVAILABLE
    except ImportError:
        return False


def get_gpu_info() -> Optional[dict]:
    """获取 GPU 设备信息"""
    try:
        from owl_admin.mcl_cuda_compiler import MCLCudaRuntime
        runtime = MCLCudaRuntime()
        if runtime.is_available():
            return runtime.get_device_info()
        return None
    except Exception:
        return None