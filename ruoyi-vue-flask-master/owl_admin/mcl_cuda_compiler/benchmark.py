# -*- coding: utf-8 -*-
"""
MCL CUDA 性能基准测试

测量 CPU/GPU 的密码算法比特流生成性能，用于论文实验章节。

指标:
    - 编译耗时 (MCL → CUDA kernel)
    - 吞吐量 (MB/s)
    - 内存传输开销
    - CPU vs GPU 加速比

典型用法:
    python -m owl_admin.mcl_cuda_compiler.benchmark
"""

import time
import struct
import hashlib
import numpy as np
from typing import List, Dict, Optional, Callable

# SM4 标准 MCL 代码
SM4_MCL_CODE = """
OUTPUT_WORDS 4
PARAM_ARRAY rk SIZE 32 TYPE uint32

DEFINE FUNCTION sm4_tau(a):
  SM4_SBOX_SUBSTITUTE a -> b
  RETURN b
END FUNCTION

DEFINE FUNCTION sm4_L(b):
  ROTATE_LEFT b BY 2 BITS -> r2
  ROTATE_LEFT b BY 10 BITS -> r10
  ROTATE_LEFT b BY 18 BITS -> r18
  ROTATE_LEFT b BY 24 BITS -> r24
  XOR b WITH r2 -> t1
  XOR t1 WITH r10 -> t2
  XOR t2 WITH r18 -> t3
  XOR t3 WITH r24 -> result
  RETURN result
END FUNCTION

DEFINE FUNCTION sm4_T(x):
  s = sm4_tau(x)
  result = sm4_L(s)
  RETURN result
END FUNCTION

DEFINE FUNCTION sm4_encrypt(x0, x1, x2, x3):
  FOR i FROM 0 TO 32 BY 1:
    XOR x1 WITH x2 -> t1
    XOR t1 WITH x3 -> t2
    t3 = rk[i]
    XOR t2 WITH t3 -> t4
    t5 = sm4_T(t4)
    XOR x0 WITH t5 -> new_x
    x0 = x1
    x1 = x2
    x2 = x3
    x3 = new_x
  END FOR
  RETURN x3, x2, x1, x0
END FUNCTION
"""

# 简单哈希 MCL 代码 (单字输出)
SIMPLE_HASH_MCL_CODE = """
DEFINE FUNCTION generate(x):
  ASSIGN t = EXPR_XOR(x, 0x9E3779B9)
  ROTATE_LEFT t BY 7 BITS -> r1
  XOR t WITH r1 -> t2
  ROTATE_LEFT t2 BY 13 BITS -> r2
  XOR t2 WITH r2 -> result
  RETURN result
END FUNCTION
"""


def _sm4_cpu_reference(seed: bytes, n_bytes: int) -> bytes:
    """SM4-CTR CPU 参考实现 (纯 Python)"""
    from .sm4_utils import sm4_key_schedule, sm4_encrypt_block, SM4_SBOX
    key = (seed + b'\x00' * 16)[:16]
    rk = sm4_key_schedule(key, SM4_SBOX)

    result = bytearray()
    counter = 0
    while len(result) < n_bytes:
        # 构造 16 字节输入: seed_prefix(12) + counter(4)
        plaintext = seed[:12] + struct.pack('>I', counter)
        ciphertext = sm4_encrypt_block(plaintext, rk, SM4_SBOX)
        result.extend(ciphertext)
        counter += 1

    return bytes(result[:n_bytes])


def _sha256_cpu(seed: bytes, n_bytes: int) -> bytes:
    """SHA-256 CTR 模式 CPU 生成"""
    result = bytearray()
    counter = 0
    while len(result) < n_bytes:
        data = seed + struct.pack('>Q', counter)
        result.extend(hashlib.sha256(data).digest())
        counter += 1
    return bytes(result[:n_bytes])


class BenchmarkResult:
    """单次基准测试结果"""

    def __init__(self, name: str, mode: str, data_size: int,
                 elapsed_sec: float, compile_sec: float = 0.0):
        self.name = name
        self.mode = mode  # "CPU" or "GPU"
        self.data_size = data_size
        self.elapsed_sec = elapsed_sec
        self.compile_sec = compile_sec

    @property
    def throughput_mbps(self) -> float:
        if self.elapsed_sec <= 0:
            return 0.0
        return (self.data_size / 1024 / 1024) / self.elapsed_sec

    def __repr__(self) -> str:
        return (f"BenchmarkResult({self.name}, {self.mode}, "
                f"{self.data_size}B, {self.elapsed_sec:.4f}s, "
                f"{self.throughput_mbps:.2f} MB/s)")


