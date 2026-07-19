# -*- coding: utf-8 -*-
# Celery Tasks Module

# Import celery app first to ensure tasks bind to correct instance
from owl_admin.celery_app import celery  # noqa: F401

__all__ = [
    'celery',
]
