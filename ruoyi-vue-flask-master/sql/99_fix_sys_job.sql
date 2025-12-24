-- Ensure default jobs use python task handlers instead of ryTask (Java)
DELETE FROM sys_job WHERE job_id IN (1,2,3);
INSERT INTO sys_job VALUES
  (1, '系统默认（无参）', 'DEFAULT', 'owl_apscheduler.task.owl_task.no_args()',        '0/10 * * * * ?', '3', '1', '1', 'admin', sysdate(), '', null, ''),
  (2, '系统默认（有参）', 'DEFAULT', 'owl_apscheduler.task.owl_task.one_args(''1'')',  '0/15 * * * * ?', '3', '1', '1', 'admin', sysdate(), '', null, ''),
  (3, '系统默认（多参）', 'DEFAULT', 'owl_apscheduler.task.owl_task.multiply_args(''1'',''2'')',  '0/20 * * * * ?', '3', '1', '1', 'admin', sysdate(), '', null, '');
