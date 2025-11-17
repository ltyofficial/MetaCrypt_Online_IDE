<template>
  <div class="tasks">
    <div class="left">
      <button class="nav active">随机性测试任务</button>
      <button class="nav">回收站</button>
    </div>
    <div class="right">
      <div class="toolbar">
        <input class="search" placeholder="输入任务ID进行搜索" v-model="inputJobId" />
        <div class="btns">
          <button class="btn" @click="refresh">刷新</button>
          <button class="btn">导出</button>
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
    </div>
  </div>
</template>

<script>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { getRandomnessStatus, getRandomnessResult, getRandomnessTasks } from '../api/randomness'

export default {
  setup() {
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
        if (result.value && result.value.summary) {
          return result.value.summary.pass ? '成功' : '失败'
        }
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

    const fmt = (v) => {
      if (v === null || v === undefined || isNaN(v)) return '-'
      return Number(v).toFixed(6)
    }
    const barWidth = (p) => {
      if (p === null || p === undefined || isNaN(p)) return '0%'
      let w = Math.max(0, Math.min(1, Number(p)))
      return (w * 100).toFixed(1) + '%'
    }
    const barColor = (p) => {
      if (p === null || p === undefined || isNaN(p)) return '#334155'
      const val = Number(p)
      return val < 0.01 ? '#ef4444' : '#22c55e'
    }

    const tick = async () => {
      if (!jobId.value) return
      try {
        const s = await getRandomnessStatus(jobId.value)
        if (s && s.code === 200 && s.data) {
          status.value = s.data.status
          if (status.value === 'done') {
            const r = await getRandomnessResult(jobId.value)
            if (r && r.code === 200 && r.data) {
              result.value = r.data
            }
          }
        }
      } catch (e) {
        status.value = 'error'
      }
    }

    const loadTasks = async () => {
      try {
        const resp = await getRandomnessTasks()
        if (resp && resp.code === 200) {
          tasks.value = Array.isArray(resp.data) ? resp.data : []
        }
      } catch (e) {
        // ignore
      }
    }

    const refresh = async () => {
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

    const statusCellClass = (raw) => {
      return {
        running: raw === 'running',
        done: raw === 'success',
        error: raw === 'fail'
      }
    }

    const viewResult = async (jid) => {
      jobId.value = jid
      localStorage.setItem('randomness-job-id', jid)
      result.value = null
      await tick()
    }

    onMounted(() => {
      loadTasks()
      if (jobId.value) {
        tick()
        timer = setInterval(() => { tick(); loadTasks() }, 2000)
      } else {
        timer = setInterval(loadTasks, 2000)
      }
    })
    onUnmounted(() => { if (timer) clearInterval(timer) })

    return { jobId, inputJobId, statusText, statusClass, result, fmt, barWidth, barColor, refresh, passRateText, tasks, filteredTasks, statusCellClass, viewResult }
  }
}
</script>

<style scoped>
.tasks { display:grid; grid-template-columns: 280px 1fr; gap:16px; height:100%; }
.left { display:flex; flex-direction:column; gap:12px; padding:8px; border:1px solid #182243; border-radius:12px; }
.nav { height:40px; border-radius:8px; background:#1e2a4a; border:none; color:#cfe3ff; cursor:pointer; }
.nav.active { background:#3752a6; }
.right { display:flex; flex-direction:column; gap:12px; }
.toolbar { display:flex; align-items:center; justify-content:space-between; }
.search { height:36px; width:320px; border-radius:8px; border:1px solid #334155; background:#0b1220; color:#cfe3ff; padding:0 12px; }
.btns { display:flex; gap:8px; }
.btn { height:36px; border-radius:8px; background:#1e2a4a; border:none; color:#cfe3ff; cursor:pointer; }
.panel { border:1px solid #182243; border-radius:12px; padding:12px; display:flex; flex-direction:column; gap:12px; }
.panel-header { display:flex; justify-content:space-between; align-items:center; }
.panel-header .title { font-weight:600; color:#cfe3ff; }
.panel-header .status { padding:4px 10px; border-radius:999px; font-size:12px; }
.panel-header .status.running { background:#1e2a4a; color:#cfe3ff; }
.panel-header .status.done { background:#14532d; color:#86efac; }
.panel-header .status.error { background:#4c0519; color:#fecdd3; }
.summary { display:grid; grid-template-columns: repeat(3, 1fr); gap:10px; }
.summary .item { display:flex; align-items:center; justify-content:space-between; background:#0b1220; border:1px solid #182243; border-radius:10px; padding:8px 12px; color:#9fb7d9; }
.summary .item b { color:#cfe3ff; }
.summary .item b.pass { color:#86efac; }
.summary .item b.fail { color:#fca5a5; }
.rtable { border:1px solid #182243; border-radius:12px; overflow:hidden; }
.rhead { display:grid; grid-template-columns: 1.6fr .8fr .8fr 1.2fr; background:#142138; padding:10px; }
.rbody { display:flex; flex-direction:column; }
.rrow { display:grid; grid-template-columns: 1.6fr .8fr .8fr 1.2fr; padding:10px; border-top:1px solid #182243; align-items:center; }
.tname { color:#cfe3ff; }
.tval { color:#9fb7d9; }
.chart { height:18px; background:#0b1220; border:1px solid #334155; border-radius:9px; overflow:hidden; }
.bar { height:100%; }
.table { border:1px solid #182243; border-radius:12px; overflow:hidden; }
.thead { display:grid; grid-template-columns: 1.2fr 1.2fr .8fr 1fr .8fr; background:#142138; padding:10px; }
.tbody { display:flex; flex-direction:column; }
.trow { display:grid; grid-template-columns: 1.2fr 1.2fr .8fr 1fr .8fr; padding:10px; border-top:1px solid #182243; align-items:center; }
.cell { color:#cfe3ff; }
.nodata { padding:20px; text-align:center; color:#9fb7d9; }
.tbody .btn { height:28px; border-radius:6px; background:#1e2a4a; border:none; color:#cfe3ff; cursor:pointer; padding:0 10px; }
.tbody .running { background:#1e2a4a; color:#cfe3ff; padding:4px 10px; border-radius:999px; font-size:12px; text-align:center; }
.tbody .done { background:#14532d; color:#86efac; padding:4px 10px; border-radius:999px; font-size:12px; text-align:center; }
.tbody .error { background:#4c0519; color:#fecdd3; padding:4px 10px; border-radius:999px; font-size:12px; text-align:center; }
@media (max-width: 1024px) {
  .tasks { grid-template-columns: 220px 1fr; }
}
@media (max-width: 768px) {
  .tasks { grid-template-columns: 1fr; }
  .left { flex-direction:row; }
}
</style>