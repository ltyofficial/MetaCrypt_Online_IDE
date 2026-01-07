FROM python:3.10-slim

WORKDIR /app

# 安装编译工具（用于编译 rddetector）
RUN apt-get update && apt-get install -y --no-install-recommends \
    wget \
    ca-certificates \
    gcc \
    && rm -rf /var/lib/apt/lists/*

# 安装 Go（用于编译 rddetector）
RUN wget -q https://go.dev/dl/go1.21.5.linux-amd64.tar.gz \
    && tar -C /usr/local -xzf go1.21.5.linux-amd64.tar.gz \
    && rm go1.21.5.linux-amd64.tar.gz
ENV PATH="/usr/local/go/bin:${PATH}"
ENV CGO_ENABLED=0

# 复制后端代码（compose 运行时实时挂载）
COPY ruoyi-vue-flask-master/ /app/

# 安装依赖
RUN pip install --no-cache-dir -r bin/requirements.txt -i https://pypi.tuna.tsinghua.edu.cn/simple

ENV PYTHONUNBUFFERED=1

# 启动后端（若需修改端口，在 compose 中映射）
CMD ["waitress-serve", "--listen=0.0.0.0:9001", "owl_admin.app:app"]
