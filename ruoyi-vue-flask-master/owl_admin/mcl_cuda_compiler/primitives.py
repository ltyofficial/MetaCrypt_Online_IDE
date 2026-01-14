# -*- coding: utf-8 -*-
"""
MCL CUDA 基本操作库

定义所有 MCL 元模型算子的 CUDA 实现。
这些函数将被编译为 CUDA device 函数，供用户算法内核调用。

MCL 算子分类:
1. 组合逻辑元: AND, OR, XOR, NOT, AND_XOR, OR_AND
2. 移位运算元: SHL, SHR, ROTL, ROTR  
3. SBOX 元: S盒查表
4. 算术运算元: ADD, SUB, MUL_MOD
5. 控制元: FOR, IF/ELSE

所有操作数统一为 32 bit (uint32_t)
"""

from typing import Dict

# CUDA 基本类型定义
CUDA_HEADER = '''
#include <stdint.h>
#include <cuda_runtime.h>

// MCL 基本类型
typedef uint32_t mcl_u32;
typedef uint8_t mcl_u8;

// 常量内存中的 S盒（最多支持 256 字节）
__constant__ mcl_u32 d_sbox[256];

'''

# MCL 基本操作的 CUDA 实现
MCL_CUDA_PRIMITIVES: Dict[str, str] = {}

# ============= 1. 组合逻辑运算 =============

MCL_CUDA_PRIMITIVES['and'] = '''
__device__ __forceinline__ mcl_u32 mcl_and(mcl_u32 a, mcl_u32 b) {
    return a & b;
}
'''

MCL_CUDA_PRIMITIVES['or'] = '''
__device__ __forceinline__ mcl_u32 mcl_or(mcl_u32 a, mcl_u32 b) {
    return a | b;
}
'''

MCL_CUDA_PRIMITIVES['xor'] = '''
__device__ __forceinline__ mcl_u32 mcl_xor(mcl_u32 a, mcl_u32 b) {
    return a ^ b;
}
'''

MCL_CUDA_PRIMITIVES['not'] = '''
__device__ __forceinline__ mcl_u32 mcl_not(mcl_u32 a) {
    return ~a;
}
'''

# 复合逻辑运算（带隐式临时变量）
MCL_CUDA_PRIMITIVES['and_xor'] = '''
__device__ __forceinline__ mcl_u32 mcl_and_xor(mcl_u32 a, mcl_u32 b, mcl_u32 c) {
    // (A & B) ^ C
    return (a & b) ^ c;
}
'''

MCL_CUDA_PRIMITIVES['or_and'] = '''
__device__ __forceinline__ mcl_u32 mcl_or_and(mcl_u32 a, mcl_u32 b, mcl_u32 c) {
    // (A | B) & C
    return (a | b) & c;
}
'''

MCL_CUDA_PRIMITIVES['xor_xor'] = '''
__device__ __forceinline__ mcl_u32 mcl_xor_xor(mcl_u32 a, mcl_u32 b, mcl_u32 c) {
    // A ^ B ^ C
    return a ^ b ^ c;
}
'''

# ============= 2. 移位运算 =============

MCL_CUDA_PRIMITIVES['shl'] = '''
__device__ __forceinline__ mcl_u32 mcl_shl(mcl_u32 x, mcl_u32 n) {
    return x << (n & 31);
}
'''

MCL_CUDA_PRIMITIVES['shr'] = '''
__device__ __forceinline__ mcl_u32 mcl_shr(mcl_u32 x, mcl_u32 n) {
    return x >> (n & 31);
}
'''

MCL_CUDA_PRIMITIVES['rotl'] = '''
__device__ __forceinline__ mcl_u32 mcl_rotl(mcl_u32 x, mcl_u32 n) {
    n = n & 31;
    return (x << n) | (x >> (32 - n));
}
'''

MCL_CUDA_PRIMITIVES['rotr'] = '''
__device__ __forceinline__ mcl_u32 mcl_rotr(mcl_u32 x, mcl_u32 n) {
    n = n & 31;
    return (x >> n) | (x << (32 - n));
}
'''

# 带组合操作的循环左移
MCL_CUDA_PRIMITIVES['rotl_xor'] = '''
__device__ __forceinline__ mcl_u32 mcl_rotl_xor(mcl_u32 x, mcl_u32 n) {
    // X ^ (X <<< n)
    mcl_u32 rotated = mcl_rotl(x, n);
    return x ^ rotated;
}
'''

MCL_CUDA_PRIMITIVES['rotl_and'] = '''
__device__ __forceinline__ mcl_u32 mcl_rotl_and(mcl_u32 x, mcl_u32 n) {
    // X & (X <<< n)
    mcl_u32 rotated = mcl_rotl(x, n);
    return x & rotated;
}
'''

# ============= 3. S盒运算 =============

MCL_CUDA_PRIMITIVES['sbox'] = '''
__device__ __forceinline__ mcl_u32 mcl_sbox_lookup(mcl_u32 x, const mcl_u32* sbox) {
    // 8-bit S盒查表
    return sbox[x & 0xFF];
}

__device__ __forceinline__ mcl_u32 mcl_sbox_lookup_const(mcl_u32 x) {
    // 使用常量内存中的 S盒
    return d_sbox[x & 0xFF];
}
'''

