# Metacrypto 项目（16blockly + ruoyi-vue-flask）

一个包含可视化编程前端与 Flask 后端的全栈项目，用于在区块化（Blockly）环境中创建、保存、管理并运行脚本/资源。

前端基于 Vue 3 + Vite + Blockly，后端基于 Flask（RuoYi 风格模块化），两者通过代理统一在本地联调：前端 `http://localhost:3001`，后端 `http://localhost:9001`。

> 仓库结构只保留两个子目录：`16blockly/` 与 `ruoyi-vue-flask-master/`。根级 `.gitignore` 已忽略常见构建与依赖产物。

---

## 目录结构

```
.
├── 16blockly/                 # 前端：Vue3 + Vite + Blockly
│   ├── src/                   # 业务代码（资源管理、编辑器入口等）
│   ├── vite.config.js         # Vite 配置（端口、代理）
│   ├── package.json           # 脚本与依赖
│   └── README.md（前端）      # 前端使用说明
└── ruoyi-vue-flask-master/    # 后端：Flask + RuoYi 风格模块
    ├── owl_admin/             # Flask 应用入口与模块
    │   ├── app.py             # 后端启动入口（dev）
    │   └── config/            # 环境配置（app.yml / app-dev.yml / app-local.yml）
    ├── owl_ui/                # 管理端前端（可选运行）
    ├── sql/                   # 数据库初始化脚本
    └── readme.md（后端）      # 后端说明
```

---

## 环境要求

- Node.js ≥ 16，推荐 18/20
- Python ≥ 3.9
- MySQL ≥ 5.7（或 8.x）
- Redis（如需启用缓存/会话）

---

## 快速开始（本地开发）

### 1) 初始化数据库

在 `ruoyi-vue-flask-master/sql/` 中导入以下 SQL（实际以目录现有为准）：

- `ry_20230706.sql`
- `ruoyi2owl.sql`
- `sys_user_project.sql`

导入后，确保 `owl_admin/config/app-dev.yml` 或 `app-local.yml` 的 `SQLALCHEMY_DATABASE_URI` 指向你刚创建的数据库。
数据库名称为 `ruoyi2owl`。

### 2) 启动后端（Flask）

```bash
cd ruoyi-vue-flask-master
python -m venv .venv
. .venv/Scripts/activate  # Windows PowerShell: . .venv\Scripts\Activate.ps1
pip install -r bin/requirements.txt

# 可在 owl_admin/config/app.yml 中确认端口（默认 9001）与环境（默认 dev）
# 如需本机配置，优先在 app-local.yml 中覆写

python owl_admin/app.py
# 看到日志后端监听 0.0.0.0:9001 即成功
```

后端常用配置文件：

- `owl_admin/config/app.yml`：默认端口 `9001`、环境 `dev`、CORS、JWT 等通用配置
- `owl_admin/config/app-dev.yml`：开发环境数据库与 Redis 示例配置
- `owl_admin/config/app-local.yml`：本机私有配置（优先级最高，建议在此填你本机数据库/Redis 连接）

### 3) 启动前端（16blockly）

```bash
cd 16blockly
npm install

# 建议创建 .env.development（或 .env.local）
# 指定前端请求的基础路径，走 Vite 代理到后端
echo VITE_APP_BASE_API=/api > .env.development

npm run dev
# 前端默认在 http://localhost:3001，且将 /api 代理到 http://localhost:9001
```

如果你需要运行管理端前端（可选，用于综合管理/演示）：

```bash
cd ruoyi-vue-flask-master/owl-ui
npm install
npm run dev
# 一般默认在 8080（控制台会显示实际端口）
```

---

## 前后端联调说明

- 前端 `vite.config.js` 代理：
  - `server.port = 3001`
  - `server.proxy['/api'] -> http://localhost:9001`
- 前端请求基地址：
  - 在 `16blockly/src/utils/request.js` 中读取 `import.meta.env.VITE_APP_BASE_API`
  - 推荐设置为 `/api`（开发环境）
- 认证与权限：
  - 后端启用了 JWT 与权限校验，部分接口需登录及特定权限
  - 管理端（owl-ui）提供用户与权限界面，开发期可使用管理员账号登录

---

## 功能一览（核心）

- 项目资源管理（列表、打开、重命名、删除）
- Blockly 编辑器集成（`index.html` 引入 Pyodide 与 `src/main.js` 入口）
- 前端通过 REST API 与后端交互，保存/读取项目信息

示例页面：

- `16blockly/src/components/pages/ResourcesView.vue`
  - 展示项目列表、支持删除与重命名
  - 删除后会清空本地编辑器状态并刷新列表

---

## 后端 API（示例）

以下为常用的项目相关接口（实际以后端代码为准）：

- `POST /blockly/project/save`：保存项目信息（需登录与相应权限）
- `GET /blockly/project/get/<projectId>`：按项目 ID 获取详情
- `GET /blockly/project/list`：获取项目列表
- `PUT /blockly/project/rename`：重命名项目
- `DELETE /blockly/project/delete/<projectId>`：删除项目

说明：
- 开发环境下，前端对上述路径会以 `/api` 前缀发起请求，由 Vite 代理到后端（例如：`/api/blockly/project/list` → `http://localhost:9001/blockly/project/list`）。
- 涉及认证的接口需在请求头携带有效的 `Authorization: Bearer <token>`。

---

## 部署建议（生产）

- 前端：
  - 构建：`npm run build`
  - 产物位于 `16blockly/dist/`，建议由 Nginx/Apache 提供静态服务
- 后端：
  - 使用 WSGI（如 Gunicorn + Nginx）或容器化部署
  - 在 `app.yml`/`app-prod.yml`（如有）中配置生产环境参数与数据库/Redis
- 统一域名与路径：
  - 将前端请求的 `VITE_APP_BASE_API` 设置为反向代理路径（例如 `/api`），由网关/Nginx 代理到后端服务

---

## 常见问题（FAQ）

- 端口占用：
  - 前端默认 `3001`，后端默认 `9001`；如占用，请在 `vite.config.js` 或 `app.yml` 中修改
- 401/403：
  - 多为未登录或权限不足；检查 `Authorization` 头或使用管理员账号登录管理端
- 接口参数错误（例如 `projectId` 缺失）：
  - `GET /blockly/project/get/<projectId>` 需在路径中提供 `projectId`，不是查询字符串参数
- 跨域问题：
  - 开发环境通过 Vite 代理规避；生产请在网关层统一域名或配置后端 CORS

---

## 许可证与致谢

- 后端目录 `ruoyi-vue-flask-master/` 下包含其原始 `LICENSE` 与说明，请遵循相关开源协议
- 前端使用了 [Blockly](https://developers.google.com/blockly) 与 [Pyodide](https://pyodide.org/) 等优秀开源项目，致谢相关社区

---

## 提交与贡献

- 根级 `.gitignore` 仅跟踪 `16blockly/` 与 `ruoyi-vue-flask-master/` 两个子目录及本 `README.md`
- 欢迎在分支上提交 PR，或先在 Issue 中讨论需求/问题

---

## 联系方式

- 如需进一步协助（环境搭建、集成部署、接口扩展），请在 Gitee Issue 留言或联系维护者