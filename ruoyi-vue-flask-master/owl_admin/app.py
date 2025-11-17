# -*- coding: utf-8 -*-
# @Author  : shaw-lee

import os,sys
from flask import Flask 

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.append(PROJECT_ROOT)


def create_app() -> Flask:
    """
    创建flask应用
    
    Returns:
        Flask: flask应用
    """
    from owl_admin.ext import db,fredis,lm,cors,owl
    from owl_common.base.signal import app_completed

    app = Flask(__name__,static_folder=None)
        
    owl.init_app(app,PROJECT_ROOT)
    cors.init_app(app)
    fredis.init_app(app)
    db.init_app(app)
    lm.init_app(app)
    
    app_completed.send(app)
    return app


if __name__ == "__main__":
    app = create_app()
    # 优先从 SERVER_NAME 解析 host/port，其次回退到 SERVER_HOST/SERVER_PORT
    server_name = app.config.get('SERVER_NAME')
    host = None
    port = None
    if isinstance(server_name, str) and ':' in server_name:
        try:
            name_host, name_port = server_name.split(':', 1)
            host = name_host or None
            port = int(name_port)
        except Exception:
            host = None
            port = None
    app.run(
        load_dotenv=False,
        host=host if host is not None else app.config.get('SERVER_HOST'),
        port=port if port is not None else app.config.get('SERVER_PORT')
    )
