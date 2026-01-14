# Celery 分布式任务队列部署指南

## 概述

本项目使用 **Celery + Redis** 实现分布式任务队列，支持随机性检测任务的异步执行、水平扩展和故障恢复。

### 架构图

```
┌─────────────────┐      ┌─────────────────┐      ┌─────────────────────┐
│   Vue3 前端     │─────?│   Flask API     │─────?│       Redis         │
│   (RuoYi-Vue3)  │      │   (owl_admin)   │      │   (消息代理 Broker) │
└─────────────────┘      └─────────────────┘      └─────────────────────┘
                                                           │
                                                           ▼
                         ┌─────────────────┐      ┌─────────────────────┐
                         │     MySQL       │?─────│   Celery Worker     │
                         │  (结果存储)     │      │  (任务执行, 可扩展) │
                         └─────────────────┘      └─────────────────────┘
```

---

## 环境要求

| 组件 | 版本要求 | 说明 |
|------|----------|------|
| Python | 3.10+ | 推荐 3.12+ |
| Redis | 5.0+ | Windows 可用 Memurai |
| MySQL | 5.7+ / 8.0 | 存储任务结果 |
| Celery | 5.3+ | 分布式任务队列 |

---

## 快速开始

### 1. 安装依赖

```bash
# 激活虚拟环境
cd metacrypt_server/ruoyi-vue-flask-master
source .venv/bin/activate  # Linux/Mac
# 或
.\.venv\Scripts\activate   # Windows

# 安装 Celery 相关依赖
pip install celery[redis] redis kombu sqlalchemy pymysql
```

### 2. 启动 Redis

**Linux/Mac:**
```bash
redis-server
```

**Windows (使用 Memurai):**
```powershell
# 安装 Memurai (Redis for Windows)
winget install Memurai.MemuraiDeveloper

# 启动服务
memurai-cli ping  # 测试连接
```

### 3. 配置环境变量

创建 `.env` 文件或设置系统环境变量：

```bash
# 数据库配置
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASS=your_password
DB_NAME=ruoyi2owl

# Redis 配置
REDIS_HOST=localhost
REDIS_PORT=6379
CELERY_BROKER_DB=0

# 启用 Celery
CELERY_ENABLED=1

# GPU 加速 (可选)
LCPLT_GPU=gpu

# Go 随机性检测器路径
RANDOMNESS_ROOT=/path/to/randomness-master
```

### 4. 启动 Celery Worker

**Linux/Mac:**
```bash
cd metacrypt_server/ruoyi-vue-flask-master
celery -A owl_admin.celery_app:celery worker \
    --loglevel=info \
    --queues=default,randomness \
    --concurrency=4
```

**Windows:**
```powershell
# Windows 必须使用 --pool=solo (不支持 prefork)
cd metacrypt_server\ruoyi-vue-flask-master
celery -A owl_admin.celery_app:celery worker `
    --loglevel=info `
    --queues=default,randomness `
    --pool=solo
```

### 5. 启动 Flask API

```bash
cd owl_admin
python app.py
```

---

## 配置详解

### Celery 配置文件

文件位置: `owl_admin/celery_config.py`

```python
import os

# Redis Broker 配置
REDIS_HOST = os.environ.get('REDIS_HOST', 'localhost')
REDIS_PORT = os.environ.get('REDIS_PORT', '6379')
CELERY_BROKER_DB = os.environ.get('CELERY_BROKER_DB', '0')

broker_url = f'redis://{REDIS_HOST}:{REDIS_PORT}/{CELERY_BROKER_DB}'

# MySQL 结果后端
DB_HOST = os.environ.get('DB_HOST', 'localhost')
DB_PORT = os.environ.get('DB_PORT', '3306')
DB_USER = os.environ.get('DB_USER', 'root')
DB_PASS = os.environ.get('DB_PASS', '')
DB_NAME = os.environ.get('DB_NAME', 'ruoyi2owl')

result_backend = f'db+mysql+pymysql://{DB_USER}:{DB_PASS}@{DB_HOST}:{DB_PORT}/{DB_NAME}'

# 任务配置
task_serializer = 'json'
result_serializer = 'json'
accept_content = ['json']
timezone = 'Asia/Shanghai'
enable_utc = False

# 可靠性配置
task_track_started = True      # 跟踪任务开始状态
task_acks_late = True          # 任务完成后才确认 (故障恢复)
worker_prefetch_multiplier = 1 # 公平调度

# 超时配置
task_soft_time_limit = 600     # 10分钟软超时
task_time_limit = 660          # 11分钟硬超时