def benchmark_compilation(mcl_code: str = SM4_MCL_CODE,
                          main_func: str = 'sm4_encrypt',
                          warmup: int = 1,
                          repeat: int = 3) -> Dict[str, float]:
    """测量 MCL → CUDA 编译耗时"""
    from .dynamic_kernel import DynamicKernelGenerator

    # 清除缓存以获得真实编译时间
    DynamicKernelGenerator._kernel_cache.clear()

    times = []
    for i in range(warmup + repeat):
        DynamicKernelGenerator._kernel_cache.clear()
        t0 = time.perf_counter()
        DynamicKernelGenerator.generate_kernel(mcl_code, main_func)
        t1 = time.perf_counter()
        if i >= warmup:
            times.append(t1 - t0)

    return {
        'min_sec': min(times),
        'max_sec': max(times),
        'avg_sec': sum(times) / len(times),
    }


def benchmark_gpu(mcl_code: str, main_func: str,
                  seed: bytes, n_bytes: int,
                  extra_params: Optional[Dict[str, np.ndarray]] = None,
                  warmup: int = 2,
                  repeat: int = 5) -> BenchmarkResult:
    """测量 GPU 生成吞吐量"""
    from .runtime import MCLCudaRuntime, CUDA_AVAILABLE
    if not CUDA_AVAILABLE:
        raise RuntimeError("CUDA 不可用")

    runtime = MCLCudaRuntime()

    # 编译（只计一次）
    t_compile_start = time.perf_counter()
    kernel = runtime.create_kernel_from_code(mcl_code, main_func)
    t_compile_end = time.perf_counter()
    compile_sec = t_compile_end - t_compile_start

    # 预热
    for _ in range(warmup):
        runtime.generate_with_kernel(kernel, seed, n_bytes,
                                     extra_params=extra_params)

    # 正式测量
    times = []
    for _ in range(repeat):
        t0 = time.perf_counter()
        runtime.generate_with_kernel(kernel, seed, n_bytes,
                                     extra_params=extra_params)
        t1 = time.perf_counter()
        times.append(t1 - t0)

    avg_time = sum(times) / len(times)
    return BenchmarkResult(
        name=main_func,
        mode="GPU",
        data_size=n_bytes,
        elapsed_sec=avg_time,
        compile_sec=compile_sec,
    )


def benchmark_cpu(func: Callable[[bytes, int], bytes],
                  name: str,
                  seed: bytes, n_bytes: int,
                  repeat: int = 3) -> BenchmarkResult:
    """测量 CPU 生成吞吐量"""
    times = []
    for _ in range(repeat):
        t0 = time.perf_counter()
        func(seed, n_bytes)
        t1 = time.perf_counter()
        times.append(t1 - t0)

    avg_time = sum(times) / len(times)
    return BenchmarkResult(
        name=name, mode="CPU",
        data_size=n_bytes, elapsed_sec=avg_time,
    )


