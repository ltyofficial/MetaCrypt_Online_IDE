# Metacrypto 后端 API 文档

本文档为独立的后端接口说明，基于 `ruoyi-vue-flask-master/owl_admin` 的路由实现。

开发联调约定：前端以 `VITE_APP_BASE_API=/api` 通过 Vite 代理到后端，所以下述路径在开发环境实际以 `/api/...` 发起请求（例如 `/api/login`）。

---

## 认证与用户

- `POST /login`
  - 描述：登录，返回令牌
  - 请求体：
    - `username`（string）
    - `password`（string，明文，后端加密校验）
    - `code`（string，可选，验证码）
    - `uuid`（string，可选，与验证码配套的 uuid）
  - 响应：`{ token: string, code?: number, msg?: string }`

- `GET /getInfo`
  - 描述：获取当前登录用户信息、角色、权限
  - 认证：需要携带 `Authorization: Bearer <token>`
  - 响应：`{ user: SysUser, roles: string[], permissions: string[] }`

- `GET /getRouters`
  - 描述：获取当前登录用户可见的路由菜单树
  - 认证：需要 `token`
  - 响应：菜单树列表

- `POST /logout`
  - 描述：登出当前登录用户
  - 认证：需要 `token`

- `POST /register`
  - 描述：注册账号（需系统开启允许注册）
  - 请求体：同 `LoginBody`
  - 响应：操作结果

- `GET /captchaImage`
  - 描述：生成验证码图片（Base64）
  - 响应：`{ uuid: string, img: string }`

---

## 通用上传下载（Common）

- `GET /common/download?file_name=...&delete=false`
  - 描述：下载已上传文件，`delete=true` 下载后删除
  - 响应：文件流（附件下载）或错误

- `POST /common/upload`
  - 描述：上传单个文件（表单字段名不限）
  - 请求：`multipart/form-data`
  - 响应：`{ url, file_name, new_file_name, original_filename }`

- `POST /common/uploads`
  - 描述：上传多个文件
  - 请求：`multipart/form-data`
  - 响应：`{ urls, file_names, new_file_names, original_filenames }`

- `GET /common/download/resource?resource=...`
  - 描述：根据资源路径下载（与系统配置的资源前缀配合）
  - 响应：文件流或错误

---

## Blockly 项目（Project）

- `POST /blockly/project/save`
  - 权限：`blockly:project:save`，需登录
  - 请求体：
    - `project_id`（string，UUID）
    - `python_code`（string，可选）
    - `js_code`（string，可选）
    - `mcl_code`（string，可选）
    - `metadata`（object，可选，示例：`{ name: string, language: 'python' | 'js' | 'mcl' }`）
  - 行为：存在则更新，否则插入；记录操作日志
  - 响应：操作结果

- `GET /blockly/project/get/<projectId>`
  - 权限：`blockly:project:query`，需登录
  - 描述：按项目 ID 获取项目详情（仅限当前用户）
  - 响应：
    - `project_id`
    - `python_code` / `js_code` / `mcl_code`
    - `metadata`（object）
    - `create_time` / `update_time`

- `GET /blockly/project/list`
  - 权限：`blockly:project:query`，需登录
  - 描述：获取当前用户的项目列表（精简信息）
  - 响应：`[{ projectId, name, language, updateTime }]`

- `PUT /blockly/project/rename`
  - 权限：`blockly:project:save`，需登录
  - 请求体：`{ project_id: string, name: string }`
  - 描述：更新项目 `metadata.name`

- `DELETE /blockly/project/delete/<projectId>`
  - 权限：`blockly:project:save`，需登录
  - 描述：删除当前用户拥有的项目

---

## 监控（Monitor）

- `GET /monitor/server`
  - 权限：`monitor:server:list`
  - 描述：获取服务器信息（CPU/内存/磁盘等）

- 登录日志（Logininfor）
  - `GET /monitor/logininfor/list`（分页查询，需 `monitor:logininfor:list`）
  - `POST /monitor/logininfor/export`（导出，需 `monitor:logininfor:export`）
  - `DELETE /monitor/logininfor/<ids>`（批量删除，需 `monitor:logininfor:remove`）
  - `DELETE /monitor/logininfor/clean`（清空，需 `monitor:logininfor:remove`）

- 操作日志（Operlog）
  - `GET /monitor/operlog/list`（分页查询，需 `monitor:operlog:list`）
  - `POST /monitor/operlog/export`（导出，需 `monitor:operlog:EXPORT`）
  - `DELETE /monitor/operlog/<ids>`（批量删除，需 `monitor:operlog:remove`）
  - `DELETE /monitor/operlog/clean`（清空，需 `monitor:operlog:remove`）

---

## 系统管理（示例）

以下为常用接口概览，字段详见实体 `SysUser`、`SysMenu` 等：

- 用户（User）
  - `GET /system/user/list`（分页查询，需 `system:user:list`）
  - `GET /system/user/<id>`（详情，需 `system:user:query`）
  - `POST /system/user`（新增，需 `system:user:add`）
  - `PUT /system/user`（修改，需 `system:user:edit`）
  - `DELETE /system/user/<ids>`（批量删除，需 `system:user:remove`）
  - `POST /system/user/export`（导出，需 `system:user:export`）
  - `POST /system/user/importData`（导入，需 `system:user:import`）
  - `POST /system/user/importTemplate`（下载导入模板，需登录）
  - `PUT /system/user/resetPwd`（重置密码，需 `system:user:resetPwd`）
  - `PUT /system/user/changeStatus`（修改状态，需 `system:user:edit`）
  - `GET /system/user/authRole/<id>`（查询用户角色，需 `system:user:query`）
  - `PUT /system/user/authRole`（分配角色，需 `system:user:grant`）

- 个人资料（Profile）
  - `GET /system/user/profile`（需登录）
  - `PUT /system/user/profile`（需登录）
  - `PUT /system/user/profile/updatePwd`（需登录）
  - `POST /system/user/profile/avatar`（上传头像，需登录）

- 菜单（Menu）
  - `GET /system/menu/list`（需 `system:menu:list`）
  - `GET /system/menu/<id>`（需 `system:menu:query`）
  - `GET /system/menu/treeselect`（菜单下拉树）
  - `GET /system/menu/roleMenuTreeselect/<id>`（角色菜单树）
  - `POST /system/menu`（新增，需 `system:menu:add`）
  - `PUT /system/menu`（修改，需 `system:menu:edit`）
  - `DELETE /system/menu/<id>`（删除，需 `system:menu:remove`）

---

## 请求与响应约定

- 认证：绝大多数业务接口需要 `Authorization: Bearer <token>`
- 响应统一：
  - 成功：`{ code: 200, msg?: string, data?: any }`
  - 失败：`{ code: 非 200, msg: string, data?: any }`
- 分页响应：`TableResponse` 格式，通常包含 `rows` 与分页元数据
- 字段校验：基于 Pydantic 的 `BodyValidator`/`QueryValidator`/`PathValidator`

---

## 开发提示

- 开发环境下前端请求形如：`/api/blockly/project/list` → 由代理转发到后端 `http://localhost:9001/blockly/project/list`
- 涉及权限的接口需登录并具备对应的 `HasPerm` 权限标识
- 如需更多模块接口（字典、部门、角色等），可参考 `owl_admin/controller/system` 目录下对应文件定义