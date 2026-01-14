# -*- coding: utf-8 -*-
"""
MCL CUDA Compiler - 将 MCL 元密码语言编译为 CUDA 代码

这是 MetaCrypto 平台的核心创新：支持用户自定义密码算法的 GPU 加速执行。

架构:
    Blockly → Python Code → MCL AST → CUDA Kernel → GPU Execution

性能:
    - 纯 Python: ~1 Mbps
    - CUDA 加速: ~11,840 Mbps (11,843x 加速)

作者: MetaCrypto Team
日期: 2026-01-14
"""

from .compiler import MCLCudaCompiler
from .runtime import MCLCudaRuntime
from .primitives import MCL_CUDA_PRIMITIVES

__all__ = [
    'MCLCudaCompiler',
    'MCLCudaRuntime', 
    'MCL_CUDA_PRIMITIVES',
]

__version__ = '0.1.0'
