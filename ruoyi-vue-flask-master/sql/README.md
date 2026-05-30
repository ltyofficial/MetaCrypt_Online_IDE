# SQL 脚本目录

## 目录结构

```
sql/
├── 00_init_all.sql          # Docker 入口初始化脚本（按顺序 source 各文件）
├── README.md                # 本文档
├── base/                    # 基础表结构（创建数据库时执行）
│   ├── ry_20230706.sql     # 若依基础表（用户、角色、权限、日志）
│   ├── ruoyi2owl.sql       # 若依→OWL 适配修改
│   ├── 99_fix_sys_job.sql  # 定时任务修复（Python 处理器）
│   ├── sys_user_project.sql  # 用户项目表
└── migrations/              # 增量迁移脚本
    ├── 01_email_verification.sql     # 邮箱验证字段
```

## 使用方式
### Docker 初次部署
`00_init_all.sql` 会被 Docker MySQL 容器自动执行（通过 `docker-entrypoint-initdb.d`）

### 增量迁移
现有数据库运行迁移脚本：
```bash
cd sql/migrations
mysql -u root -p ruoyi2owl < 01_email_verification.sql
```

## 编码规范

- 所有 SQL 文件使用 **UTF-8** 编码（无 BOM）
- 表名使用 `snake_case`
- 注释使用中文，便于维护
- 迁移脚本使用数字前缀确保执行顺序


