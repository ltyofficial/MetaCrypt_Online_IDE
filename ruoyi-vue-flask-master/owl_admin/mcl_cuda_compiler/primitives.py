# -*- coding: utf-8 -*-
"""
CUDA 原语操作定义

定义可在 Numba CUDA 内核中使用的密码学原语操作。
这些是基础操作，用于组合构建更复杂的密码算法。

注意: 这些原语不是预定义内核，而是可复用的基础操作。
用户算法通过组合这些原语来实现具体功能。
"""

from typing import Dict, List, Tuple


# ============================================================
# 常量定义
# ============================================================

# 32位掩码
MASK_32 = 0xFFFFFFFF

# 64位掩码
MASK_64 = 0xFFFFFFFFFFFFFFFF


# ============================================================
# Numba CUDA 原语代码模板
# ============================================================

# 循环左移 (32位)
ROTL32_CODE = """
@cuda.jit(device=True)
def rotl32(x, n):
    '''32位循环左移'''
    return uint32(((x << n) | (x >> (32 - n))) & 0xFFFFFFFF)
"""

# 循环右移 (32位)
ROTR32_CODE = """
@cuda.jit(device=True)
def rotr32(x, n):
    '''32位循环右移'''
    return uint32(((x >> n) | (x << (32 - n))) & 0xFFFFFFFF)
"""

# 32位加法 (带溢出处理)
ADD32_CODE = """
@cuda.jit(device=True)
def add32(a, b):
    '''32位加法'''
    return uint32((a + b) & 0xFFFFFFFF)
"""

# 异或操作
XOR_CODE = """
@cuda.jit(device=True)
def xor_op(a, b):
    '''异或操作'''
    return uint32(a ^ b)
"""

# 与操作
AND_CODE = """
@cuda.jit(device=True)
def and_op(a, b):
    '''与操作'''
    return uint32(a & b)
"""

# 或操作
OR_CODE = """
@cuda.jit(device=True)
def or_op(a, b):
    '''或操作'''
    return uint32(a | b)
"""

# 取反操作
NOT_CODE = """
@cuda.jit(device=True)
def not_op(x):
    '''取反操作'''
    return uint32(~x & 0xFFFFFFFF)
"""

# 字节交换 (大小端转换)
BSWAP32_CODE = """
@cuda.jit(device=True)
def bswap32(x):
    '''32位字节序交换'''
    return uint32(
        ((x & 0xFF000000) >> 24) |
        ((x & 0x00FF0000) >> 8) |
        ((x & 0x0000FF00) << 8) |
        ((x & 0x000000FF) << 24)
    )
"""

# 条件选择 (三元操作)
SELECT_CODE = """
@cuda.jit(device=True)
def select(cond, a, b):
    '''条件选择: cond ? a : b'''
    if cond:
        return uint32(a)
    return uint32(b)
"""

# 位混合 (Ch 函数, 用于 SHA-256 等)
CH_CODE = """
@cuda.jit(device=True)
def ch(x, y, z):
    '''CH 函数: (x & y) ^ (~x & z)'''
    return uint32((x & y) ^ (~x & z))
"""

# 位混合 (Maj 函数, 用于 SHA-256 等)
MAJ_CODE = """
@cuda.jit(device=True)
def maj(x, y, z):
    '''MAJ 函数: (x & y) ^ (x & z) ^ (y & z)'''
    return uint32((x & y) ^ (x & z) ^ (y & z))
"""

# 位混合 (Parity 函数, 用于 SHA-1 等)
PARITY_CODE = """
@cuda.jit(device=True)
def parity(x, y, z):
    '''PARITY 函数: x ^ y ^ z'''
    return uint32(x ^ y ^ z)
"""


# ============================================================
# 原语注册表
# ============================================================

# 所有可用原语的代码模板
PRIMITIVE_TEMPLATES: Dict[str, str] = {
    'rotl32': ROTL32_CODE,
    'rotr32': ROTR32_CODE,
    'add32': ADD32_CODE,
    'xor': XOR_CODE,
    'and': AND_CODE,
    'or': OR_CODE,
    'not': NOT_CODE,
    'bswap32': BSWAP32_CODE,
    'select': SELECT_CODE,
    'ch': CH_CODE,
    'maj': MAJ_CODE,
    'parity': PARITY_CODE,
}


def get_primitive_code(name: str) -> str:
    """
    获取指定原语的 Numba CUDA 代码
    
    参数:
        name: 原语名称
        
    返回:
        原语的 Numba Python 代码字符串
    """
    return PRIMITIVE_TEMPLATES.get(name, '')


def get_all_primitives() -> str:
    """
    获取所有原语的代码
    
    返回:
        所有原语的 Numba Python 代码
    """
    return '\n'.join(PRIMITIVE_TEMPLATES.values())


def get_primitives(names: List[str]) -> str:
    """
    获取指定原语列表的代码
    
    参数:
        names: 原语名称列表
        
    返回:
        请求的原语的 Numba Python 代码
    """
    codes = []
    for name in names:
        code = get_primitive_code(name)
        if code:
            codes.append(code)
    return '\n'.join(codes)


# ============================================================
# 原语检测
# ============================================================

def detect_required_primitives(code: str) -> List[str]:
    """
    检测代码中使用的原语
    
    参数:
        code: Python 代码字符串
        
    返回:
        使用到的原语名称列表
    """
    required = []
    
    # 检测各种原语的使用
    primitive_patterns = {
        'rotl32': ['rotl32(', 'rotl('],
        'rotr32': ['rotr32(', 'rotr('],
        'add32': ['add32('],
        'bswap32': ['bswap32(', 'bswap('],
        'ch': ['ch('],
        'maj': ['maj('],
        'parity': ['parity('],
    }
    
    for prim_name, patterns in primitive_patterns.items():
        for pattern in patterns:
            if pattern in code:
                required.append(prim_name)
                break
    
    return required
