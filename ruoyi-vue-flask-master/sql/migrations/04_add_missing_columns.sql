-- -------------------------------------------------
-- 迁移脚本：添加所有缺失的字段
-- 修复 PO 模型与数据库表结构不一致的问题
-- 日期：2026-01-20
-- 
-- 使用存储过程实现 ADD COLUMN IF NOT EXISTS 语义
-- -------------------------------------------------

DELIMITER //

CREATE PROCEDURE sync_randomness_task_schema()
BEGIN
    -- MCL CUDA 样本生成计时字段
    IF NOT EXISTS (
        SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS 
        WHERE table_schema = DATABASE() 
        AND table_name = 'sys_randomness_task' 
        AND column_name = 'generate_total_ms'
    ) THEN
        ALTER TABLE `sys_randomness_task` ADD COLUMN `generate_total_ms` DECIMAL(12,3) NULL COMMENT '样本生成总耗时(ms)';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS 
        WHERE table_schema = DATABASE() 
        AND table_name = 'sys_randomness_task' 
        AND column_name = 'generate_mode'
    ) THEN
        ALTER TABLE `sys_randomness_task` ADD COLUMN `generate_mode` VARCHAR(16) NULL COMMENT '样本生成模式(gpu/cpu)';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS 
        WHERE table_schema = DATABASE() 
        AND table_name = 'sys_randomness_task' 
        AND column_name = 'generate_throughput_mbps'
    ) THEN
        ALTER TABLE `sys_randomness_task` ADD COLUMN `generate_throughput_mbps` DECIMAL(12,3) NULL COMMENT '样本生成吞吐量(MB/s)';
    END IF;

    -- 可复现性扩展字段
    IF NOT EXISTS (
        SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS 
        WHERE table_schema = DATABASE() 
        AND table_name = 'sys_randomness_task' 
        AND column_name = 'env_json'
    ) THEN
        ALTER TABLE `sys_randomness_task` ADD COLUMN `env_json` LONGTEXT NULL COMMENT '执行环境信息(JSON)';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS 
        WHERE table_schema = DATABASE() 
        AND table_name = 'sys_randomness_task' 
        AND column_name = 'input_hash'
    ) THEN
        ALTER TABLE `sys_randomness_task` ADD COLUMN `input_hash` VARCHAR(64) NULL COMMENT '输入数据SHA256哈希';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS 
        WHERE table_schema = DATABASE() 
        AND table_name = 'sys_randomness_task' 
        AND column_name = 'reproduced_from'
    ) THEN
        ALTER TABLE `sys_randomness_task` ADD COLUMN `reproduced_from` VARCHAR(64) NULL COMMENT '复现来源任务ID';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS 
        WHERE table_schema = DATABASE() 
        AND table_name = 'sys_randomness_task' 
        AND column_name = 'reproduce_count'
    ) THEN
        ALTER TABLE `sys_randomness_task` ADD COLUMN `reproduce_count` INT DEFAULT 0 COMMENT '被复现次数';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS 
        WHERE table_schema = DATABASE() 
        AND table_name = 'sys_randomness_task' 
        AND column_name = 'exec_path'
    ) THEN
        ALTER TABLE `sys_randomness_task` ADD COLUMN `exec_path` VARCHAR(32) NULL COMMENT '执行路径(lcplt-gpu/lcplt-cpu)';
    END IF;

    -- 分布式计算扩展字段
    IF NOT EXISTS (
        SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS 
        WHERE table_schema = DATABASE() 
        AND table_name = 'sys_randomness_task' 
        AND column_name = 'target_queue'
    ) THEN
        ALTER TABLE `sys_randomness_task` ADD COLUMN `target_queue` VARCHAR(32) NULL COMMENT '目标队列(gpu_high/gpu_low/cpu_high/cpu_default)';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS 
        WHERE table_schema = DATABASE() 
        AND table_name = 'sys_randomness_task' 
        AND column_name = 'celery_task_id'
    ) THEN
        ALTER TABLE `sys_randomness_task` ADD COLUMN `celery_task_id` VARCHAR(64) NULL COMMENT 'Celery 任务 ID';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS 
        WHERE table_schema = DATABASE() 
        AND table_name = 'sys_randomness_task' 
        AND column_name = 'worker_node'
    ) THEN
        ALTER TABLE `sys_randomness_task` ADD COLUMN `worker_node` VARCHAR(64) NULL COMMENT '执行Worker节点标识';
    END IF;

    -- 添加索引
    IF NOT EXISTS (
        SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS 
        WHERE table_schema = DATABASE() 
        AND table_name = 'sys_randomness_task' 
        AND index_name = 'idx_celery_task_id'
    ) THEN
        ALTER TABLE `sys_randomness_task` ADD INDEX `idx_celery_task_id` (`celery_task_id`);
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS 
        WHERE table_schema = DATABASE() 
        AND table_name = 'sys_randomness_task' 
        AND index_name = 'idx_reproduced_from'
    ) THEN
        ALTER TABLE `sys_randomness_task` ADD INDEX `idx_reproduced_from` (`reproduced_from`);
    END IF;

END //

DELIMITER ;

-- 执行迁移
CALL sync_randomness_task_schema();

-- 清理存储过程
DROP PROCEDURE IF EXISTS sync_randomness_task_schema;
