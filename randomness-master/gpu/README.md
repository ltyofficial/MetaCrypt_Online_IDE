# GPU 线性复杂度加速模块

本模块为 `randomness` 包提供基于 CUDA 的线性复杂度检测 GPU 加速后端。

## 文件说明

### 核心代码

| 文件 | 说明 |
|------|------|
| `types.go` | 数据类型定义：`Scheme`、`Timings`、`Result` 结构体 |
| `lcplt_binding.go` | CGO 绑定，调用 `lcplt_cuda.dll` 中的 `lcplt_run` |
| `lcplt_stub.go` | 非 CGO 构建时的桩实现（返回错误） |
| `pack_fast.go` | **优化版** bit packing：使用 LUT 批量转换，37x 加速 |
| `dll_path_windows.go` | Windows 平台：获取已加载 DLL 路径 |
| `dll_path_other.go` | 非 Windows 平台：桩实现 |

### 测试

| 文件 | 说明 |
|------|------|
| `pack_bench_test.go` | bit packing 基准测试与正确性验证 |

### bin/ 目录（运行时依赖）

| 文件 | 说明 |
|------|------|
| `lcplt_cuda.dll` | CUDA 线性复杂度核心库 |
| `lcplt_cuda.lib` | Windows 静态导入库（CGO 链接用） |
| `cuda*.dll` | CUDA 运行时依赖（cublas, cufft 等） |

---

## 使用方式

### 环境变量

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `LCPLT_GPU` | `auto` | `gpu`=强制 GPU, `cpu`=强制 CPU, `auto`=自动选择 |
| `LCPLT_MIN_BITS` | `1000000` | 自动模式下启用 GPU 的最小比特数 |
| `LCPLT_SCHEME` | `auto` | `a`=Scheme A, `b`=Scheme B, `auto`=自动选择 |

### API

```go
import "github.com/Trisia/randomness/gpu"

// 基于 []bool 输入
result, err := gpu.LinearComplexity(bits, blockLen, gpu.SchemeAuto)

// 基于 []byte 输入（推荐，避免 bool 数组开销）
result, err := gpu.LinearComplexityBytes(data, bitLength, blockLen, gpu.SchemeAuto)

// 检查 GPU 是否可用
if gpu.Supported() {
    // GPU 可用
}
```

### 返回结果

```go
type Result struct {
    BitLength       int
    BlockLength     int
    Scheme          Scheme
    P               float64      // P-value
    Q               float64      // Q-value  
    Histogram       [7]float64   // 分布直方图
    Timings         Timings      // 性能计时
}

type Timings struct {
    TotalMs float64  // 总耗时（含初始化）
    H2D     float64  // Host to Device 传输
    Kernel  float64  // GPU 核函数执行
    D2H     float64  // Device to Host 传输
}
```

---

## 性能数据

### BitPacking 优化效果（2026-01-12）

| 数据规模 | 优化前 | 优化后 | 加速比 |
|----------|--------|--------|--------|
| 1M bits | 5.32ms | 0.14ms | **38x** |
| 10M bits | 59.7ms | 1.35ms | **44x** |
| 100M bits | 546ms | 14.6ms | **37x** |

### GPU vs CPU 加速效果

| 数据规模 | CPU 耗时 | GPU 热启动 | 加速比 |
|----------|----------|------------|--------|
| 1M bits | ~780ms | ~10ms | **78x** |
| 100M bits | ~78s | ~293ms | **266x** |

**注意**：首次调用有 ~100ms CUDA 初始化开销（冷启动），后续调用（热启动）可忽略此开销。

---

## 构建要求

- Go 1.18+ with CGO enabled
- Windows: MinGW-w64 或 MSVC
- CUDA Runtime 12.x（已包含在 `bin/` 目录）

```bash
# 运行测试
go test -v ./gpu

# 运行基准测试
go test -bench=. ./gpu
```

---

## 更新日志

| 日期 | 变更 |
|------|------|
| 2026-01-12 | `pack_fast.go` - BitPacking 优化，37x 加速 |
| 2026-01-12 | 整理目录结构，删除诊断文件 |
