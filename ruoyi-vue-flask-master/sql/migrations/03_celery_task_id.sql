-- -------------------------------------------------
-- 迁移脚本：添加 Celery 任务 ID 字段
-- 用于持久化 Celery task ID，支持跨进程/重启后查询任务进度
-- 日期：2026-01-20
-- -------------------------------------------------

ALTER TABLE `sys_randomness_task` 
    ADD COLUMN `celery_task_id` VARCHAR(64) NULL COMMENT 'Celery 任务 ID' AFTER `target_queue`;

-- 添加索引以加速按 celery_task_id 查询
ALTER TABLE `sys_randomness_task` 
    ADD INDEX `idx_celery_task_id` (`celery_task_id`);
