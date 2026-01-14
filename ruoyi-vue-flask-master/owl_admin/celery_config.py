# -*- coding: utf-8 -*-
# Celery Configuration - Cloud Native Task Queue

import os

# Broker Configuration (Redis)
REDIS_HOST = os.environ.get('REDIS_HOST', 'localhost')
REDIS_PORT = os.environ.get('REDIS_PORT', '6379')
CELERY_BROKER_DB = os.environ.get('CELERY_BROKER_DB', '0')

broker_url = f'redis://{REDIS_HOST}:{REDIS_PORT}/{CELERY_BROKER_DB}'

# Result Backend Configuration (MySQL)
DB_HOST = os.environ.get('DB_HOST', 'localhost')
DB_PORT = os.environ.get('DB_PORT', '3306')
DB_USER = os.environ.get('DB_USER', 'root')
DB_PASS = os.environ.get('DB_PASS', '555666')
DB_NAME = os.environ.get('DB_NAME', 'ruoyi2owl')

result_backend = f'db+mysql+pymysql://{DB_USER}:{DB_PASS}@{DB_HOST}:{DB_PORT}/{DB_NAME}'

# Serialization
task_serializer = 'json'
result_serializer = 'json'
accept_content = ['json']
result_accept_content = ['json']

# Timezone
timezone = 'Asia/Shanghai'
enable_utc = True

# Task Execution
task_track_started = True
task_acks_late = True
worker_prefetch_multiplier = 1
result_expires = 30 * 24 * 60 * 60

# Timeout
task_soft_time_limit = 600
task_time_limit = 660

# Retry
task_default_retry_delay = 60
broker_connection_retry_on_startup = True

# Worker
worker_concurrency = int(os.environ.get('CELERY_CONCURRENCY', os.cpu_count() or 4))
worker_max_tasks_per_child = 100

# Task Routes - Multi-queue distributed routing
# Legacy mode: CELERY_LEGACY_QUEUE=1 routes all to 'randomness' queue
task_routes = {
    # Dynamic routing handled by task_routing.py, not static routes here
}

task_default_queue = 'cpu_default'

# Define all queues for worker discovery
task_queues_config = {
    'gpu_high': {'routing_key': 'gpu.high'},
    'gpu_low': {'routing_key': 'gpu.low'},
    'cpu_high': {'routing_key': 'cpu.high'},
    'cpu_default': {'routing_key': 'cpu.default'},
    'randomness': {'routing_key': 'randomness'},  # Legacy compatibility
    'default': {'routing_key': 'default'},
}

# Beat Schedule
beat_schedule = {
    'detect-orphan-tasks': {
        'task': 'owl_admin.tasks.maintenance_tasks.detect_orphan_tasks',
        'schedule': 300.0,
    },
}
