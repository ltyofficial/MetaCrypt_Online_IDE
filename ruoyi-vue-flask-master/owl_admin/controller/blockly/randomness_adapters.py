# -*- coding: utf-8 -*-

"""标准适配器（DRBG/运行模式）用于将确定性密码学原语封装为随机位生成器。

本模块提供三个通用生成器：
- Hash_DRBG：基于哈希函数的简化构造（以种子为状态，计数器扩展）
- CTR_DRBG：基于分组密码的计数器模式（以种子派生 key/nonce，计数器扩展）
- Stream：直接使用流密码原语生成密钥流（一次初始化，不重播种）

注意：这是最小实现，目标是稳定、可复现的样本生成，用于随机性统计测试。
"""

import math
from typing import Callable, List


def _to_bytes(data) -> bytes:
    if isinstance(data, (bytes, bytearray)):
        return bytes(data)
    if isinstance(data, str):
        return data.encode('utf-8')
    raise TypeError('primitive 返回类型必须是 bytes/bytearray')


def hash_drbg_generate(hash_func: Callable[[bytes], bytes], seed: bytes, n_bits: int, m_seq: int) -> List[bytes]:
    """基于哈希函数的简化 DRBG。

    - 状态 V 初始化为 seed
    - 对于第 j 个序列：依次计算 block = H(V || ctr)，拼接至所需长度；序列结束后更新 V = H(V || 0x01)
    - 保证不重播种、可复现
    """
    n_bytes = math.ceil(n_bits / 8)
    V = bytes(seed)
    out_list: List[bytes] = []
    for _ in range(m_seq):
        buf = bytearray()
        ctr = 0
        while len(buf) < n_bytes:
            block = _to_bytes(hash_func(V + ctr.to_bytes(8, 'big')))
            if not isinstance(block, (bytes, bytearray)) or len(block) == 0:
                raise ValueError('hash_func 返回空输出')
            buf.extend(block)
            ctr += 1
        out_list.append(bytes(buf[:n_bytes]))
        # 更新内部状态
        V = _to_bytes(hash_func(V + b"\x01"))
    return out_list


def ctr_drbg_generate(enc_block_func: Callable[[bytes, bytes], bytes], seed: bytes, n_bits: int, m_seq: int, block_size: int = 16) -> List[bytes]:
    """基于分组密码的计数器模式生成器。

    - 约定 enc_block_func(key, block) -> block_size bytes
    - 派生 key = seed 前 block_size*2 字节（不足右侧补 0），nonce = seed 后 block_size 字节（不足左侧补 0）
    - 第 j 个序列：对 block = nonce[0:block_size-8] || ctr 的每个计数进行加密，拼接到需求长度；序列结束后 nonce = enc_block_func(key, nonce)
    """
    n_bytes = math.ceil(n_bits / 8)
    s = bytes(seed)
    # 派生 key/nonce（简单、可复现的规则）
    key_len = block_size * 2
    if len(s) < key_len:
        s = s + b"\x00" * (key_len - len(s))
    key = s[:key_len]
    # 压缩到 block_size（部分算法允许更长 key，此处仅作为生成器状态）
    key = key[:block_size]
    nonce = s[-block_size:] if len(s) >= block_size else (b"\x00" * (block_size - len(s)) + s)

    out_list: List[bytes] = []
    for _ in range(m_seq):
        buf = bytearray()
        ctr = 0
        while len(buf) < n_bytes:
            prefix = nonce[: max(0, block_size - 8)]
            block_in = prefix + ctr.to_bytes(8, 'big')
            block_out = _to_bytes(enc_block_func(key, block_in))
            if len(block_out) < block_size:
                raise ValueError('enc_block_func 必须返回 block_size 字节')
            buf.extend(block_out)
            ctr += 1
        out_list.append(bytes(buf[:n_bytes]))
        # 更新 nonce 作为下一个序列的状态推进
        nonce = _to_bytes(enc_block_func(key, nonce))
    return out_list


def stream_generate(stream_func: Callable[..., bytes], seed: bytes, n_bits: int, m_seq: int) -> List[bytes]:
    """流密码直接生成密钥流。

    - 约定 stream_func 的签名支持两种：
      1) stream_func(n_bytes: int, seed: bytes) -> bytes
      2) stream_func(n_bytes: int, key: bytes, nonce: bytes) -> bytes
    - 本实现不重播种，seed 固定；每序列结束后以简单规则推进 nonce = stream_func(block_size, seed)[:len(nonce)]
    """
    import inspect
    n_bytes = math.ceil(n_bits / 8)
    s = bytes(seed)

    out_list: List[bytes] = []
    sig = inspect.signature(stream_func)
    params = list(sig.parameters.values())
    # 推断是否为 (n, seed) 或 (n, key, nonce)
    use_key_nonce = len(params) >= 3
    key = s
    nonce = s[:16] if len(s) >= 16 else s + b"\x00" * (16 - len(s))

    for _ in range(m_seq):
        if use_key_nonce:
            ks = _to_bytes(stream_func(n_bytes, key, nonce))
        else:
            ks = _to_bytes(stream_func(n_bytes, s))
        if len(ks) < n_bytes:
            raise ValueError('stream_func 返回长度不足 n_bytes')
        out_list.append(ks[:n_bytes])
        # 简单推进 nonce，保持可复现
        if use_key_nonce:
            advance = _to_bytes(stream_func(16, key, nonce))
            nonce = advance[:len(nonce)] if len(advance) >= len(nonce) else advance + b"\x00" * (len(nonce) - len(advance))
    return out_list