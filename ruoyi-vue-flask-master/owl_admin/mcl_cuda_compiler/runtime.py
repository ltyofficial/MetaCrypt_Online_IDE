# -*- coding: utf-8 -*-
"""
MCL CUDA 运行时

提供基于 Numba CUDA 的运行时环境。
不包含任何预定义内核，所有内核都从用户代码动态生成。

核心功能:
1. GPU 设备信息查询
2. 内存管理
3. 内核执行协调
"""

import numpy as np
from typing import Optional, Callable
import hashlib
import struct

# 尝试导入 Numba CUDA
try:
    from numba import cuda, uint32, uint8
    CUDA_AVAILABLE = cuda.is_available()
except ImportError:
    CUDA_AVAILABLE = False
    cuda = None
    uint32 = None
    uint8 = None


class MCLCudaRuntime:
    """MCL CUDA 运行时环境"""
    
    def __init__(self, threads_per_block: int = 256):
        """
        初始化运行时
        
        Args:
            threads_per_block: 每个 CUDA 块的线程数
        """
        if not CUDA_AVAILABLE:
            raise RuntimeError("CUDA 不可用，请检查 GPU 驱动和 Numba 安装")
        
        self.threads_per_block = threads_per_block
    
    @staticmethod
    def is_available() -> bool:
        """检查 CUDA 是否可用"""
        return CUDA_AVAILABLE
    
    @staticmethod
    def get_device_info() -> dict:
        """获取 GPU 设备信息"""
        if not CUDA_AVAILABLE:
            return {"available": False}
        
        device = cuda.get_current_device()
        
        # 获取设备名称
        name = device.name
        if isinstance(name, bytes):
            name = name.decode()
        
        # 获取内存信息
        try:
            total_memory = cuda.current_context().get_memory_info()[1]
        except Exception:
            total_memory = 0
        
        return {
            "available": True,
            "name": name,
            "compute_capability": device.compute_capability,
            "total_memory": total_memory,
        }
    
    def generate_with_kernel(self, kernel: Callable, seed: bytes, 
                             n_bytes: int, counter_start: int = 0) -> bytes:
        """
        使用动态生成的内核生成随机字节
        
        Args:
            kernel: 动态编译的 CUDA 内核
            seed: 种子 (32 字节)
            n_bytes: 需要生成的字节数
            counter_start: 起始计数器值
            
        Returns:
            生成的随机字节
        """
        # 每次调用生成 4 字节
        n_blocks = (n_bytes + 3) // 4
        
        # 准备种子数组
        seed_padded = (seed + b'\x00' * 32)[:32]
        seed_array = np.frombuffer(seed_padded, dtype=np.uint32)
        
        # 分配 GPU 内存
        d_seed = cuda.to_device(seed_array)
        d_output = cuda.device_array(n_blocks * 4, dtype=np.uint8)
        
        # 计算网格大小
        blocks_per_grid = (n_blocks + self.threads_per_block - 1) // self.threads_per_block
        
        # 执行内核
        kernel[blocks_per_grid, self.threads_per_block](
            d_seed, counter_start, d_output, n_blocks
        )
        cuda.synchronize()
        
        # 复制回主机
        result = d_output.copy_to_host()
        
        return bytes(result[:n_bytes])
    
    @staticmethod
    def create_kernel_from_code(mcl_code: str, main_func: str = 'generate') -> Callable:
        """
        从用户 MCL 伪代码创建 CUDA 内核
        
        这是动态编译的入口点:
        MCL 伪代码 → MCL AST → Numba CUDA 内核
        
        Args:
            mcl_code: 用户的 MCL 伪代码
            main_func: 主函数名
            
        Returns:
            编译后的 Numba CUDA 内核
        """
        from .dynamic_kernel import generate_kernel_from_code
        return generate_kernel_from_code(mcl_code, main_func)


class MCLCpuFallback:
    """CPU 回退实现（当 GPU 不可用时）"""
    
    @staticmethod
    def generate_random_bytes_cpu(hash_func: Callable[[bytes], bytes],
                                   seed: bytes, n_bytes: int) -> bytes:
        """
        使用 CPU 生成随机字节序列 (CTR 模式)
        
        Args:
            hash_func: 哈希函数
            seed: 种子
            n_bytes: 需要生成的字节数
            
        Returns:
            生成的随机字节
        """
        result = bytearray()
        counter = 0
        
        while len(result) < n_bytes:
            input_data = seed + struct.pack('>Q', counter)
            hash_output = hash_func(input_data).digest()
            result.extend(hash_output)
            counter += 1
        
        return bytes(result[:n_bytes])


def generate_random_sequence(mcl_code: str, seed: bytes, n_bits: int,
                             use_gpu: bool = True) -> bytes:
    """
    高级接口: 使用用户算法生成随机序列
    
    这是推荐的 API，自动处理:
    1. 解析用户代码为 MCL AST
    2. 动态编译为 CUDA 内核
    3. GPU 执行 (或 CPU 回退)
    
    Args:
        mcl_code: 用户的 MCL 伪代码 (来自 Blockly)
        seed: 种子
        n_bits: 需要生成的比特数
        use_gpu: 是否使用 GPU 加速
        
    Returns:
        生成的随机字节序列
    """
    n_bytes = (n_bits + 7) // 8
    
    if use_gpu and CUDA_AVAILABLE:
        runtime = MCLCudaRuntime()
        
        # 动态编译用户 MCL 伪代码为 CUDA 内核
        kernel = runtime.create_kernel_from_code(mcl_code)
        
        return runtime.generate_with_kernel(kernel, seed, n_bytes)
    else:
        # CPU 回退
        import hashlib
        return MCLCpuFallback.generate_random_bytes_cpu(
            hashlib.sha256,
            seed,
            n_bytes
        )