def run_full_benchmark(data_sizes: Optional[List[int]] = None,
                       seed: Optional[bytes] = None) -> List[BenchmarkResult]:
    """运行完整的 CPU vs GPU 基准测试

    Args:
        data_sizes: 测试的数据规模列表 (字节)
        seed: 随机种子

    Returns:
        基准测试结果列表
    """
    if data_sizes is None:
        data_sizes = [
            1024,           # 1 KB
            100 * 1024,     # 100 KB
            1024 * 1024,    # 1 MB
            10 * 1024 * 1024,  # 10 MB
        ]

    if seed is None:
        seed = b'\x01\x23\x45\x67\x89\xab\xcd\xef' * 4  # 32 bytes

    results: List[BenchmarkResult] = []
    from .sm4_utils import sm4_key_schedule, SM4_SBOX

    key = (seed + b'\x00' * 16)[:16]
    rk = sm4_key_schedule(key, SM4_SBOX)
    extra_params = {'rk': rk}

    # 编译耗时
    print("=" * 60)
    print("MCL CUDA Benchmark")
    print("=" * 60)

    try:
        compile_stats = benchmark_compilation(SM4_MCL_CODE, 'sm4_encrypt')
        print(f"\nSM4 编译耗时: {compile_stats['avg_sec']:.4f}s "
              f"(min={compile_stats['min_sec']:.4f}s, "
              f"max={compile_stats['max_sec']:.4f}s)")
    except Exception as e:
        print(f"\n编译基准跳过: {e}")

    print(f"\n{'Data Size':>12s} | {'CPU SM4 (MB/s)':>15s} | "
          f"{'GPU SM4 (MB/s)':>15s} | {'Speedup':>8s}")
    print("-" * 60)

    for size in data_sizes:
        size_label = _format_size(size)

        # CPU: SM4-CTR
        try:
            cpu_result = benchmark_cpu(
                _sm4_cpu_reference, "SM4-CTR-CPU",
                seed, size, repeat=1 if size > 1024 * 1024 else 3,
            )
            results.append(cpu_result)
            cpu_mbps = f"{cpu_result.throughput_mbps:.2f}"
        except Exception as e:
            cpu_mbps = f"ERR"
            cpu_result = None

        # GPU: SM4-CTR
        try:
            gpu_result = benchmark_gpu(
                SM4_MCL_CODE, 'sm4_encrypt',
                seed, size,
                extra_params=extra_params,
                warmup=2, repeat=3 if size > 1024 * 1024 else 5,
            )
            results.append(gpu_result)
            gpu_mbps = f"{gpu_result.throughput_mbps:.2f}"
        except Exception as e:
            gpu_mbps = f"ERR"
            gpu_result = None

        # 加速比
        if cpu_result and gpu_result and cpu_result.elapsed_sec > 0:
            speedup = cpu_result.elapsed_sec / gpu_result.elapsed_sec
            speedup_str = f"{speedup:.1f}x"
        else:
            speedup_str = "N/A"

        print(f"{size_label:>12s} | {cpu_mbps:>15s} | "
              f"{gpu_mbps:>15s} | {speedup_str:>8s}")

    print()
    return results


def _format_size(n: int) -> str:
    if n >= 1024 * 1024:
        return f"{n / 1024 / 1024:.0f} MB"
    elif n >= 1024:
        return f"{n / 1024:.0f} KB"
    return f"{n} B"


def generate_latex_table(results: List[BenchmarkResult]) -> str:
    """生成 LaTeX 表格代码，用于论文"""
    lines = [
        r"\begin{table}[htbp]",
        r"\centering",
        r"\caption{SM4-CTR 随机序列生成性能对比}",
        r"\label{tab:gpu-benchmark}",
        r"\begin{tabular}{rrrrr}",
        r"\toprule",
        r"数据规模 & CPU 耗时 (s) & GPU 耗时 (s) & GPU 吞吐量 (MB/s) & 加速比 \\",
        r"\midrule",
    ]

    # 按数据大小分组
    by_size: Dict[int, Dict[str, BenchmarkResult]] = {}
    for r in results:
        if r.data_size not in by_size:
            by_size[r.data_size] = {}
        by_size[r.data_size][r.mode] = r

    for size in sorted(by_size.keys()):
        group = by_size[size]
        cpu_r = group.get("CPU")
        gpu_r = group.get("GPU")

        size_str = _format_size(size)
        cpu_time = f"{cpu_r.elapsed_sec:.4f}" if cpu_r else "--"
        gpu_time = f"{gpu_r.elapsed_sec:.4f}" if gpu_r else "--"
        gpu_tp = f"{gpu_r.throughput_mbps:.2f}" if gpu_r else "--"

        if cpu_r and gpu_r and gpu_r.elapsed_sec > 0:
            speedup = f"{cpu_r.elapsed_sec / gpu_r.elapsed_sec:.1f}$\\times$"
        else:
            speedup = "--"

        lines.append(
            f"  {size_str} & {cpu_time} & {gpu_time} & {gpu_tp} & {speedup} \\\\"
        )

    lines.extend([
        r"\bottomrule",
        r"\end{tabular}",
        r"\end{table}",
    ])
    return "\n".join(lines)


if __name__ == '__main__':
    results = run_full_benchmark()
    print("\n=== LaTeX Table ===\n")
    print(generate_latex_table(results))
