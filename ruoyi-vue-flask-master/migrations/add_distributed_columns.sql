-- 分布式计算字段迁移 (智能路由 P0)
-- 执行方式: mysql -u root -p ruoyi2owl < add_distributed_columns.sql

-- 添加 target_queue 字段 - 记录任务被路由到的队列
ALTER TABLE sys_randomness_task 
ADD COLUMN target_queue VARCHAR(32) NULL COMMENT '目标队列(gpu_high/gpu_low/cpu_high/cpu_default)' 
AFTER exec_path;

-- 添加 worker_node 字段 - 记录实际执行的 Worker 节点
ALTER TABLE sys_randomness_task 
ADD COLUMN worker_node VARCHAR(64) NULL COMMENT '执行Worker节点标识' 
AFTER target_queue;

-- 为新字段创建索引 (可选，用于按队列/节点统计)
CREATE INDEX idx_target_queue ON sys_randomness_task(target_queue);
CREATE INDEX idx_worker_node ON sys_randomness_task(worker_node);