MCL_CUDA_PRIMITIVES['sbox_4x4'] = '''
__device__ __forceinline__ mcl_u32 mcl_sbox_4x4(mcl_u32 x, const mcl_u32* sbox) {
    // 4-bit S盒查表 (16 entries)
    return sbox[x & 0x0F];
}
'''

# ============= 4. 算术运算 =============

MCL_CUDA_PRIMITIVES['add'] = '''
__device__ __forceinline__ mcl_u32 mcl_add(mcl_u32 a, mcl_u32 b) {
    return (a + b) & 0xFFFFFFFF;
}
'''

MCL_CUDA_PRIMITIVES['sub'] = '''
__device__ __forceinline__ mcl_u32 mcl_sub(mcl_u32 a, mcl_u32 b) {
    return (a - b) & 0xFFFFFFFF;
}
'''

MCL_CUDA_PRIMITIVES['mul_mod'] = '''
__device__ __forceinline__ mcl_u32 mcl_mul_mod(mcl_u32 a, mcl_u32 b, mcl_u32 mod) {
    // 模乘运算
    return (mcl_u32)(((uint64_t)a * b) % mod);
}
'''

# ============= 5. 字节操作 =============

MCL_CUDA_PRIMITIVES['byte_swap'] = '''
__device__ __forceinline__ mcl_u32 mcl_byte_swap(mcl_u32 x) {
    // 字节序交换 (大端 <-> 小端)
    return __byte_perm(x, 0, 0x0123);
}
'''

MCL_CUDA_PRIMITIVES['get_byte'] = '''
__device__ __forceinline__ mcl_u8 mcl_get_byte(mcl_u32 x, int idx) {
    // 获取第 idx 个字节 (0-3)
    return (mcl_u8)((x >> (8 * (3 - idx))) & 0xFF);
}
'''

MCL_CUDA_PRIMITIVES['set_byte'] = '''
__device__ __forceinline__ mcl_u32 mcl_set_byte(mcl_u32 x, mcl_u8 b, int idx) {
    // 设置第 idx 个字节
    mcl_u32 mask = 0xFF << (8 * (3 - idx));
    return (x & ~mask) | ((mcl_u32)b << (8 * (3 - idx)));
}
'''

# ============= 6. SM3 专用函数 =============

MCL_CUDA_PRIMITIVES['sm3_p0'] = '''
__device__ __forceinline__ mcl_u32 mcl_sm3_p0(mcl_u32 x) {
    // SM3 P0 置换函数: P0(X) = X ^ (X <<< 9) ^ (X <<< 17)
    return x ^ mcl_rotl(x, 9) ^ mcl_rotl(x, 17);
}
'''

MCL_CUDA_PRIMITIVES['sm3_p1'] = '''
__device__ __forceinline__ mcl_u32 mcl_sm3_p1(mcl_u32 x) {
    // SM3 P1 置换函数: P1(X) = X ^ (X <<< 15) ^ (X <<< 23)
    return x ^ mcl_rotl(x, 15) ^ mcl_rotl(x, 23);
}
'''

MCL_CUDA_PRIMITIVES['sm3_ff0'] = '''
__device__ __forceinline__ mcl_u32 mcl_sm3_ff0(mcl_u32 x, mcl_u32 y, mcl_u32 z) {
    // SM3 FF0: X ^ Y ^ Z
    return x ^ y ^ z;
}
'''

MCL_CUDA_PRIMITIVES['sm3_ff1'] = '''
__device__ __forceinline__ mcl_u32 mcl_sm3_ff1(mcl_u32 x, mcl_u32 y, mcl_u32 z) {
    // SM3 FF1: (X & Y) | (X & Z) | (Y & Z)
    return (x & y) | (x & z) | (y & z);
}
'''

MCL_CUDA_PRIMITIVES['sm3_gg0'] = '''
__device__ __forceinline__ mcl_u32 mcl_sm3_gg0(mcl_u32 x, mcl_u32 y, mcl_u32 z) {
    // SM3 GG0: X ^ Y ^ Z
    return x ^ y ^ z;
}
'''

MCL_CUDA_PRIMITIVES['sm3_gg1'] = '''
__device__ __forceinline__ mcl_u32 mcl_sm3_gg1(mcl_u32 x, mcl_u32 y, mcl_u32 z) {
    // SM3 GG1: (X & Y) | (~X & Z)
    return (x & y) | ((~x) & z);
}
'''


def get_all_primitives() -> str:
    """获取所有 MCL CUDA 基本操作的代码"""
    code = CUDA_HEADER
    for name, impl in MCL_CUDA_PRIMITIVES.items():
        code += f"// MCL primitive: {name}\n"
        code += impl + "\n"
    return code


def get_primitives_for_ops(ops: set) -> str:
    """根据使用的操作获取所需的基本操作代码"""
    code = CUDA_HEADER
    
    # 依赖关系
    dependencies = {
        'rotl_xor': ['rotl'],
        'rotl_and': ['rotl'],
        'sm3_p0': ['rotl'],
        'sm3_p1': ['rotl'],
    }
    
    # 解析依赖
    all_ops = set(ops)
    for op in ops:
        if op in dependencies:
            all_ops.update(dependencies[op])
    
    # 生成代码
    for name in sorted(all_ops):
        if name in MCL_CUDA_PRIMITIVES:
            code += f"// MCL primitive: {name}\n"
            code += MCL_CUDA_PRIMITIVES[name] + "\n"
    
    return code


# 导出所有基本操作名称
AVAILABLE_OPS = list(MCL_CUDA_PRIMITIVES.keys())
