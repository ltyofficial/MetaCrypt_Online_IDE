# GPU 线性复杂度集成规划

目标：将 `lcplt_cuda` 作为 `randomness-master` 的可选加速后端，并在缺少 GPU 或 DLL 时自动回退到现有 CPU 实现。

## 组件拆分

1. **共享库 (C ABI)**
   - 文件：`lcplt/include/lcplt/api.h`
   - 导出：`lcplt_run`、`lcplt_get_last_error`
   - 产物：`lcplt_cuda.dll`/`so` (由 CMake 生成)

2. **Go cgo 绑定**
   - 新增 `gpu/lcplt_binding.go`
   - 提供：

     ```go
     func LinearComplexityGPU(bits []bool, m int) (float64, float64, error)
     ```

   - 负责：
     - 将 `[]bool` 打包为 64-bit 小端并对齐 `n = N*m`
     - 调用 `lcplt_run`
     - 将 `lcplt_stats` 转为 Go 结构

3. **Facade**
   - 文件：`linear_complexity_gpu.go`
   - 函数：`linearComplexityDispatch(bits []bool, m int) (float64, float64)`
   - 策略：
       1. `LCPLT_GPU=1` 强制启用 GPU
       2. `LCPLT_GPU=0` 强制禁用
       3. 默认 AUTO：当成功加载 `lcplt_cuda` 且数据量 ≥ `LCPLT_MIN_BITS`(默认 1e6) 时启用
   - 失败处理：记录 `log.Printf` 并自动回退到 CPU `linearComplexity`

4. **配置**
   - 新增 `.env` 或 README 说明：
     - Windows 下将 `lcplt_cuda.dll` 放在 `randomness-master/gpu/bin/`，并设定 `PATH`
     - Linux 下导出 `LD_LIBRARY_PATH`
   - `rddetector` 增加命令行参数 `--lcplt {auto|cpu|gpu}` 与环境变量对齐

## 调整点

- `structs.TestMethodArr` 无需改动，`LinearComplexity` 内部调用改为：

  ```go
  func LinearComplexityProto(bits []bool, m int) (float64, float64) {
     if gpuEnabled() {
        if p, q, err := LinearComplexityGPU(bits, m); err == nil {
           return p, q
        }
        log.Printf("[LC-PLT] GPU fallback: %v", err)
     }
     return linearComplexity(bits, m)
  }
  ```
- `linear_complexity.go` 中现有的 `linearComplexity` 算法保留，重命名为 `linearComplexityCPU` 以避免混淆。
- `go.mod` 中增加 `#cgo LDFLAGS: -L${SRCDIR}/../lcplt/bin -llcplt_cuda` 或使用环境变量传入路径。

## 后续步骤

1. 生成 `lcplt_cuda` Release 版本，拷贝到 `randomness-master/gpu/bin/`。
2. 完成 cgo 代码：
   - `gpu/lcplt_binding.go` (含 `// #cgo`、`C.LCPLT_SCHEME_AUTO` 等)
   - `gpu/bits_pack.go` (提供 `packBits64` 与 `truncateBits`)
3. 运行 `tools/run_lcplt_compare.go`，一次性触发 CPU/GPU 两条路径并对比 P/Q 及耗时：

   ```powershell
   go run ./tools/run_lcplt_compare.go -file C:\path\to\data.pi -block 500
   ```

   该脚本内部会调用 `go run ./tools/run_linear_complexity.go`，分别在 `LCPLT_GPU=cpu` 与 `LCPLT_GPU=gpu` 环境下执行，并输出加速比。

4. 更新 `README.md` 和 `tools/rddetector/README`，说明如何启用 GPU。
