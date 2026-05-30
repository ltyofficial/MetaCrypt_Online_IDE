-- 增加审稿人测试账号
-- 账号：testuser / 邮箱：testuser@example.com / 密码：password123
INSERT INTO sys_user(
  user_id, dept_id, user_name, nick_name, user_type, email, phonenumber, sex, avatar,
  password, status, del_flag, login_ip, login_date, create_by, create_time, remark, email_verified
) VALUES (
  3, 105, 'testuser', 'Reviewer', '00', 'testuser@example.com', '', '1', '',
  '$2b$12$VE/SmmJhD4VgBzcwP.kxc.0OaTluM6tHZBukwZ/um1//y1ANReKv.', '0', '0', '127.0.0.1', sysdate(), 'admin', sysdate(), 'Reviewer Account', 1
)
ON DUPLICATE KEY UPDATE
  dept_id = VALUES(dept_id),
  nick_name = VALUES(nick_name),
  user_type = VALUES(user_type),
  email = VALUES(email),
  password = VALUES(password),
  status = VALUES(status),
  del_flag = VALUES(del_flag),
  remark = VALUES(remark),
  email_verified = VALUES(email_verified);

-- 强制校正审稿账号角色为普通用户 common(role_id=2)，确保继承 blockly:project:* 权限
DELETE FROM sys_user_role WHERE user_id = 3;
INSERT INTO sys_user_role(user_id, role_id) VALUES (3, 2);
