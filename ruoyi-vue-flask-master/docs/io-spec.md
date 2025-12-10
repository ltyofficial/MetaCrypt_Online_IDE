# 随机性测试工具接口规范与错误码定义

## 接口列表

- `POST /blockly/randomness/run`
  - 入参：`{ project_id: string, sample_bits?: number }`
  - 出参：`{ code: 200, msg: string, data: { jobId: string } }`

- `POST /blockly/randomness/start`
  - 入参：`{ project_id: string, adapter?: string, primitive: string, seed_hex?: string, n_bits?: number, m_seq?: number }`
  - 出参：`{ code: 200, msg: string, data: { jobId: string } }`

- `GET /blockly/randomness/status/{jobId}`
  - 出参：`{ code: 200, msg: string, data: { status: 'running'|'done'|'error' } }`

- `GET /blockly/randomness/result/{jobId}`
  - 出参：
    ```json
    {
      "tests": [ { "name": "...", "p": 0.123, "q": 0.456 } ],
      "summary": {
        "alpha": 0.01,
        "failed": 0,
        "pass": true,
        "totalTests": 27,
        "evaluated": 27,
        "passRate": 1.0,
        "p": { "min": 0.01, "max": 0.80, "mean": 0.34 },
        "q": { "min": 0.01, "max": 0.98, "mean": 0.36 }
      },
      "jobId": "...",
      "projectId": "...",
      "adapter": "hash_drbg|ctr_drbg|stream",
      "primitive": "函数名",
      "seedHex": "十六进制或 null",
      "nBits": 1000000,
      "mSeq": 10,
      "algorithmType": "hash|block|stream|unknown",
      "method": "lcplt-gpu|lcplt-cpu",
      "lcpltTimings": {
        "total_ms": 12.345,
        "h2d_ms": 3.210,
        "kernel_ms": 8.765,
        "d2h_ms": 0.370
      }
    }
    ```

- `DELETE|POST /blockly/randomness/delete/{jobId}`
  - 出参：`{ code: 200, msg: string, data: { deleted: 1 } }`

## 结果入库字段

- 表：`sys_randomness_task`
  - 基础字段：`job_id, user_id, project_id, name, status, started_at, finished_at, sample_bits, adapter, primitive, seed_hex, n_bits, m_seq, result_json, error`
  - 统计字段：`alpha, failed_tests, total_tests, evaluated_tests, pass_rate`
  - 观测性字段（LC-PLT）：`lcplt_total_ms, lcplt_h2d_ms, lcplt_kernel_ms, lcplt_d2h_ms`

## 错误码定义

- `UNKNOWN`：系统异常或未分类错误
- `PARSE_PY_CODE`：项目 Python 代码解析失败
- `PRIMITIVE_NOT_FOUND`：未找到原语函数
- `SEED_PARSE_ERROR`：种子格式不正确（十六进制解析失败）
- `DRBG_GENERATE_ERROR`：样本生成失败（适配器执行异常）
- `RDD_NOT_FOUND`：随机性检测工具缺失（rddetector 不存在/编译失败）
- `RDD_RUN_ERROR`：随机性检测工具运行失败
- `CSV_PARSE_ERROR`：报告解析失败
- `DB_WRITE_ERROR`：结果写库失败

## 观测性与判定

- `method` 字段：线性复杂度（LC-PLT）使用模式，`lcplt-gpu` 或 `lcplt-cpu`
- `lcpltTimings` 字段：LC-PLT GPU 路径阶段耗时（毫秒），由后端解析 rddetector 执行日志写入
- 判定逻辑：综合 `LCPLT_GPU`/`LCPLT_MIN_BITS` 环境变量、`GPU fallback` 日志及 `lcplt_cuda.dll` 存在性

## 输入约定

- 项目代码需提供 `generate_random_bytes(n: int) -> bytes`
- 适配器运行需提供 `primitive` 指向项目中的生成函数；`seed_hex` 为可选固定种子

## 兼容与回退

- 历史任务的 `result_json` 可能缺失 `method`/`lcpltTimings`，后端在结果查询时自动补齐 `method`（基于当前环境与 DLL）

## 变更记录

- 后端：新增 `method` 与 `lcpltTimings` 字段，写库与前端展示
- 后端：`_ensure_task_table` 增加 LC-PLT 观测性字段；允许 `RDD_FORCE_REBUILD=1` 强制重编译 rddetector
- 后端：`_run_rddetector` 返回 `stdout/stderr`；解析 GPU 计时日志
- 前端：`TasksView.vue` 显示“计算方式”和“LC-PLT耗时(ms)”
- 随机性库：`linear_complexity_gpu.go` 打印 LC-PLT 阶段计时日志供后端解析
