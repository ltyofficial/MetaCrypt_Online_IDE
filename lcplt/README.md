# LC-PLT CUDA 加速库

本目录用于实现论文《基于 CUDA 并行的线性复杂度快速检测方法》中描述的 LC-PLT 算法，
并将其集成到 `randomness-master` 的线性复杂度检测流程。整体目标：

- 复现改进的 Berlekamp-Massey 算法（含 De Bruijn 快速移位）以及双层并行策略。
- 导出通用的 C ABI，以便 Python(pybind11) 与 Go(cgo) 复用。
- 在 `randomness-master` 中替换 `LinearComplexityProto`，默认使用 GPU 加速并在缺失 GPU 时自动回退。

当前仓库仍处于脚手架阶段：

- `CMakeLists.txt` 负责生成核心共享库 (`lcplt_cuda`) 及可选的 Python 扩展。
- `include/lcplt/api.h` 暴露 C 级 API 与基本数据结构。
- `core/` 下放置 CUDA kernel、统计以及宿主侧封装代码。
- `bindings/python`、`bindings/go` 将分别提供 pybind11 与 cgo 绑定。

## GPU/CPU 对比快照

| 数据集 | 有效比特数 | m | 实现 | P/Q 值 | 端到端耗时 |
| --- | --- | --- | --- | --- | --- |
| `linear_cuda/data/data.pi` | 9,325,000 | 500 | GPU (lcplt_py @ CUDA) | 0.091086 / 0.091086 | 1,616.77 ms |
| `linear_cuda/data/data.pi` | 9,325,000 | 500 | CPU (`go run tools/run_linear_complexity.go`) | 0.091086 / 0.091086 | 8,692.76 ms |

说明：

- GPU 路径通过 `bindings/python/examples/run_lcplt.py C:\...\data.pi --block-length 500 --drop-tail` 获取；命令行需将 `build/Release` 加入 `PYTHONPATH` 与 `PATH`。
- CPU 路径运行 `go run ./tools/run_linear_complexity.go -file C:\...\data.pi -block 500`，使用 `github.com/Trisia/randomness` 中现有 `LinearComplexityTestBytes`。
- 二者 P/Q 相同，GPU 版本整体加速约 **5.4x**；后续可在更多数据集和 block 长度下扩充统计。

> TODO：继续完善依赖版本说明、自动化验证脚本以及多数据集基准。
