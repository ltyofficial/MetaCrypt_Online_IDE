-- -------------------------------------------------
-- 用户项目表
-- 存储用户在区块编辑器中的项目代码与元数据
-- 包含Python/JavaScript/MCL代码与JSON元数据
-- -------------------------------------------------

DROP TABLE IF EXISTS `sys_user_project`;

CREATE TABLE `sys_user_project` (
  `project_id` varchar(36) NOT NULL COMMENT '项目ID(UUID)',
  `user_id` bigint(20) NOT NULL COMMENT '用户ID',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '最后保存时间',
  `python_code` text COMMENT 'Python代码',
  `js_code` text COMMENT 'JavaScript代码',
  `mcl_code` text COMMENT 'MCL代码',
  `algorithm_type` varchar(32) NOT NULL DEFAULT 'unknown' COMMENT '密码算法类型(hash/block_cipher/stream_cipher/xof/other)',
  `metadata` json COMMENT '项目元数据(JSON)'
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COMMENT='用户项目表';

ALTER TABLE `sys_user_project`
  ADD PRIMARY KEY (`project_id`),
  ADD KEY `idx_user_id` (`user_id`);