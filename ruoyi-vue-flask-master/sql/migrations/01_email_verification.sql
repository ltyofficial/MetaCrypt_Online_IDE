-- Email verification fields
ALTER TABLE sys_user
  ADD COLUMN email_verified TINYINT(1) NOT NULL DEFAULT 0 COMMENT '邮箱是否已验证',
  ADD COLUMN email_token VARCHAR(128) DEFAULT NULL COMMENT '邮箱验证token',
  ADD COLUMN email_token_expire DATETIME DEFAULT NULL COMMENT '邮箱验证token过期时间';

-- 唯一索引与查询索引
ALTER TABLE sys_user
  ADD UNIQUE INDEX uk_sys_user_email(email),
  ADD INDEX idx_sys_user_email_token(email_token);
