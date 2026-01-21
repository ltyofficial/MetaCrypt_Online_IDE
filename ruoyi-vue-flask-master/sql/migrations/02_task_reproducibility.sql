-- -------------------------------------------------
-- 可复现性扩展：为 sys_randomness_task 表添加环境与复现字段
-- 创建时间：2026-01-12
-- 作者：FFH
-- -------------------------------------------------

-- 1. 添加执行环境信息字段（JSON格式）
ALTER TABLE `sys_randomness_task` 
    ADD COLUMN `env_json` LONGTEXT NULL COMMENT '执行环境信息(JSON)' AFTER `pass_rate`;

-- 2. 添加输入数据哈希（用于验证一致性）
ALTER TABLE `sys_randomness_task` 
    ADD COLUMN `input_hash` VARCHAR(64) NULL COMMENT '输入数据SHA256哈希(用于验证)' AFTER `env_json`;

-- 3. 添加复现来源任务ID
ALTER TABLE `sys_randomness_task` 
    ADD COLUMN `reproduced_from` VARCHAR(64) NULL COMMENT '复现来源任务ID(如果是复现任务)' AFTER `input_hash`;

-- 4. 添加被复现次数
ALTER TABLE `sys_randomness_task` 
    ADD COLUMN `reproduce_count` INT DEFAULT 0 COMMENT '被复现次数' AFTER `reproduced_from`;

-- 5. 添加执行路径标识（lcplt-gpu / lcplt-cpu）
ALTER TABLE `sys_randomness_task` 
    ADD COLUMN `exec_path` VARCHAR(32) NULL COMMENT '执行路径(lcplt-gpu/lcplt-cpu)' AFTER `reproduce_count`;

-- 6. 添加索引以加速复现查询
ALTER TABLE `sys_randomness_task` 
    ADD INDEX `idx_reproduced_from` (`reproduced_from`);
