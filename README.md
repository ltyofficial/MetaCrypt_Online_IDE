# Metacrypto：GPU 线性复杂度 + 随机性检测 + 可视化编排平台

Metacrypto 将三类子工程集中在一个仓库中：

1. **LC-PLT**：基于 CUDA 的线性复杂度快速检测（论文《基于 CUDA 并行的线性复杂度快速检测方法》实现）。
2. **randomness-master**：Go 版 GM/T 0005-2021 随机性测试套件，已内置 LC-PLT GPU 加速路径。
3. **RuoYi-Vue3 + ruoyi-vue-flask**：当前默认前端/后端组合，负责任务编排、管理与随机性检测可视化。
4. **16blockly（可选/保留）**：早期 Blockly 风格前端，保留在仓库中，可按需继续使用。

本 README 旨在帮助你快速理解整体架构、依赖以及本地/生产环境的搭建流程。

---

## 仓库结构

```text
metacrypto/
├── lcplt/                     # CUDA 核心、C API、Go/Python 绑定
├── randomness-master/         # Go 随机性检测库（15 项测试 + rddetector 工具）
├── ruoyi-vue-flask-master/    # Flask (RuoYi 风格) 后端 + 管理端 UI
├── RuoYi-Vue3/                # 现用 Vue3 前端（与后端接口对齐）
├── 16blockly/                 # 早期 Blockly 前端（可选）
├── API.md                     # 后端业务 API 文档（项目管理、随机性任务）
└── README.md                  # 本文件
```

### Docker 一键部署（RuoYi-Vue3 前端 + Flask 后端 + MySQL/Redis）

位于 `docker/` 目录，已封装前后端镜像构建与依赖镜像：

```bash
cd docker
docker compose build
docker compose up -d
```

默认端口：
- MySQL: 3306（root 密码 555666，数据库 metacrypto）
- Redis: 6379
- 后端: 9001（waitress）
- 前端: 8080（nginx，/api 反向代理后端）

注意：首次构建需能拉取 Docker Hub 基础镜像；若网络不佳可配置镜像加速或重试。

整体调用链：

```text
Blockly 前端  ──REST──► Flask 后端 (blockly/randomness 路由)
                                │
                                ├── 使用用户代码生成样本
                                ├── 调用 randomness/tools/rddetector
                                │        └──[13] 线性复杂度 → LC-PLT CUDA
                                └── 解析报告 & 持久化 sys_randomness_task
```

---

## 依赖总览

| 组件 | 版本建议 | 说明 |
| --- | --- | --- |
| CUDA Toolkit | 12.9 (含 NVCC) | 编译 `lcplt`、运行 CUDA DLL |
| Visual Studio 2022 + MSVC | 14.44+ | Windows 平台生成 DLL/PYD |
| Go | 1.20+ | 编译 `randomness-master`、`rddetector`、Go 绑定 |
| Python | 3.9+ | 运行 Flask 后端、pybind11 扩展 |
| Node.js | 18/20 LTS | 前端 `16blockly` 与 `owl-ui` |
| MySQL | 5.7 / 8.x | `ruoyi-vue-flask` 存储项目/任务 |
| Redis (可选) | 5+ | JWT/缓存/任务队列（按需） |

> Windows 开发建议在 PowerShell 中使用 `cmake`、`go`、`python`、`npm`，并确保 MinGW-w64 或 MSVC 编译器已在 PATH 中，便于 cgo 构建。Linux/macOS 请按等效依赖配置。

---

## 构建步骤

### 1. LC-PLT CUDA 库

```powershell
cd lcplt
cmake -S . -B build -G "Visual Studio 17 2022" -A x64 \
      -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release

# 产物
# build/Release/lcplt_cuda.dll (C API)
# build/Release/lcplt_py.*.pyd (Python 扩展，可选)
```

生成后将 `build/Release/lcplt_cuda.dll` 复制到 `randomness-master/gpu/bin/`，并把该目录加入 `PATH`（或 Linux `LD_LIBRARY_PATH`）。

> 需要自定义架构时，可在 `CMakeLists.txt` 中修改 `-gencode` 参数；默认生成 `sm_52` 兼容多数 GPU。

### 2. randomness-master + rddetector

```powershell
cd randomness-master
go env -w CGO_ENABLED=1
set CC=C:\mingw64\bin\gcc.exe          # Windows，如已安装 MSVC/Clang 可改写
go build ./tools/rddetector

# 运行对比脚本（验证 GPU）
set LCPLT_GPU=gpu
set LCPLT_MIN_BITS=0
set Path=%CD%\gpu\bin;%Path%
go run ./tools/run_lcplt_compare.go --file ..\linear_cuda\data\data.pi
```

