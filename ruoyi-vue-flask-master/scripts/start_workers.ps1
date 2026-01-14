# =============================================================================
# 多 Worker 节点启动脚本 (PowerShell 版本)
# 
# 用法:
#   .\start_workers.ps1 -QueueType gpu_high   # 启动消费 gpu_high 队列的 Worker
#   .\start_workers.ps1 -QueueType gpu_low    # 启动消费 gpu_low 队列的 Worker
#   .\start_workers.ps1 -QueueType cpu_high   # 启动消费 cpu_high 队列的 Worker
#   .\start_workers.ps1 -QueueType cpu_default# 启动消费 cpu_default 队列的 Worker
#   .\start_workers.ps1 -QueueType all        # 启动消费所有队列的 Worker (开发用)
#   .\start_workers.ps1 -QueueType legacy     # 启动单队列 Worker (向后兼容)
#
# 参数:
#   -Concurrency <int>  - Worker 并发数 (默认 4)
#   -LogLevel <string>  - 日志级别 (默认 INFO)
#   -NodeId <string>    - 节点标识 (默认 hostname)
# =============================================================================

param(
    [Parameter(Position=0)]
    [ValidateSet("gpu_high", "gpu_low", "cpu_high", "cpu_default", "all", "legacy")]
    [string]$QueueType = "all",
    
    [int]$Concurrency = 4,
    [string]$LogLevel = "INFO",
    [string]$NodeId = $env:COMPUTERNAME
)

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location "$ScriptDir\.."

switch ($QueueType) {
    "gpu_high" {
        $Queues = "gpu_high"
        $WorkerName = "worker-gpu-high-$NodeId"
    }
    "gpu_low" {
        $Queues = "gpu_low"
        $WorkerName = "worker-gpu-low-$NodeId"
    }
    "cpu_high" {
        $Queues = "cpu_high"
        $WorkerName = "worker-cpu-high-$NodeId"
    }
    "cpu_default" {
        $Queues = "cpu_default"
        $WorkerName = "worker-cpu-default-$NodeId"
    }
    "all" {
        $Queues = "gpu_high,gpu_low,cpu_high,cpu_default"
        $WorkerName = "worker-all-$NodeId"
    }
    "legacy" {
        $env:CELERY_LEGACY_QUEUE = "1"
        $Queues = "randomness"
        $WorkerName = "worker-legacy-$NodeId"
    }
}

Write-Host "============================================"
Write-Host " Metacrypto Celery Worker"
Write-Host "============================================"
Write-Host " Node ID:      $NodeId"
Write-Host " Worker Name:  $WorkerName"
Write-Host " Queues:       $Queues"
Write-Host " Concurrency:  $Concurrency"
Write-Host " Log Level:    $LogLevel"
Write-Host "============================================"

$env:WORKER_NODE_ID = $NodeId

celery -A owl_admin.celery_app worker `
    --queues="$Queues" `
    --hostname="$WorkerName" `
    --concurrency=$Concurrency `
    --loglevel="$LogLevel" `
    --pool=solo
