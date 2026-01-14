# -*- coding: utf-8 -*-
# Maintenance Tasks - Orphan Detection and Cleanup

import os
import logging
from datetime import datetime, timedelta

# Import our celery app BEFORE shared_task to ensure correct binding
from owl_admin.celery_app import celery  # noqa: F401
from celery import shared_task
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker


logger = logging.getLogger(__name__)


def _get_db_session():
    """Create standalone database session for Celery worker"""
    db_host = os.environ.get('DB_HOST', 'localhost')
    db_port = os.environ.get('DB_PORT', '3306')
    db_user = os.environ.get('DB_USER', 'root')
    db_pass = os.environ.get('DB_PASS', '555666')
    db_name = os.environ.get('DB_NAME', 'ruoyi2owl')
    
    url = f'mysql+pymysql://{db_user}:{db_pass}@{db_host}:{db_port}/{db_name}?charset=utf8mb4'
    engine = create_engine(url, pool_pre_ping=True)
    Session = sessionmaker(bind=engine)
    return Session()


@shared_task(bind=True)
def detect_orphan_tasks(self):
    """Detect and handle orphan tasks (running but timeout)"""
    try:
        timeout_minutes = 30
        cutoff_time = datetime.now() - timedelta(minutes=timeout_minutes)
        
        query = text('''
            SELECT job_id, user_id, project_id, name, started_at
            FROM sys_randomness_task
            WHERE status = 'running'
              AND started_at < :cutoff
        ''')
        
        session = _get_db_session()
        try:
            result = session.execute(query, {'cutoff': cutoff_time})
            orphans = result.fetchall()
            
            if not orphans:
                logger.info('No orphan tasks found')
                return {'status': 'success', 'orphans_found': 0, 'orphans_fixed': 0}
            
            logger.warning(f'Found {len(orphans)} orphan tasks')
            
            fixed_count = 0
            for orphan in orphans:
                job_id = orphan[0]
                try:
                    update_query = text('''
                        UPDATE sys_randomness_task
                        SET status = 'fail',
                            finished_at = :now,
                            error = :error
                        WHERE job_id = :job_id
                          AND status = 'running'
                    ''')
                    
                    error_msg = f'{{"userMessage":"Task timeout, auto marked as failed","techCode":"ORPHAN_DETECTED","techStage":"maintenance","techMessage":"Task running for over {timeout_minutes} minutes","techStack":"","meta":{{"detectedAt":"{datetime.now().isoformat()}"}}}}'
                    
                    session.execute(update_query, {
                        'now': datetime.now(),
                        'error': error_msg,
                        'job_id': job_id
                    })
                    session.commit()
                    fixed_count += 1
                    logger.info(f'Fixed orphan task: {job_id}')
                    
                except Exception as e:
                    session.rollback()
                    logger.error(f'Failed to fix orphan task {job_id}: {e}')
        finally:
            session.close()
        
        return {
            'status': 'success',
            'orphans_found': len(orphans),
            'orphans_fixed': fixed_count
        }
        
    except Exception as e:
        logger.error(f'Error detecting orphan tasks: {e}')
        return {
            'status': 'error',
            'error': str(e)
        }


@shared_task(bind=True)
def cleanup_old_temp_files(self, days: int = 7):
    """Clean up old temp files"""
    import os
    import shutil
    import tempfile
    
    try:
        temp_dir = tempfile.gettempdir()
        cutoff_time = datetime.now() - timedelta(days=days)
        
        cleaned_count = 0
        cleaned_size = 0
        
        for item in os.listdir(temp_dir):
            if not item.startswith('rdd_'):
                continue
            
            item_path = os.path.join(temp_dir, item)
            try:
                mtime = datetime.fromtimestamp(os.path.getmtime(item_path))
                if mtime < cutoff_time:
                    if os.path.isdir(item_path):
                        size = sum(
                            os.path.getsize(os.path.join(dp, f))
                            for dp, dn, files in os.walk(item_path)
                            for f in files
                        )
                        shutil.rmtree(item_path)
                    else:
                        size = os.path.getsize(item_path)
                        os.remove(item_path)
                    
                    cleaned_count += 1
                    cleaned_size += size
                    
            except Exception as e:
                logger.warning(f'Failed to clean {item_path}: {e}')
        
        logger.info(f'Cleaned {cleaned_count} temp items, {cleaned_size / 1024 / 1024:.2f} MB')
        
        return {
            'status': 'success',
            'cleaned_count': cleaned_count,
            'cleaned_size_mb': round(cleaned_size / 1024 / 1024, 2)
        }
        
    except Exception as e:
        logger.error(f'Error cleaning temp files: {e}')
        return {
            'status': 'error',
            'error': str(e)
        }
