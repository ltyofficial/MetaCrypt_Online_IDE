# LC-PLT Python 扩展示例

本目录用于存放 pybind11 模块 `lcplt_py` 的使用说明与示例脚本。

## 构建步骤

1. 准备 Python 虚拟环境（示例使用 Windows PowerShell）：

   ```powershell
   cd C:\Users\FFH\Desktop\metacrypto
   py -3.13 -m venv .venv
   .\.venv\Scripts\pip install --upgrade pip pybind11
   ```

2. 在 `lcplt/` 下运行 CMake，显式告知 pybind11 使用虚拟环境内的解释器：

   ```powershell
   cmake -S . -B build -DLCPLT_BUILD_PYTHON=ON -DPYBIND11_FINDPYTHON=ON `
       -DPython3_EXECUTABLE=C:\Users\FFH\Desktop\metacrypto\.venv\Scripts\python.exe `
       -Dpybind11_DIR=C:\Users\FFH\Desktop\metacrypto\.venv\Lib\site-packages\pybind11\share\cmake\pybind11
   cmake --build build --config Release
   ```

   上述命令会在 `build/Release/` 生成 `lcplt_py.cp3xx-win_amd64.pyd` 与 `lcplt_cuda.dll`。

3. 运行示例前，需让 Python 找到模块与 DLL：

   ```powershell
   $env:PYTHONPATH = "C:\Users\FFH\Desktop\metacrypto\metacrypt_server\lcplt\build\Release"
   $env:PATH = "C:\Users\FFH\Desktop\metacrypto\metacrypt_server\lcplt\build\Release;" + $env:PATH
   ```

## 示例脚本

`examples/run_lcplt.py` 提供一个最小可运行示例：

```powershell
$env:PYTHONPATH='C:\Users\FFH\Desktop\metacrypto\metacrypt_server\lcplt\build\Release'
C:\Users\FFH\Desktop\metacrypto\.venv\Scripts\python.exe `
    bindings/python/examples/run_lcplt.py `
    C:\Users\FFH\Desktop\metacrypto\linear_cuda\data\data.pi `
    --block-length 500 --drop-tail
```

脚本功能：

- 读取任意二进制文件作为比特序列，必要时丢弃尾部不足 `m` 的比特。
- 调用 `lcplt_py.run_bytes` 并输出 P/Q 值、直方图与计时信息。
- 可选 `--json` 输出结构化结果，便于自动化基准。
- `--bit-length` 可手动指定有效比特数，`--repeat` 进行简单基准。
