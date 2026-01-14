# -*- coding: utf-8 -*-
# Celery Application Instance
# Provides distributed task queue support for cloud-native architecture

from celery import Celery


def make_celery(app=None):
    """
    Create Celery instance, optionally integrated with Flask app
    
    Args:
        app: Flask application instance (optional)
        
    Returns:
        Celery: Celery application instance
    """
    celery = Celery('metacrypto')
    
    # Load configuration
    celery.config_from_object('owl_admin.celery_config')
    
    # Auto-discover task modules
    celery.autodiscover_tasks(['owl_admin.tasks'])
    
    if app is not None:
        # Integrate with Flask app context
        class ContextTask(celery.Task):
            """Wrap task to execute within Flask app context"""
            
            def __call__(self, *args, **kwargs):
                with app.app_context():
                    return self.run(*args, **kwargs)
        
        celery.Task = ContextTask
        
        # Store celery instance in app.extensions
        app.extensions['celery'] = celery
    
    return celery


# Create standalone Celery instance (for Worker)
# Worker command: celery -A owl_admin.celery_app:celery worker --loglevel=info
celery = make_celery()


def init_celery(app):
    """
    Initialize Celery integration with Flask app
    Call this when Flask app is created
    
    Args:
        app: Flask application instance
        
    Returns:
        Celery: Configured Celery instance
    """
    global celery
    
    # Reconfigure to integrate Flask context
    class ContextTask(celery.Task):
        def __call__(self, *args, **kwargs):
            with app.app_context():
                return self.run(*args, **kwargs)
    
    celery.Task = ContextTask
    app.extensions['celery'] = celery
    
    return celery
