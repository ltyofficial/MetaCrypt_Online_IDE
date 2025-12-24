-- Ensure base schema and patches apply in order
source /docker-entrypoint-initdb.d/ry_20230706.sql;
source /docker-entrypoint-initdb.d/ruoyi2owl.sql;
source /docker-entrypoint-initdb.d/sys_user_project.sql;
source /docker-entrypoint-initdb.d/sys_randomness_task.sql;
source /docker-entrypoint-initdb.d/update_email_verification.sql;
