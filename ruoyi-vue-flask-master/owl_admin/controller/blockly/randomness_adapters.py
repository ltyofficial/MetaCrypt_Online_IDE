# -*- coding: utf-8 -*-

"""原语直通适配器：直接调用用户提供的生成函数，不做额外扩展。"""

import math
import inspect
from typing import Callable, List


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