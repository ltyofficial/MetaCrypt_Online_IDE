# -*- coding: utf-8 -*-
# Celery Tasks Module

# Import celery app first to ensure tasks bind to correct instance
from owl_admin.celery_app import celery  # noqa: F401

from .randomness_tasks import run_randomness_test
from .maintenance_tasks import detect_orphan_tasks, cleanup_old_temp_files

__all__ = [
    'celery',
    'run_randomness_test',
    'detect_orphan_tasks',
    'cleanup_old_temp_files',
]
