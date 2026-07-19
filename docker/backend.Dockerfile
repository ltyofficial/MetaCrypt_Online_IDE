FROM python:3.10-slim

WORKDIR /app

# 复制后端代码（compose 运行时实时挂载）
COPY ruoyi-vue-flask-master/ /app/

# 在镜像构建阶段修改配置，使其适应 Docker 容器间通信，而不会影响宿主机的本地文件
RUN sed -i 's/localhost:3306/mysql:3306/g' /app/owl_admin/config/*.yml && \
    sed -i 's/root:123456/root:555666/g' /app/owl_admin/config/*.yml && \
    sed -i 's/metacrypto/ruoyi2owl/g' /app/owl_admin/config/*.yml && \
    sed -i 's/localhost:6379/redis:6379/g' /app/owl_admin/config/*.yml

# 安装依赖
RUN pip install --no-cache-dir -r bin/requirements.txt -i https://pypi.tuna.tsinghua.edu.cn/simple

ENV PYTHONUNBUFFERED=1

# 启动后端（若需修改端口，在 compose 中映射）
CMD ["waitress-serve", "--listen=0.0.0.0:9001", "owl_admin.app:app"]
