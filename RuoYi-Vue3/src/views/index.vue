<template>
  <div class="landing">
    <div class="hero">
      <div class="hero-left">
        <div class="hero-greet">嗨，欢迎回来</div>
        <div class="hero-sub">快速进入编排、查看任务动态，文档稍后开放</div>
      </div>
      <div class="hero-cards">
        <div class="goto-card goto-composer" @click="goComposer">
          <div class="goto-title">Go to</div>
          <div class="goto-name">Composer</div>
        </div>
        <div class="goto-card goto-docs disabled" @click="goDocs">
          <div class="goto-title">Go to</div>
          <div class="goto-name">Docs</div>
          <div class="goto-tip">敬请期待</div>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-header">
        <div>
          <div class="panel-title">最新动态</div>
          <div class="panel-sub">取自任务列表，保持更新</div>
        </div>
        <button class="link-btn" @click="goTasks">查看全部</button>
      </div>
      <div class="task-table">
        <div class="task-head">
          <span>状态</span>
          <span>任务名称</span>
          <span>任务ID</span>
          <span>时间</span>
          <span>操作</span>
        </div>
        <div v-if="loading" class="task-empty">加载中...</div>
        <div v-else>
          <div v-if="!latestTasks.length" class="task-empty">暂无任务</div>
          <div v-else>
            <div class="task-row" v-for="t in latestTasks" :key="t.jobId">
              <span class="status-cell"><span :class="['status-chip', statusClass(t.rawStatus || t.status)]">{{ statusText(t.rawStatus || t.status) }}</span></span>
              <span class="name-cell" :title="t.name">{{ t.name || '未命名任务' }}</span>
              <span class="id-cell" :title="t.jobId">{{ formatJobId(t.jobId) }}</span>
              <span class="time-cell">{{ formatTime(t.timestamp) }}</span>
              <span class="op-cell"><button class="mini-btn" @click="openTask(t)">查看</button></span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { getRandomnessTasks } from '@/api/blockly/randomness'

const router = useRouter()
const tasks = ref([])
const loading = ref(false)

const latestTasks = computed(() => {
  const arr = Array.isArray(tasks.value) ? tasks.value : []
  return arr.slice(0, 6)
})

function statusText(raw) {
  const v = String(raw || '').toLowerCase()
  if (v === 'success' || v === 'done') return '成功'
  if (v === 'fail' || v === 'error') return '失败'
  if (v === 'running') return '进行中'
  return '未完成'
}

function statusClass(raw) {
  const v = String(raw || '').toLowerCase()
  if (v === 'success' || v === 'done') return 'chip-success'
  if (v === 'fail' || v === 'error') return 'chip-fail'
  if (v === 'running') return 'chip-running'
  return 'chip-pending'
}

function formatJobId(id) {
  if (!id) return '-'
  const s = String(id)
  if (s.length <= 14) return s
  return `${s.slice(0, 8)}…${s.slice(-6)}`
}

function formatTime(ts) {
  if (!ts) return '-'
  const d = new Date(ts)
  if (Number.isNaN(d.getTime())) return String(ts)
  return d.toLocaleString('zh-CN', { hour12: false, timeZone: 'Asia/Shanghai' })
}

async function fetchTasks() {
  loading.value = true
  try {
    const resp = await getRandomnessTasks()
    if (resp && resp.code === 200) {
      const arr = Array.isArray(resp.data) ? resp.data : []
      tasks.value = arr.map(x => ({
        name: x.name || '未命名任务',
        jobId: x.jobId || x.id || '',
        status: x.status || x.rawStatus || 'running',
        rawStatus: x.rawStatus || x.status || 'running',
        timestamp: x.timestamp || x.createdAt || ''
      }))
    }
  } catch {}
  loading.value = false
}

function goComposer() { router.push('/blockly') }
function goDocs() { ElMessage.info('文档编写中，敬请期待') }
function goTasks() { router.push('/tasks/index') }
function openTask() { router.push('/tasks/index') }

onMounted(fetchTasks)
</script>

