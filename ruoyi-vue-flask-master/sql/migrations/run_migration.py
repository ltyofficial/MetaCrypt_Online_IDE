# -*- coding: utf-8 -*-
# Database migration script: add reproducibility columns
# Run: python run_migration.py
import pymysql

conn = pymysql.connect(host='localhost', user='root', password='555666', database='ruoyi2owl')
cursor = conn.cursor()

migrations = [
    ('env_json', 'ALTER TABLE sys_randomness_task ADD COLUMN env_json LONGTEXT NULL'),
    ('input_hash', 'ALTER TABLE sys_randomness_task ADD COLUMN input_hash VARCHAR(64) NULL'),
    ('reproduced_from', 'ALTER TABLE sys_randomness_task ADD COLUMN reproduced_from VARCHAR(64) NULL'),
    ('reproduce_count', 'ALTER TABLE sys_randomness_task ADD COLUMN reproduce_count INT DEFAULT 0'),
    ('exec_path', 'ALTER TABLE sys_randomness_task ADD COLUMN exec_path VARCHAR(32) NULL'),
]

for name, sql in migrations:
    try:
        cursor.execute(sql)
        print(f'OK: Added column {name}')
    except pymysql.err.OperationalError as e:
        if 'Duplicate column' in str(e):
            print(f'SKIP (exists): {name}')
        else:
            print(f'ERROR ({name}): {e}')

# Ìí¼ÓË÷Òý
try:
    cursor.execute('ALTER TABLE sys_randomness_task ADD INDEX idx_reproduced_from (reproduced_from)')
    print('OK: Added index idx_reproduced_from')
except pymysql.err.OperationalError as e:
    if 'Duplicate' in str(e):
        print('SKIP: Index already exists')
    else:
        print(f'ERROR (index): {e}')

conn.commit()
conn.close()
print('Migration completed!')