只要 `LCPLT_GPU` 与动态库设置正确，`rddetector` 第 13 项测试会自动走 LC-PLT；失败时会回退到 CPU 实现并写入日志。

### 3. Flask 后端（ruoyi-vue-flask-master）

```powershell
cd ruoyi-vue-flask-master
python -m venv .venv
. .venv\Scripts\Activate.ps1
pip install -r bin/requirements.txt

# 初始化数据库
mysql -u root -p < sql/ruoyi2owl.sql
mysql -u root -p < sql/sys_user_project.sql

# 配置数据库/Redis（app-local.yml 优先）
python owl_admin/app.py
```

后端默认监听 `http://0.0.0.0:9001`。`sys_randomness_task` 表在首次任务运行时会自动创建。

### 4. 前端（RuoYi-Vue3，当前默认）

```bash
cd RuoYi-Vue3
npm install
echo VITE_APP_BASE_API=/api > .env.development
npm run dev   # 默认 http://localhost:5173
```

Vite 开发代理会把 `/api` 前缀转发到 `http://localhost:9001`（与后端保持一致）。如需构建发布版，使用 `npm run build:prod`，产物位于 `dist/`。

### 4bis. 早期 Blockly 前端（16blockly，可选）

仍可按需启动：

```bash
cd 16blockly
npm install
echo VITE_APP_BASE_API=/api > .env.development
npm run dev   # 默认 http://localhost:3001
```

其接口前缀同样指向后端 `/api`。

---

## 运行随机性检测流程

1. 用户在 Blockly 前端创建/保存项目（代码存入 `sys_user_project`）。
2. 调用 `POST /blockly/randomness/start` 触发测试。后端会：
      - 拉取项目代码并通过适配器（hash/ctr/stream）生成样本。
   - 将生成的 `.bin` 文件写入临时目录。
   - 运行 `tools/rddetector -i <tmpdir> -o report.csv -n <threads>`，LC-PLT 自动由 CUDA 内核计算。
   - 解析 CSV (`_parse_csv_report`)，写回 `sys_randomness_task`。
3. 前端通过 `/blockly/randomness/status/<jobId>` 轮询，完成后用 `/result/<jobId>` 获取最终数据。

### GPU 相关环境变量

| 变量 | 作用 | 建议值 |
| --- | --- | --- |
| `LCPLT_GPU` | 强制选择运行模式 | `gpu`（GPU）、`cpu`、`auto` |
| `LCPLT_MIN_BITS` | 自动模式下的最小比特数 | 1_000_000（默认）；如需全量 GPU，可设为 `0` |
| `LCPLT_SCHEME` | CUDA 内核 Scheme | `auto` / `a` / `b` |
| `RANDOMNESS_MASTER_PATH` | Flask 后端定位 `randomness-master` 的根目录 | 绝对路径 |

---

## 故障排查

| 场景 | 排查思路 |
| --- | --- |
| `rddetector` 报错 `exit status 0xc0000135` | 缺少 `lcplt_cuda.dll` 或 CUDA runtime，确认 `PATH` 包含 `gpu/bin` 与 `CUDA\bin` |
| `cgo: C compiler "gcc" not found` | 在命令行 `where gcc`，必要时安装 MinGW-w64 并设置 `CC` |
| Flask 任务返回 `RDD_NOT_FOUND` | `_ensure_rddetector` 未能编译工具，检查 Go 环境或 `RANDOMNESS_MASTER_PATH` |
| 任务一直 `running` | 查看后台日志，确认 `_JOBS` 状态或数据库 `sys_randomness_task` 是否写入失败 |
| 前端 401/403 | 确认登录状态及接口权限（`HasPerm` 注解） |

---

## 贡献 & License

- `lcplt/`：自研 CUDA 实现，遵循仓库整体许可（补充说明可在该目录 README 中找到）。
- `randomness-master/`：基于 [Trisia/randomness](https://github.com/Trisia/randomness)，沿用其 License。
- `ruoyi-vue-flask-master/` & `16blockly/`：延续原项目协议，详见各自目录 `LICENSE`/`readme.md`。

欢迎提交 Issue/PR：

1. 描述使用场景、硬件环境、复现步骤。
2. 必要时附上 `lcplt`/`rddetector` 编译日志或任务结果 JSON。

> 若你计划在生产环境中部署，请务必根据组织的安全策略审查随机样本存储、GPU 权限、数据库隔离以及日志脱敏策略。

---

## 参考资料

- 《基于 CUDA 并行的线性复杂度快速检测方法》
- GM/T 0005-2021《随机性检测规范》
- GM/T 0062-2018《密码产品随机数检测要求》
- Blockly / Pyodide / Vue / Flask / RuoYi 官方文档
