#!/bin/bash
# =============================================================================
# 多 Worker 节点启动脚本
# 
# 用法:
#   ./start_workers.sh gpu_high   # 启动消费 gpu_high 队列的 Worker
#   ./start_workers.sh gpu_low    # 启动消费 gpu_low 队列的 Worker
#   ./start_workers.sh cpu_high   # 启动消费 cpu_high 队列的 Worker
#   ./start_workers.sh cpu_default# 启动消费 cpu_default 队列的 Worker
#   ./start_workers.sh all        # 启动消费所有队列的 Worker (开发用)
#   ./start_workers.sh legacy     # 启动单队列 Worker (向后兼容)
#
# 环境变量:
#   CELERY_CONCURRENCY - Worker 并发数 (默认 4)
#   CELERY_LOGLEVEL    - 日志级别 (默认 INFO)
#   WORKER_NODE_ID     - 节点标识 (默认 hostname)
# =============================================================================

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR/.."

# 默认配置
CONCURRENCY=${CELERY_CONCURRENCY:-4}
LOGLEVEL=${CELERY_LOGLEVEL:-INFO}
NODE_ID=${WORKER_NODE_ID:-$(hostname)}

QUEUE_TYPE="${1:-all}"

case "$QUEUE_TYPE" in
    gpu_high)
        QUEUES="gpu_high"
        WORKER_NAME="worker-gpu-high-${NODE_ID}"
        ;;
    gpu_low)
        QUEUES="gpu_low"
        WORKER_NAME="worker-gpu-low-${NODE_ID}"
        ;;
    cpu_high)
        QUEUES="cpu_high"
        WORKER_NAME="worker-cpu-high-${NODE_ID}"
        ;;
    cpu_default)
        QUEUES="cpu_default"
        WORKER_NAME="worker-cpu-default-${NODE_ID}"
        ;;
    all)
        QUEUES="gpu_high,gpu_low,cpu_high,cpu_default"
        WORKER_NAME="worker-all-${NODE_ID}"
        ;;
    legacy)
        export CELERY_LEGACY_QUEUE=1
        QUEUES="randomness"
        WORKER_NAME="worker-legacy-${NODE_ID}"
        ;;
    *)
        echo "Usage: $0 {gpu_high|gpu_low|cpu_high|cpu_default|all|legacy}"
        exit 1
        ;;
esac

echo "============================================"
echo " Metacrypto Celery Worker"
echo "============================================"
echo " Node ID:      $NODE_ID"
echo " Worker Name:  $WORKER_NAME"
echo " Queues:       $QUEUES"
echo " Concurrency:  $CONCURRENCY"
echo " Log Level:    $LOGLEVEL"
echo "============================================"

export WORKER_NODE_ID="$NODE_ID"

celery -A owl_admin.celery_app worker \
    --queues="$QUEUES" \
    --hostname="$WORKER_NAME" \
    --concurrency="$CONCURRENCY" \
    --loglevel="$LOGLEVEL" \
    --pool=prefork
