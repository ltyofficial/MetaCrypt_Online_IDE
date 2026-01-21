-- -------------------------------------------------
-- 随机性测试任务表
-- 存储用户执行过的随机性测试任务的完整信息
-- 包含任务ID、任务名称、时间戳、状态、执行用户、测试结果等
-- -------------------------------------------------

DROP TABLE IF EXISTS `sys_randomness_task`;

CREATE TABLE `sys_randomness_task` (
  `job_id` varchar(64) NOT NULL COMMENT '任务ID(UUID/随机ID)',
  `user_id` bigint(20) NOT NULL COMMENT '执行用户ID',
  `project_id` varchar(64) NOT NULL COMMENT '项目ID',
  `name` varchar(128) NOT NULL COMMENT '任务名称',
  `status` varchar(16) NOT NULL COMMENT '任务状态(running/success/fail)',
  `started_at` datetime NULL COMMENT '开始时间',
  `finished_at` datetime NULL COMMENT '完成时间',
  `sample_bits` int NULL COMMENT '样本位数',
    `adapter` varchar(32) NULL COMMENT '适配器(raw)',
  `primitive` varchar(64) NULL COMMENT '原语函数名',
  `seed_hex` varchar(128) NULL COMMENT '十六进制种子',
  `n_bits` int NULL COMMENT '每序列位数',
  `m_seq` int NULL COMMENT '序列数',
  `result_json` longtext NULL COMMENT '测试结果(序列化JSON字符串)',
  `error` varchar(512) NULL COMMENT '错误信息',
  `alpha` decimal(6,5) NULL COMMENT '显著性水平',
  `failed_tests` int NULL COMMENT '未通过测试数量',
  `total_tests` int NULL COMMENT '测试总数',
  `evaluated_tests` int NULL COMMENT '参与统计的测试数',
  `pass_rate` decimal(6,5) NULL COMMENT '通过率'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='随机性测试任务表';

ALTER TABLE `sys_randomness_task`
  ADD PRIMARY KEY (`job_id`),
  ADD KEY `idx_user_project` (`user_id`, `project_id`);

ALTER TABLE sys_randomness_task MODIFY COLUMN error MEDIUMTEXT;
ALTER TABLE sys_randomness_task ADD COLUMN lcplt_total_ms DECIMAL(12,3) NULL COMMENT 'LCplt总耗时(毫秒)';
ALTER TABLE sys_randomness_task ADD COLUMN lcplt_h2d_ms DECIMAL(12,3) NULL COMMENT 'LCplt主机到设备耗时(毫秒)';
ALTER TABLE sys_randomness_task ADD COLUMN lcplt_d2h_ms DECIMAL(12,3) NULL COMMENT 'LCplt设备到主机耗时(毫秒)';
ALTER TABLE sys_randomness_task ADD COLUMN lcplt_kernel_ms DECIMAL(12,3) NULL COMMENT 'LCplt内核耗时(毫秒)';

-- MCL CUDA 样本生成计时字段 (2026-01-20)
ALTER TABLE sys_randomness_task ADD COLUMN generate_total_ms DECIMAL(12,3) NULL COMMENT '样本生成总耗时(毫秒)';
ALTER TABLE sys_randomness_task ADD COLUMN generate_mode VARCHAR(16) NULL COMMENT '样本生成模式(gpu/cpu/raw-fallback)';
ALTER TABLE sys_randomness_task ADD COLUMN generate_throughput_mbps DECIMAL(12,3) NULL COMMENT '样本生成吞吐量(MB/s)';



