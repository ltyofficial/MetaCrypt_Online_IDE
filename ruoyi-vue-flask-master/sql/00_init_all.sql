-- ============================================
-- 数据库初始化脚本（Docker 入口点使用）
-- 按顺序执行基础 schema 和业务表
-- ============================================

-- 1. 若依基础表（用户、角色、权限、日志等）
source /docker-entrypoint-initdb.d/base/ry_20230706.sql;

-- 2. 若依到 OWL 的适配修改
source /docker-entrypoint-initdb.d/base/ruoyi2owl.sql;

-- 3. 修复定时任务（使用 Python 处理器）
source /docker-entrypoint-initdb.d/base/99_fix_sys_job.sql;

-- 4. 业务表：用户项目表
source /docker-entrypoint-initdb.d/base/sys_user_project.sql;

-- 5. 业务表：随机性测试任务表


-- 6. 杩佺Щ鑴氭湰锛堟寜闇€鎵ц锛?
source /docker-entrypoint-initdb.d/migrations/01_email_verification.sql;
-- source /docker-entrypoint-initdb.d/migrations/02_task_reproducibility.sql;
source /docker-entrypoint-initdb.d/migrations/03_add_test_user.sql;