<style scoped>
.landing {
  padding: 18px 20px 28px;
  background: var(--el-bg-color-page);
  color: var(--el-text-color-primary);
  min-height: calc(100vh - 120px);
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.hero {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 18px;
  align-items: stretch;
}
.hero-left {
  background: linear-gradient(135deg, var(--el-color-primary) 0%, var(--el-color-primary-light-3) 100%);
  border-radius: 18px;
  padding: 22px 24px;
  box-shadow: 0 14px 45px rgba(0, 0, 0, 0.12);
  color: var(--el-color-white);
}
.hero-greet { font-size: 26px; font-weight: 700; }
.hero-sub { margin-top: 8px; opacity: 0.92; }
.hero-cards { display: grid; grid-template-columns: repeat(2, 200px); gap: 14px; }
.goto-card {
  border-radius: 18px;
  padding: 18px;
  background: var(--el-bg-color);
  color: var(--el-text-color-primary);
  cursor: pointer;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.08);
  transition: transform .15s ease, box-shadow .15s ease, opacity .15s ease;
}
.goto-card:hover { transform: translateY(-4px); box-shadow: 0 16px 32px rgba(0,0,0,0.14); }
.goto-card.disabled { cursor: not-allowed; opacity: 0.7; }
.goto-title { font-size: 14px; opacity: 0.8; }
.goto-name { font-size: 22px; font-weight: 700; margin-top: 6px; }
.goto-tip { margin-top: 8px; font-size: 13px; color: var(--el-text-color-secondary); }
.goto-composer { background: linear-gradient(135deg, var(--el-color-warning) 0%, var(--el-color-warning-light-3) 100%); color: #111827; }
.goto-docs { background: linear-gradient(135deg, var(--el-color-info) 0%, var(--el-color-info-light-3) 100%); color: #0f172a; }

.panel {
  background: var(--el-bg-color);
  border-radius: 18px;
  padding: 18px 20px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.08);
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.panel-header { display: flex; align-items: center; justify-content: space-between; }
.panel-title { font-size: 20px; font-weight: 700; color: var(--el-text-color-primary); }
.panel-sub { font-size: 13px; color: var(--el-text-color-secondary); margin-top: 4px; }
.link-btn {
  border: 1px solid var(--el-color-primary);
  background: transparent;
  color: var(--el-color-primary);
  padding: 8px 14px;
  border-radius: 12px;
  cursor: pointer;
  transition: background .15s ease, color .15s ease;
}
.link-btn:hover { background: var(--el-color-primary-light-9); color: var(--el-color-primary); }

.task-table { border: 1px solid var(--el-border-color); border-radius: 14px; overflow: hidden; background: var(--el-fill-color-blank); }
.task-head, .task-row { display: grid; grid-template-columns: 120px 1fr 260px 180px 120px; align-items: center; }
.task-head { padding: 12px 16px; background: var(--el-fill-color-light); color: var(--el-text-color-regular); font-weight: 600; font-size: 14px; }
.task-row { padding: 12px 16px; border-top: 1px solid var(--el-border-color-lighter); color: var(--el-text-color-primary); }
.task-row:hover { background: var(--el-fill-color-lighter); }
.status-cell { display: flex; align-items: center; }
.name-cell { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.id-cell { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace; color: var(--el-text-color-secondary); }
.time-cell { color: var(--el-text-color-secondary); }
.op-cell { display: flex; justify-content: flex-start; }
.task-empty { padding: 16px; text-align: center; color: var(--el-text-color-secondary); }

.status-chip { display: inline-flex; align-items: center; justify-content: center; padding: 6px 12px; border-radius: 999px; font-size: 13px; font-weight: 600; min-width: 78px; }
.chip-success { background: var(--el-color-success-light-9); color: var(--el-color-success); }
.chip-fail { background: var(--el-color-danger-light-9); color: var(--el-color-danger); }
.chip-running { background: var(--el-color-primary-light-9); color: var(--el-color-primary); }
.chip-pending { background: var(--el-fill-color); color: var(--el-text-color-secondary); }

.mini-btn {
  padding: 6px 12px;
  border-radius: 10px;
  border: none;
  background: linear-gradient(135deg, var(--el-color-success) 0%, var(--el-color-success-light-3) 100%);
  color: var(--el-color-white);
  cursor: pointer;
  font-weight: 600;
  transition: transform .12s ease, box-shadow .12s ease;
}
.mini-btn:hover { transform: translateY(-2px); box-shadow: 0 6px 14px rgba(0,0,0,0.12); }

@media (max-width: 1100px) {
  .hero { grid-template-columns: 1fr; }
  .hero-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .task-head, .task-row { grid-template-columns: 120px 1fr 200px 160px 100px; }
}

@media (max-width: 800px) {
  .task-head, .task-row { grid-template-columns: 100px 1fr 160px 140px 90px; font-size: 13px; }
  .landing { padding: 14px; }
}
</style>