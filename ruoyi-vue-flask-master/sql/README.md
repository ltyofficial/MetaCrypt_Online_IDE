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
│   ├── sys_user_project.sql    # 用户项目表
│   └── sys_randomness_task.sql # 随机性测试任务表
└── migrations/              # 增量迁移脚本
    ├── 01_email_verification.sql     # 邮箱验证字段
    ├── 02_task_reproducibility.sql   # 任务可复现字段
    └── run_migration.py              # Python 迁移工具
```

## 使用方式

### Docker 初次部署
`00_init_all.sql` 会被 Docker MySQL 容器自动执行（通过 `docker-entrypoint-initdb.d`）

### 增量迁移
现有数据库运行迁移脚本：
```bash
cd sql/migrations
mysql -u root -p ruoyi2owl < 01_email_verification.sql
mysql -u root -p ruoyi2owl < 02_task_reproducibility.sql

# 或使用 Python 工具
python run_migration.py
```

## 编码规范

- 所有 SQL 文件使用 **UTF-8** 编码（无 BOM）
- 表名使用 `snake_case`
- 注释使用中文，便于维护
- 迁移脚本使用数字前缀确保执行顺序

## 新增字段（2026-01-20）

`sys_randomness_task` 表新增 MCL CUDA 样本生成计时字段：
- `generate_total_ms` - 样本生成总耗时(毫秒)
- `generate_mode` - 样本生成模式(gpu/cpu/raw-fallback)
- `generate_throughput_mbps` - 样本生成吞吐量(MB/s)
