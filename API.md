# Metacrypto 后端 API 文档

该文档聚焦于本项目在 `ruoyi-vue-flask-master/owl_admin` 中新增/自定义的接口，尤其是 **Blockly 项目管理** 与 **随机性检测任务**。所有接口默认通过 Vite 代理挂载在 `/api` 前缀下。

---

## 统一约定

| 项 | 说明 |
| --- | --- |
| 认证 | 登录后将 `Authorization: Bearer <token>` 置于请求头，多数接口受 `HasPerm` 管控 |
| 响应格式 | `{ code: number, msg: string, data?: any }`；`code=200` 表示成功 |
| 分页对象 | `{ rows: [...], total: number }`，附带 `pageNum/pageSize` |
| 错误码 | 401（未登录/过期）、403（权限不足）、500（服务器异常）等 |
| 开发入口 | 前端设置 `VITE_APP_BASE_API=/api`，由 Vite 代理到 `http://localhost:9001` |

---

## 1. 认证相关

| 方法 | 路径 | 描述 |
| --- | --- | --- |
| `POST` | `/login` | 登录获取 JWT，参数：`username`、`password`、`code?`、`uuid?` |
| `GET` | `/getInfo` | 返回当前用户信息、角色、权限数组 |
| `GET` | `/getRouters` | 返回前端路由树（菜单） |
| `POST` | `/logout` | 注销当前 token |
| `GET` | `/captchaImage` | 获取验证码（Base64 图 + uuid） |

> 若项目关闭注册流程，可忽略 `/register`。验证码仅在登录界面开启后才必填。

---

## 2. Blockly 项目接口

| 方法 | 路径 | 权限 | 说明 |
| --- | --- | --- | --- |
| `POST` | `/blockly/project/save` | `blockly:project:save` | 创建或覆盖项目；`project_id` 为前端生成的 UUID |
| `GET` | `/blockly/project/get/<projectId>` | `blockly:project:query` | 获取项目详情，含 Python/JS/MCL 源码与 `metadata` |
| `GET` | `/blockly/project/list` | `blockly:project:query` | 返回当前用户的所有项目（分页） |
| `PUT` | `/blockly/project/rename` | `blockly:project:save` | 重命名项目 `metadata.name` |
| `DELETE` | `/blockly/project/delete/<projectId>` | `blockly:project:save` | 删除当前用户的项目 |

### 数据结构示例

```json
{
  "project_id": "c7f6e9c4-4134-4d07-8f7b-53dbacd5e645",
  "python_code": "from secrets import token_bytes\n...",
  "metadata": {
    "name": "SM3 测试向量",
    "language": "python",
    "tags": ["hash", "sm3"],
    "description": "根据样例生成随机样本"
  }
}
```

所有代码字段均可为空；当语言为 MCL 时前端会写入 `mcl_code` 并保持其他字段为空。

---

## 3. 随机性检测任务 API

这些接口与 `randomness-master/tools/rddetector` 交互，用于生成样本、运行 15 项 GM/T 检测，并存储在 `sys_randomness_task` 表中。

| 方法 | 路径 | 权限 | 描述 |
| --- | --- | --- | --- |
| `POST` | `/blockly/randomness/run` | `blockly:randomness:run` | 同步执行：任务完成后直接返回结果，适合小样本 |
| `POST` | `/blockly/randomness/start` | `blockly:randomness:run` | 异步执行：返回 `job_id`，需配合 `status`/`result` 查询 |
| `GET` | `/blockly/randomness/status/<jobId>` | `blockly:randomness:run` | 查询作业状态 |
| `GET` | `/blockly/randomness/result/<jobId>` | `blockly:randomness:run` | 获取作业最终结果（含 15 项测试） |
| `GET` | `/blockly/randomness/tasks` | `blockly:randomness:run` | 获取当前用户最近任务（分页） |
| `GET` | `/blockly/randomness/suggest/<projectId>` | `blockly:randomness:run` | 根据项目类型给出样本大小/测试建议 |

### 3.1 新建任务（同步）

```http
POST /api/blockly/randomness/run
Content-Type: application/json
Authorization: Bearer <token>

{
  "project_id": "c7f6e9c4-4134-4d07-8f7b-53dbacd5e645",
  "sample_bytes": 1000000,
  "generator": {
    "language": "python",
    "entry": "generate_random_bytes",
    "arguments": {"seed": 123}
  },
  "tests": ["monobit", "block_frequency", "linear_complexity"],
  "notes": "GPU 路径"
}
```

字段说明：