# 任务路由
task_routes = {
    'owl_admin.tasks.randomness_tasks.*': {'queue': 'randomness'},
    'owl_admin.tasks.maintenance_tasks.*': {'queue': 'default'},
}
```

### 任务队列说明

| 队列名 | 用途 | 并发建议 |
|--------|------|----------|
| `default` | 维护任务、通用任务 | 无限制 |
| `randomness` | 随机性检测任务 | 受 GPU 限制，建议 1-2 |

---

## 运维指南

### 查看任务状态

```bash
# 查看活跃任务
celery -A owl_admin.celery_app:celery inspect active

# 查看已注册任务
celery -A owl_admin.celery_app:celery inspect registered

# 查看统计信息
celery -A owl_admin.celery_app:celery inspect stats
```

### 监控 (Flower)

```bash
# 安装 Flower
pip install flower

# 启动监控面板 (访问 http://localhost:5555)
celery -A owl_admin.celery_app:celery flower --port=5555
```

### 日志配置

Worker 日志级别可通过 `--loglevel` 参数调整：

- `DEBUG`: 详细调试信息
- `INFO`: 常规运行信息 (推荐)
- `WARNING`: 仅警告和错误
- `ERROR`: 仅错误

---

## Docker 部署

### docker-compose.yml

```yaml
version: '3.8'

services:
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis-data:/data
    command: redis-server --appendonly yes

  celery-worker:
    build:
      context: .
      dockerfile: docker/backend.Dockerfile
    command: >
      celery -A owl_admin.celery_app:celery worker
      --loglevel=info
      --queues=default,randomness
      --concurrency=2
    environment:
      - DB_HOST=mysql
      - DB_PORT=3306
      - DB_USER=root
      - DB_PASS=${MYSQL_ROOT_PASSWORD}
      - DB_NAME=ruoyi2owl
      - REDIS_HOST=redis
      - REDIS_PORT=6379
      - CELERY_ENABLED=1
    depends_on:
      - redis
      - mysql
    deploy:
      replicas: 2  # 水平扩展

  celery-beat:
    build:
      context: .
      dockerfile: docker/backend.Dockerfile
    command: >
      celery -A owl_admin.celery_app:celery beat
      --loglevel=info
    environment:
      - REDIS_HOST=redis
    depends_on:
      - redis

volumes:
  redis-data:
```

### 扩缩容

```bash
# 增加 Worker 实例
docker-compose up -d --scale celery-worker=4

# 查看 Worker 状态
docker-compose logs -f celery-worker
```

---

## 故障排查

### 常见问题

#### 1. Worker 无法连接 Redis

```
Error: Error while connecting to Redis broker
```

**解决方案:**
- 检查 Redis 服务是否运行: `redis-cli ping`
- 确认环境变量 `REDIS_HOST` 和 `REDIS_PORT` 正确
- 检查防火墙设置

#### 2. 任务提交后不执行

**检查步骤:**
1. 确认 Worker 正在运行并监听正确队列
2. 检查 Flask 日志是否有提交成功信息
3. 使用 `celery inspect active` 查看活跃任务

#### 3. Windows 上 Worker 报错

```
Error: Celery 4.0+ does not support Windows
```

**解决方案:** 必须使用 `--pool=solo` 参数

```powershell
celery -A owl_admin.celery_app:celery worker --pool=solo --loglevel=info
```

#### 4. 任务超时

**调整超时配置:**
```python
# celery_config.py
task_soft_time_limit = 1200  # 20分钟
task_time_limit = 1260       # 21分钟
```

---

## 压力测试

### 运行测试脚本

```bash
cd metacrypt_server/ruoyi-vue-flask-master

# 基本测试: 5 用户，每用户 3 个任务
python tests/stress_test_celery.py --users 5 --tasks-per-user 3

# 高并发测试: 20 用户，每用户 10 个任务
python tests/stress_test_celery.py --users 20 --tasks-per-user 10 --wait

# 直接 Celery 测试 (绕过 API)
python tests/stress_test_celery.py --users 10 --tasks-per-user 5 --direct
```

### 预期性能指标

| 场景 | 任务提交速率 | Worker 处理速率 |
|------|--------------|-----------------|
| 单 Worker | 50+ tasks/s | ~0.5 tasks/s (含 GPU 检测) |
| 4 Workers | 50+ tasks/s | ~2 tasks/s |
| 集群部署 | 100+ tasks/s | 线性扩展 |

---

## 安全建议

1. **Redis 认证**: 生产环境配置 Redis 密码
   ```python
   broker_url = 'redis://:password@host:6379/0'
   ```

2. **网络隔离**: Redis 和 MySQL 不应暴露公网

3. **任务签名**: 启用任务消息签名防止篡改
   ```python
   task_serializer = 'json'
   accept_content = ['json']
   ```

4. **资源限制**: 设置任务超时和内存限制

---

## 更新日志

| 版本 | 日期 | 变更 |
|------|------|------|
| 1.0.0 | 2026-01-12 | 初始版本，支持 Redis + Celery 架构 |
