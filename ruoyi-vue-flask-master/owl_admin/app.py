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
    cors.init_app(app, resources={r"/*": {"origins": "*"}}, supports_credentials=True)
    fredis.init_app(app)
    db.init_app(app)
    lm.init_app(app)
    
    # 初始化 Celery 集成
    from owl_admin.celery_app import init_celery
    init_celery(app)
    
    app_completed.send(app)
    from flask import jsonify
    def _routes():
        rules = []
        for r in app.url_map.iter_rules():
            rules.append({"rule": str(r), "methods": sorted(list(r.methods or []))})
        return jsonify({"routes": rules})
    def _ping():
        return jsonify({"ok": True})
    app.add_url_rule('/__routes', 'routes', _routes, methods=['GET'])
    app.add_url_rule('/ping', 'ping', _ping, methods=['GET'])
    return app


# 供 WSGI 服务器直接引用的全局应用实例
app = create_app()


if __name__ == "__main__":
    # 打印路由映射，帮助排查 404 的真实原因
    try:
        print("==== URL MAP START ====")
        for r in app.url_map.iter_rules():
            print(f"{r} -> methods={sorted(list(r.methods or []))}")
        print("==== URL MAP END ====")
    except Exception as e:
        print("print url_map failed:", e)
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