- `sample_bytes`：生成的样本长度（字节）。默认 1_000_000。
- `generator.entry`：项目代码中用于生成随机字节的函数名，后端使用 Pyodide/Python 执行。
- `tests`：可选。缺省则运行标准 15 项；支持的标识与 `randomness-master/structs.go` 中枚举一致。
- `notes`：用户自定义备注，将写入 `sys_randomness_task.notes`。

同步接口的 `data` 字段直接返回 `RandomnessReport`，结构如下：

```json
{
  "job_id": "a3e90812-bbbd-4d8f-b161-8eb4f6fb594c",
  "status": "finished",
  "total_tests": 15,
  "failed": 1,
  "tests": [
    {
      "name": "linear_complexity",
      "p_value": 0.7345,
      "passed": true,
      "details": {
        "method": "lcplt-gpu",
        "bits": 1048576,
        "duration_ms": 82
      }
    }
  ]
}
```

### 3.2 异步任务 + 轮询

```http
POST /api/blockly/randomness/start
{ ...与 run 相同的 body... }
```

响应：`{ code: 200, data: { job_id, status } }`

轮询：

- `GET /blockly/randomness/status/<jobId>`

  ```json
  {
    "code": 200,
    "data": {
      "job_id": "a3e9...",
      "status": "running",
      "progress": 0.46,
      "updated_at": "2024-07-15T12:01:22Z"
    }
  }
  ```

- `GET /blockly/randomness/result/<jobId>`：成功后返回与同步接口相同的报告；若尚未完成返回 409。

### 3.3 建议接口

`GET /blockly/randomness/suggest/<projectId>` 根据项目 `metadata.language` 与历史任务，为用户推算：

```json
{
  "recommended_bytes": 2000000,
  "estimated_duration_sec": 95,
  "gpu_required": true,
  "test_set": ["monobit", "block_frequency", "linear_complexity"],
  "reason": "语言:python, 目标:SM3, 近三次测试全部通过"
}
```

### 3.4 任务列表

```http
GET /api/blockly/randomness/tasks?pageNum=1&pageSize=10
```

返回分页对象，`rows` 中包含：`job_id`、`project_id`、`status`、`total_tests`、`failed`、`duration_ms`、`created_at`、`updated_at`、`notes`。

---

## 4. 任务状态机

| 状态 | 说明 | 触发条件 |
| --- | --- | --- |
| `pending` | 已入队，等待调度 | `start` 接口入库后 |
| `running` | rddetector 正在分析 | 子进程启动成功 |
| `finished` | 全部测试成功/完成 | 正常结束，`failed` 字段指出失败数量 |
| `failed` | rddetector 或样本生成失败 | 捕获异常并写入 `error` 字段 |
| `canceled` | 用户/系统终止 | 预留接口（未对外暴露） |

持久化字段：

```text
sys_randomness_task
├─ job_id (UUID)
├─ user_id
├─ project_id
├─ sample_bytes
├─ tests (JSON 数组)
├─ status / failed / total_tests
├─ result (JSON) / error (TEXT)
├─ duration_ms / gpu (bool)
└─ created_time / updated_time
```

---

## 5. 监控与系统接口（概览）

核心仍沿用 RuoYi 权限体系：

- 监控：`/monitor/server`、`/monitor/logininfor/*`、`/monitor/operlog/*`
- 用户/角色/菜单/部门：`/system/user/*`、`/system/role/*`、`/system/menu/*` 等。

这些接口保持原版语义，详细字段可参考 `owl_admin/controller/system` 目录或 RuoYi 官方文档。

---

## 6. 调试建议

- 需要 GPU 结果时，启动后端前设置 `LCPLT_GPU=gpu`、`Path=<randomness-master>/gpu/bin;%Path%`。
- 若 `run` 返回 `RDD_NOT_FOUND`，查看后端日志确认 `tools/rddetector` 是否成功编译。
- 避免在同一项目中并发触发多个 `start`，否则样本目录会被竞争，建议序列化或在请求体中提供 `job_alias` 做幂等控制。
- 建议在 Postman 中保存一套 `project_id` + `generator.entry` 的请求模板，减少调试时间。

---

## 7. 版本兼容

| 版本 | 说明 |
| --- | --- |
| `>= 0.6` | `randomness/run` 默认开启 GPU 路径，当 `sample_bytes` < `LCPLT_MIN_BITS` 时自动回落 |
| `>= 0.5` | `suggest` 接口可根据历史任务返回推荐配置 |
| `>= 0.4` | `tasks` 接口改为分页，兼容旧字段 |

> 对旧版本前端的兼容：若缺少 `generator` 字段，后端会默认调用 `generate_random_bytes(n)`，但建议前端显式传递以避免歧义。
