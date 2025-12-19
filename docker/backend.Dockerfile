FROM python:3.10-slim

WORKDIR /app

# 拷贝后端代码（compose 会挂载实时更新）
COPY ruoyi-vue-flask-master/ /app/

# 安装依赖
RUN pip install --no-cache-dir -r bin/requirements.txt

ENV PYTHONUNBUFFERED=1

# 启动后端；如需修改端口，在 compose 中映射
CMD ["waitress-serve", "--listen=0.0.0.0:9001", "owl_admin.app:create_app"]
