<template>
  <div class="page">
  <div class="tasks">
    <div class="left">
      <button class="nav active">随机性测试任务</button>
      <button class="nav" disabled>回收站</button>
    </div>
    <div class="right">
      <div class="toolbar">
        <input class="search" placeholder="输入任务ID进行搜索" v-model="inputJobId" />
        <div class="btns">
          <button class="btn" @click="refresh">刷新</button>
        </div>
      </div>

      <div class="table">
        <div class="thead">
          <span>任务ID</span><span>任务名称</span><span>状态</span><span>测试时间戳</span><span>操作</span>
        </div>
        <div class="tbody">
          <div class="trow" v-for="t in filteredTasks" :key="t.jobId">
            <span class="cell">{{ t.jobId }}</span>
            <span class="cell">{{ t.name }}</span>
            <span class="cell" :class="statusCellClass(t.rawStatus)">{{ t.status }}</span>
            <span class="cell">{{ t.timestamp || '-' }}</span>
            <span class="cell">
              <button class="btn" @click="viewResult(t.jobId)">查看结果</button>
            </span>
          </div>
          <div class="nodata" v-if="!filteredTasks.length">No Data</div>
        </div>
      </div>

      <div class="panel" v-if="jobId">
        <div class="panel-header">
          <div class="title">任务 {{ jobId }}</div>
          <div class="status" :class="statusClass">{{ statusText }}</div>
        </div>
        <div v-if="result" class="summary">
          <div class="item"><span>总体通过</span><b :class="result.summary?.pass ? 'pass' : 'fail'">{{ result.summary?.pass ? '是' : '否' }}</b></div>
          <div class="item"><span>通过率</span><b>{{ passRateText }}</b></div>
          <div class="item"><span>样本数</span><b>{{ result.summary?.samples ?? '-' }}</b></div>
        </div>
      </div>
    </div>
  </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { getRandomnessStatus, getRandomnessResult, getRandomnessTasks } from '@/api/blockly/randomness'

const jobId = ref(localStorage.getItem('randomness-job-id') || '')
const inputJobId = ref(jobId.value)
const status = ref('')
const result = ref(null)
const tasks = ref([])
let timer = null

const statusText = computed(() => {
  if (!jobId.value) return '无任务'
  if (status.value === 'running') return '未完成'
  if (status.value === 'done') {
    if (result.value && result.value.summary) return result.value.summary.pass ? '成功' : '失败'
    return '已完成'
  }
  if (status.value === 'error') return '失败'
  return '未完成'
})
const statusClass = computed(() => {
  return {
    running: status.value === 'running',
    done: status.value === 'done' && result.value && result.value.summary && result.value.summary.pass,
    error: status.value === 'error' || (status.value === 'done' && result.value && result.value.summary && !result.value.summary.pass)
  }
})

const passRateText = computed(() => {
  if (!result.value || !result.value.summary) return '-'
  const v = result.value.summary.passRate
  if (v === null || v === undefined || isNaN(v)) return '-'
  return (Number(v) * 100).toFixed(2) + '%'
})

async function tick() {
  if (!jobId.value) return
  try {
    const s = await getRandomnessStatus(jobId.value)
    if (s && s.code === 200 && s.data) {
      status.value = s.data.status
      if (status.value === 'done') {
        const r = await getRandomnessResult(jobId.value)
        if (r && r.code === 200 && r.data) result.value = r.data
      }
    }
  } catch { status.value = 'error' }
}

async function loadTasks() {
  try {
    const resp = await getRandomnessTasks()
    if (resp && resp.code === 200) tasks.value = Array.isArray(resp.data) ? resp.data : []
  } catch {}
}

async function refresh() {
  if (inputJobId.value && inputJobId.value !== jobId.value) {
    jobId.value = inputJobId.value
    localStorage.setItem('randomness-job-id', jobId.value)
    result.value = null
  }
  await Promise.all([tick(), loadTasks()])
}

const filteredTasks = computed(() => {
  if (!tasks.value || !tasks.value.length) return []
  const q = (inputJobId.value || '').trim()
  if (!q) return tasks.value
  return tasks.value.filter(x => (x.jobId || '').includes(q))
})

function statusCellClass(raw) {
  return { running: raw === 'running', done: raw === 'success', error: raw === 'fail' }
}

async function viewResult(jid) {
  jobId.value = jid
  localStorage.setItem('randomness-job-id', jid)
  result.value = null
  await tick()
}

onMounted(() => {
  loadTasks()
  if (jobId.value) {
    tick(); timer = setInterval(() => { tick(); loadTasks() }, 2000)
  } else {
    timer = setInterval(loadTasks, 2000)
  }
})
onUnmounted(() => { if (timer) clearInterval(timer) })
</script>

<style scoped>
.page { padding: 16px 24px; }
.tasks { display:grid; grid-template-columns: 280px 1fr; gap:16px; height:100%; }
.left { display:flex; flex-direction:column; gap:12px; padding:8px; border:1px solid #ebeef5; border-radius:12px; }
.nav { height:40px; border-radius:8px; background:#1e2a4a; border:none; color:#fff; cursor:pointer; }
.nav.active { background:#3752a6; }
.right { display:flex; flex-direction:column; gap:12px; }
.toolbar { display:flex; align-items:center; justify-content:space-between; }
.search { height:36px; width:320px; border-radius:8px; border:1px solid #dcdfe6; background:#fff; color:#303133; padding:0 12px; }
.btns { display:flex; gap:8px; }
.btn { height:36px; border-radius:8px; background:#1e2a4a; border:none; color:#fff; cursor:pointer; }
.panel { border:1px solid #ebeef5; border-radius:12px; padding:12px; display:flex; flex-direction:column; gap:12px; }
.panel-header { display:flex; justify-content:space-between; align-items:center; }
.panel-header .title { font-weight:600; color:#303133; }
.panel-header .status { padding:4px 10px; border-radius:999px; font-size:12px; }
.panel-header .status.running { background:#1e2a4a; color:#fff; }
.panel-header .status.done { background:#14532d; color:#86efac; }
.panel-header .status.error { background:#4c0519; color:#fecdd3; }
.table { border:1px solid #ebeef5; border-radius:12px; overflow:hidden; }
.thead { display:grid; grid-template-columns: 1.2fr 1.2fr .8fr 1fr .8fr; background:#f5f7fa; padding:10px; }
.tbody { display:flex; flex-direction:column; }
.trow { display:grid; grid-template-columns: 1.2fr 1.2fr .8fr 1fr .8fr; padding:10px; border-top:1px solid #ebeef5; align-items:center; }
.cell { color:#303133; }
.nodata { padding:20px; text-align:center; color:#909399; }
.tbody .btn { height:28px; border-radius:6px; background:#1e2a4a; border:none; color:#fff; cursor:pointer; padding:0 10px; }
.tbody .running { background:#1e2a4a; color:#fff; padding:4px 10px; border-radius:999px; font-size:12px; text-align:center; }
.tbody .done { background:#14532d; color:#86efac; padding:4px 10px; border-radius:999px; font-size:12px; text-align:center; }
.tbody .error { background:#4c0519; color:#fecdd3; padding:4px 10px; border-radius:999px; font-size:12px; text-align:center; }
@media (max-width: 1024px) { .tasks { grid-template-columns: 220px 1fr; } }
@media (max-width: 768px) { .tasks { grid-template-columns: 1fr; } .left { flex-direction:row; } }
</style>
