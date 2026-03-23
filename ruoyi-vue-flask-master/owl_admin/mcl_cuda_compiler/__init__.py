# -*- coding: utf-8 -*-
"""
MCL CUDA 编译器

将 MCL 元密码语言编译为 CUDA 代码，实现用户自定义密码算法的 GPU 加速。

架构:
    Blockly 可视化 (MCL 伪代码) → MCL AST → Numba CUDA 内核 → GPU 执行

核心创新:
    - 无预定义内核，完全从用户代码动态生成
    - 任意用户算法都能获得 GPU 加速
    - 基于 MCL 元密码语言的形式化语义

性能:
    - 纯 Python: ~1 MB/s
    - CUDA 加速: ~100+ MB/s (100x+ 加速比)

作者: MetaCrypto Team
日期: 2026-01-14
"""

from .compiler import MCLCudaCompiler, compile_to_cuda
from .runtime import MCLCudaRuntime, generate_random_sequence, CUDA_AVAILABLE
from .dynamic_kernel import (
    DynamicKernelGenerator,
    NumbaCodeGenerator,
    generate_kernel_from_code,
    generate_with_kernel,
)
from .mcl_pseudo_parser import MCLPseudoParser, parse_mcl_pseudo
from .ast_nodes import MCLProgram, MCLOpType
from .sm4_utils import sm4_key_schedule, sm4_encrypt_block, SM4_SBOX

__all__ = [
    # 核心类
    'MCLCudaCompiler',
    'MCLCudaRuntime',
    'DynamicKernelGenerator',
    'NumbaCodeGenerator',
    'MCLPseudoParser',

    # 便捷函数
    'compile_to_cuda',
    'generate_random_sequence',
    'generate_kernel_from_code',
    'generate_with_kernel',
    'parse_mcl_pseudo',
    'sm4_key_schedule',
    'sm4_encrypt_block',

    # AST 节点
    'MCLProgram',
    'MCLOpType',

    # 常量
    'CUDA_AVAILABLE',
    'SM4_SBOX',
]

__version__ = '0.4.0'
