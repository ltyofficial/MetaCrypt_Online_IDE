<template>
  <div class="page">
  <div class="tasks">
    <div class="left">
      <button class="nav" :class="{ active: selectedTab === 'randomness' }" @click="selectedTab='randomness'">随机性测试任务</button>
      <button class="nav" :class="{ active: selectedTab === 'analysis' }" @click="selectedTab='analysis'">密码算法自动化分析</button>
    </div>
    <div class="right">
      <div v-if="selectedTab === 'randomness'">
      <div class="toolbar">
        <input class="search" placeholder="输入任务名称或ID进行搜索" v-model="inputJobId" />
        <div class="btns">
          <button class="btn" @click="refresh">刷新</button>
        </div>
      </div>

      <div class="table">
        <div class="thead">
          <span>任务名称</span><span>任务ID</span><span>状态</span><span>测试时间戳</span><span>操作</span>
        </div>
        <div class="tbody">
          <div class="trow" v-for="t in filteredTasks" :key="t.jobId">
            <span class="cell">{{ t.name || '未命名任务' }}</span>
            <span class="cell id" :title="t.jobId">{{ formatJobId(t.jobId) }}</span>
            <span class="cell status"><span class="status-chip" :class="statusCellClass(t.rawStatus)">{{ t.status }}</span></span>
            <span class="cell time">{{ formatCNTime(t.timestamp) }}</span>
            <span class="cell">
              <button class="btn" @click="viewResult(t.jobId)">查看结果</button>
              <button class="btn danger" style="margin-left:8px" @click="removeTask(t.jobId)">删除</button>
            </span>
          </div>
          <div class="nodata" v-if="!filteredTasks.length">No Data</div>
        </div>
      </div>

      <div v-if="showDialog" class="dialog-mask" @click.self="closeDialog">
        <div class="dialog">
          <div class="dialog-header">
            <div class="title">任务 {{ jobId }}</div>
            <button class="btn" @click="closeDialog">关闭</button>
          </div>
          <div class="dialog-body">
            <div class="summary-row">
              <div class="sum"><span>状态</span><span class="status-chip" :class="statusClass">{{ statusText }}</span></div>
              <div class="sum"><span>总体通过</span><b :class="result?.summary?.pass ? 'pass' : 'fail'">{{ result?.summary?.pass ? '是' : '否' }}</b></div>
              <div class="sum"><span>通过率</span><b>{{ passRateText }}</b></div>
              <div class="sum"><span>样本数</span><b>{{ samplesText }}</b></div>
            </div>
            <div class="meta">
              <div><span>适配器</span><b>{{ result?.adapter ?? '-' }}</b></div>
              <div><span>计算方式</span><b>{{ methodText }}</b></div>
              <div v-if="timingsText"><span>LC-PLT耗时(ms)</span><b>{{ timingsText }}</b></div>
              <div><span>原语</span><b>{{ result?.primitive ?? '-' }}</b></div>
              <div><span>位数</span><b>{{ result?.nBits ?? '-' }}</b></div>
              <div><span>序列数</span><b>{{ result?.mSeq ?? '-' }}</b></div>
              <div v-if="metaErrorVisible"><span>失败原因</span><b :title="currentError">{{ formatError(currentError) }}</b></div>
            </div>
            <div v-if="chartVisible" class="chart-panel">
              <div class="section-title">测试结果</div>
              <div ref="chartRef" class="chart"></div>
            </div>
            <div v-if="insufficientSectionVisible" class="insuff-panel">
              <div class="section-title">随机性不足（未通过项）</div>
              <div class="fail-list">
                <div class="fail-row" v-for="t in failedTests" :key="t.name">
                  <span class="tname" :title="t.name">{{ t.name }}</span>
                  <span class="pval">p={{ formatP(t.p) }}</span>
                </div>
                <div v-if="!failedTests.length" class="fail-empty">无未通过项</div>
              </div>
            </div>
            <div v-if="errorSectionVisible" class="error-panel">
              <div class="error-section">
                <div class="section-title">失败原因</div>
                <p class="error-paragraph">{{ currentErrorObj.userMessage || '测试未通过但无异常详情' }}</p>
              </div>
              <div class="error-section">
                <div class="section-title">错误代码</div>
                <p class="error-paragraph">{{ formatCodeStage(currentErrorObj.techCode, currentErrorObj.techStage) }}</p>
              </div>
              <div class="error-section">
                <div class="section-title">可能的原因分析</div>
                <p class="error-paragraph">{{ currentErrorObj.techMessage || '-' }}</p>
              </div>
              <div v-if="currentErrorObj.techStack" class="error-section">
                <div class="section-title">技术详情（堆栈）</div>
                <div class="error-stack"><pre>{{ currentErrorObj.techStack }}</pre></div>
                <div class="error-actions">
                  <button class="btn" @click="copyToClipboard(currentErrorObj.techStack)">复制堆栈</button>
                </div>
              </div>
              <div v-if="hasErrorMeta" class="error-section">
                <div class="section-title">上下文信息</div>
                <div class="error-meta">
                  <div v-if="currentErrorObj.meta?.adapter"><span>适配器</span><b>{{ currentErrorObj.meta.adapter }}</b></div>
                  <div v-if="currentErrorObj.meta?.primitive"><span>原语</span><b>{{ currentErrorObj.meta.primitive }}</b></div>
                  <div v-if="currentErrorObj.meta?.seedHex"><span>种子</span><b>{{ currentErrorObj.meta.seedHex }}</b></div>
                  <div v-if="currentErrorObj.meta?.tmpdir"><span>临时目录</span><b>{{ currentErrorObj.meta.tmpdir }}</b></div>
                  <div v-if="currentErrorObj.meta?.csv"><span>报告文件</span><b>{{ currentErrorObj.meta.csv }}</b></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      </div>
      <div v-else class="placeholder">
        <div class="placeholder-card">
          <div class="ph-title">功能暂未开发</div>
          <p class="ph-desc">该功能暂未开发，敬请期待。</p>
        </div>
      </div>
    </div>
  </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { getRandomnessStatus, getRandomnessResult, getRandomnessTasks, deleteRandomnessTask } from '@/api/blockly/randomness'
import * as echarts from 'echarts'

const selectedTab = ref('randomness')
const jobId = ref(localStorage.getItem('randomness-job-id') || '')
const inputJobId = ref('')
const status = ref('')
const result = ref(null)
const tasks = ref([])
let timer = null
const showDialog = ref(false)
const jobStartedAt = ref(localStorage.getItem('randomness-job-started-at') || '')
const currentError = ref('')
const errorFilter = ref('')
const currentErrorObj = computed(() => normalizeError(currentError.value))
const hasErrorMeta = computed(() => !!(currentErrorObj.value.meta && Object.keys(currentErrorObj.value.meta).length))
const errorSectionVisible = computed(() => statusText.value === '失败')
const metaErrorVisible = computed(() => statusText.value !== '成功' && !!currentError.value)
const insufficientSectionVisible = computed(() => !!(result.value && result.value.summary && result.value.summary.pass === false))
const chartVisible = computed(() => !!(result.value && result.value.summary && result.value.summary.pass === true && Array.isArray(result.value.tests) && result.value.tests.length > 0))
const chartRef = ref(null)
let chartInst = null
const failedTests = computed(() => {
  const r = result.value
  if (!r || !Array.isArray(r.tests)) return []
  const alpha = (r.summary && r.summary.alpha) || 0.01
  return r.tests.filter(x => typeof x.p === 'number' && x.p < alpha)
})
// 回收站与删除功能移除

const statusText = computed(() => {
  if (!jobId.value) return '无任务'
  if (status.value === 'running') return '未完成'
  if (status.value === 'done') {
    const passed = !!(result.value && result.value.summary && result.value.summary.pass === true)
    const failed = !!(result.value && result.value.summary && result.value.summary.pass === false)
    if (passed) return '成功'
    if (failed || currentError.value) return '失败'
    return '成功'
  }
  if (status.value === 'error') return '失败'
  return '未完成'
})

const statusClass = computed(() => {
  if (statusText.value === '成功') return 'done'
  if (statusText.value === '失败') return 'error'
  return 'running'
})

const passRateText = computed(() => {
  const sr = result.value && result.value.summary
  if (!sr) return '-'
  const val = sr.passRate ?? sr.pass_rate ?? sr.pass_ratio
  if (typeof val === 'number') return (val * 100).toFixed(2) + '%'
  return '-'
})

const methodText = computed(() => {
  const r = result.value
  const sr = r && r.summary
  return (sr && (sr.method || sr.computeMethod)) || r?.method || r?.computeMethod || '-'
})

const samplesText = computed(() => {
  const r = result.value
  const sr = r && r.summary
  const v = sr?.samples ?? sr?.sampleCount ?? sr?.count ?? r?.samples ?? r?.sampleCount ?? r?.count
  return v !== undefined && v !== null ? v : '-'
})

const timingsText = computed(() => {
  const r = result.value
  const sr = r && r.summary
  const t = sr?.timings || r?.timings || sr?.lcpltTimings || r?.lcpltTimings
  if (!t) return ''
  // GPU LCPLT timings
  if (t.total_ms !== undefined || t.kernel_ms !== undefined || t.h2d_ms !== undefined || t.d2h_ms !== undefined) {
    const parts = []
    if (t.total_ms !== undefined) parts.push(`total ${t.total_ms}`)
    if (t.h2d_ms !== undefined) parts.push(`h2d ${t.h2d_ms}`)
    if (t.kernel_ms !== undefined) parts.push(`kernel ${t.kernel_ms}`)
    if (t.d2h_ms !== undefined) parts.push(`d2h ${t.d2h_ms}`)
    return parts.join(' / ')
  }
  const lc = typeof t.lc === 'number' ? t.lc : t.lc_ms
  const plt = typeof t.plt === 'number' ? t.plt : t.plt_ms
  const parts = []
  if (lc !== undefined && lc !== null) parts.push(`LC ${lc}`)
  if (plt !== undefined && plt !== null) parts.push(`PLT ${plt}`)
  return parts.join(' / ')
})

const filteredTasks = computed(() => {
  if (!inputJobId.value) return tasks.value
  const q = inputJobId.value.toLowerCase()
  return tasks.value.filter(t =>
    (t.name && t.name.toLowerCase().includes(q)) ||
    (t.jobId && String(t.jobId).toLowerCase().includes(q))
  )
})

function statusCellClass(raw) {
  return { running: raw === 'running', done: raw === 'success', error: raw === 'fail' }
}

function formatJobId(id) {
  if (!id) return '-'
  const s = String(id)
  if (s.length <= 12) return s
  return s.slice(0, 8) + '…' + s.slice(-6)
}

function formatCNTime(ts) {
  if (!ts) return '-'
  const d = new Date(ts)
  if (isNaN(d)) return String(ts)
  return d.toLocaleString('zh-CN', { hour12: false, timeZone: 'Asia/Shanghai' })
}

function formatError(e) {
  if (!e) return '-'
  const s = String(e)
  return s.length > 40 ? (s.slice(0, 36) + '…') : s
}
function formatP(v) { if (v === null || v === undefined || isNaN(v)) return '-' ; const n = Number(v); return n.toExponential(3) }

function normalizeError(raw) {
  const base = { userMessage: '', techCode: 'UNKNOWN', techStage: '', techMessage: '', techStack: '', meta: {} }
  if (!raw) return base
  if (typeof raw === 'string') {
    try {
      const j = JSON.parse(raw)
      return {
        userMessage: j.userMessage || '',
        techCode: j.techCode || 'UNKNOWN',
        techStage: j.techStage || '',
        techMessage: j.techMessage || '',
        techStack: j.techStack || '',
        meta: j.meta || {}
      }
    } catch {
      return { ...base, userMessage: raw, techMessage: raw }
    }
  }
  return base
}

function formatCodeStage(code, stage) {
  const c = (code || 'UNKNOWN').toString().toUpperCase()
  const s = (stage || '').toString()
  return s ? `[${c}@${s}]` : `[${c}]`
}

async function copyToClipboard(text) {
  try { await navigator.clipboard.writeText(String(text || '')) } catch {}
}

function parseTaskError(t) {
  const raw = t.error
  let code = 'UNKNOWN', stage = '', userMessage = '', techMessage = ''
  if (raw && typeof raw === 'string') {
    try {
      const j = JSON.parse(raw)
      code = j.techCode || code
      stage = j.techStage || ''
      userMessage = j.userMessage || ''
      techMessage = j.techMessage || ''
    } catch (_) {
      userMessage = raw
    }
  }
  return { ...t, errorCode: code, errorStage: stage, errorUserMessage: userMessage, errorTechMessage: techMessage }
}

function errorUserMessage(t) {
  return formatError(t.errorUserMessage || t.error)
}

function formatErrorTitle(t) {
  const c = t.errorCode || 'UNKNOWN'
  const s = t.errorStage || ''
  const m = t.errorTechMessage || ''
  const base = `[${c}${s ? '@' + s : ''}] ${m}`.trim()
  return base || (t.error || '-')
}

function errorChipClass(t) {
  const c = (t.errorCode || 'UNKNOWN').toUpperCase()
  if (c === 'PRIMITIVE_NOT_FOUND') return 'chip-orange'
  if (c === 'SEED_PARSE_ERROR') return 'chip-yellow'
  if (c === 'RDD_NOT_FOUND' || c === 'RDD_RUN_ERROR') return 'chip-purple'
  if (c === 'PARSE_PY_CODE' || c === 'DRBG_GENERATE_ERROR' || c === 'CSV_PARSE_ERROR' || c === 'DB_WRITE_ERROR' || c === 'UNKNOWN') return 'chip-red'
  return 'chip-red'
}

async function viewResult(jid) {
  jobId.value = jid
  localStorage.setItem('randomness-job-id', jid)
  result.value = null
  await tick()
  mergeCurrentTask()
  const t = tasks.value.find(x => x.jobId === jid)
  currentError.value = (t && t.error) || ''
  if (!result.value && t) {
    if (t.rawStatus === 'fail') status.value = 'error'
    else if (t.rawStatus === 'success') status.value = 'done'
  }
  showDialog.value = true
  await nextTick()
  if (chartVisible.value) renderChart()
}

async function refresh() {
  await loadTasks()
  await tick()
  mergeCurrentTask()
}

async function loadTasks() {
  try {
    const resp = await getRandomnessTasks()
    if (resp && resp.code === 200 && Array.isArray(resp.data)) {
      const list = resp.data.map(it => {
        const raw = it.rawStatus || it.status || ''
        const display = raw === 'success'
          ? '成功'
          : raw === 'fail'
            ? '失败'
            : raw === 'running'
              ? '未完成'
              : (it.statusText || it.statusDesc || it.status || '未完成')
        return {
          ...parseTaskError(it),
          status: display,
          rawStatus: raw || '',
          timestamp: it.timestamp || it.createTime || it.startTime || null,
          name: it.name || it.title || '任务'
        }
      })
      tasks.value = list
      // 如果当前 jobId 不在列表中，清理本地选择，避免无效轮询
      const exists = jobId.value && list.some(x => x.jobId === jobId.value)
      if (!exists) {
        jobId.value = ''
        status.value = ''
        result.value = null
        localStorage.removeItem('randomness-job-id')
      }
    }
  } catch (e) {
    console.error('loadTasks error', e)
  }
}

async function tick() {
  if (!jobId.value) return
  const found = tasks.value.find(x => x.jobId === jobId.value)
  if (!found) {
    status.value = ''
    result.value = null
    return
  }
  try {
    const statusResp = await getRandomnessStatus(jobId.value)
    let stat = (statusResp && statusResp.data && statusResp.data.status) || ''
    if (!stat) stat = found.rawStatus || ''
    if (!stat) { status.value = ''; return }
    if (stat === 'success') status.value = 'done'
    else if (stat === 'fail' || stat === 'error') status.value = 'error'
    else status.value = stat || 'running'

    if (!result.value && (status.value === 'done' || status.value === 'error')) {
      const res = await getRandomnessResult(jobId.value)
      if (res && res.code === 200 && res.data) {
        result.value = res.data || res.result || null
      }
    }
  } catch (e) {
    console.error('tick error', e)
  } finally {
    mergeCurrentTask()
  }
}

async function removeTask(jid) {
  try {
    const ok = confirm('确认删除该任务记录？此操作不可恢复')
    if (!ok) return
    const resp = await deleteRandomnessTask(jid)
    if (resp && resp.code === 200) {
      tasks.value = tasks.value.filter(x => x.jobId !== jid)
      if (jobId.value === jid) {
        jobId.value = ''
        result.value = null
        status.value = ''
        localStorage.removeItem('randomness-job-id')
      }
      alert('删除成功')
    } else {
      alert('删除失败')
    }
  } catch (e) {
    alert('删除失败')
  }
}

// 删除与回收站逻辑已移除

function closeDialog() { 
  showDialog.value = false 
  if (chartInst) { 
    window.removeEventListener('resize', resizeChart)
    chartInst.dispose(); chartInst = null 
  }
}

onMounted(async () => {
  await Promise.all([tick(), loadTasks()])
  mergeCurrentTask()
  timer = setInterval(() => { tick() }, 5000)
})
onUnmounted(() => {
  if (timer) { clearInterval(timer); timer = null }
  if (chartInst) {
    window.removeEventListener('resize', resizeChart)
    chartInst.dispose(); chartInst = null
  }
})

function mergeCurrentTask() {
  if (!jobId.value) return
  const idx = tasks.value.findIndex(x => x.jobId === jobId.value)
  const existing = idx !== -1 ? tasks.value[idx] : null
  const raw = (status.value === 'done')
    ? ((result.value && result.value.summary && result.value.summary.pass) ? 'success' : 'fail')
    : (status.value === 'running' ? 'running' : (existing && existing.rawStatus) || 'running')
  const display = (status.value === 'done')
    ? ((result.value && result.value.summary && result.value.summary.pass) ? '成功' : '失败')
    : (existing && existing.status) || statusText.value
  const name = (result.value && result.value.name) || (existing && existing.name) || '当前任务'
  const timestamp = (existing && existing.timestamp) || jobStartedAt.value || null
  const item = {
    jobId: jobId.value,
    name,
    status: display,
    rawStatus: raw,
    timestamp,
    sampleBits: result.value && result.value.sampleBits,
    adapter: result.value && result.value.adapter,
    primitive: result.value && result.value.primitive,
    seedHex: result.value && result.value.seedHex,
    nBits: result.value && result.value.nBits,
    mSeq: result.value && result.value.mSeq,
    error: existing && existing.error,
    errorCode: existing && existing.errorCode,
    errorStage: existing && existing.errorStage,
    errorUserMessage: existing && existing.errorUserMessage,
    errorTechMessage: existing && existing.errorTechMessage
  }
  if (idx === -1) {
    tasks.value = [item, ...tasks.value]
  } else {
    tasks.value = tasks.value.map(t => t.jobId === jobId.value ? { ...t, ...item } : t)
  }
}

function renderChart() {
  if (!chartRef.value) return
  const r = result.value
  const tests = Array.isArray(r?.tests) ? r.tests : []
  const names = tests.map(t => String(t.name || ''))
  const pVals = tests.map(t => (typeof t.p === 'number' ? t.p : null))
  const qVals = tests.map(t => (typeof t.q === 'number' ? t.q : null))
  const alpha = (r?.summary && typeof r.summary.alpha === 'number') ? r.summary.alpha : 0.01
  const palette = ['#2563eb','#10b981','#f59e0b','#ef4444','#8b5cf6','#06b6d4','#22c55e','#e11d48','#7c3aed','#0ea5e9','#14b8a6','#f97316','#65a30d','#a855f7','#dc2626','#059669','#d946ef','#f43f5e','#0891b2','#fcd34d']
  const getColor = (idx, dim) => {
    const base = palette[idx % palette.length]
    if (dim === 'q') return base
    return base
  }
  const h = Math.max(440, tests.length * 38)
  try { chartRef.value.style.height = h + 'px' } catch {}
  if (!chartInst) chartInst = echarts.init(chartRef.value)
  const option = {
    tooltip: { trigger: 'axis' },
    legend: { data: ['p值', 'q值'] },
    grid: { left: 240, right: 40, top: 24, bottom: 24 },
    xAxis: { type: 'value', min: 0, max: 1 },
    yAxis: { type: 'category', data: names, axisLabel: { interval: 0 }, axisTick: { alignWithLabel: true } },
    series: [
      { name: 'p值', type: 'bar', data: pVals.map((v, i) => ({ value: v, itemStyle: { color: getColor(i, 'p'), opacity: 0.9 } })), barWidth: 14, barCategoryGap: '45%', barGap: '40%' },
      { name: 'q值', type: 'bar', data: qVals.map((v, i) => ({ value: v, itemStyle: { color: getColor(i, 'q'), opacity: 0.6 } })), barWidth: 14, barCategoryGap: '45%', barGap: '40%' }
    ],
    graphic: [],
    axisPointer: { type: 'shadow' }
  }
  option.series[0].markLine = { symbol: 'none', lineStyle: { color: '#ef4444', type: 'dashed' }, data: [{ xAxis: alpha, name: 'alpha' }] }
  chartInst.setOption(option)
  window.addEventListener('resize', resizeChart)
}

function resizeChart() { if (chartInst) chartInst.resize() }
watch([showDialog, result], async ([sd, res]) => {
  if (!sd) return
  await nextTick()
  if (chartVisible.value) renderChart()
})
</script>

<style scoped>
.page { padding: 16px 24px; background: var(--el-bg-color-page); color: var(--el-text-color-primary); }
.tasks { display:grid; grid-template-columns: 280px 1fr; gap:16px; height:100%; }
.left { display:flex; flex-direction:column; gap:12px; padding:8px; border:1px solid var(--el-border-color); border-radius:12px; background: var(--el-bg-color); }
.nav { height:40px; border-radius:8px; background: var(--el-color-primary); border:none; color: var(--el-color-white); cursor:pointer; transition: opacity .12s ease; }
.nav.active { background: var(--el-color-primary-dark-2); }
.right { display:flex; flex-direction:column; gap:12px; }
.toolbar { display:flex; align-items:center; justify-content:space-between; }
.search { height:36px; width:320px; border-radius:8px; border:1px solid var(--el-border-color); background: var(--el-fill-color-blank); color: var(--el-text-color-primary); padding:0 12px; }
.btns { display:flex; gap:8px; }
.btn { height:36px; border-radius:8px; background: var(--el-color-primary); border:none; color: var(--el-color-white); cursor:pointer; padding:0 12px; transition: opacity .12s ease, transform .12s ease; }
.btn:hover { opacity:0.92; transform: translateY(-1px); }
.filter { height:36px; border-radius:8px; border:1px solid var(--el-border-color); background: var(--el-fill-color-blank); color: var(--el-text-color-primary); padding:0 8px; }
.btn.danger { background: var(--el-color-danger); }
.panel { border:1px solid var(--el-border-color); border-radius:12px; padding:12px; display:flex; flex-direction:column; gap:12px; background: var(--el-bg-color); box-shadow: 0 8px 22px rgba(0,0,0,0.04); }
.panel-header { display:flex; justify-content:space-between; align-items:center; }
.panel-header .title { font-weight:600; color: var(--el-text-color-primary); }
.panel-header .status { padding:4px 10px; border-radius:999px; font-size:12px; }
.panel-header .status.running { background: var(--el-color-primary-light-9); color: var(--el-color-primary); }
.panel-header .status.done { background: var(--el-color-success-light-9); color: var(--el-color-success); }
.panel-header .status.error { background: var(--el-color-danger-light-9); color: var(--el-color-danger); }
.table { border:1px solid var(--el-border-color); border-radius:12px; overflow:hidden; background: var(--el-fill-color-blank); }
.thead { display:grid; grid-template-columns: 1.2fr 1.2fr .8fr 1fr .8fr; background: var(--el-fill-color-light); padding:10px; color: var(--el-text-color-primary); }
.thead span { text-align:center; }
.tbody { display:flex; flex-direction:column; }
.trow { display:grid; grid-template-columns: 1.2fr 1.2fr .8fr 1fr .8fr; padding:10px; border-top:1px solid var(--el-border-color-lighter); align-items:center; color: var(--el-text-color-primary); }
.trow:hover { background: var(--el-fill-color-lighter); }
.cell.status { display:flex; justify-content:center; }
.cell { text-align:center; }
.nodata { padding:20px; text-align:center; color: var(--el-text-color-secondary); }
.tbody .btn { height:28px; border-radius:6px; background: var(--el-color-primary); border:none; color: var(--el-color-white); cursor:pointer; padding:0 10px; }
.tbody .btn.danger { background: var(--el-color-danger); }
.status-chip { display:inline-block; min-width:64px; text-align:center; padding:4px 10px; border-radius:999px; font-size:12px; }
.error-chip { display:inline-block; max-width:100%; padding:2px 8px; border-radius:999px; font-size:12px; color:#fff; }
.chip-orange { background: var(--el-color-warning); }
.chip-yellow { background: var(--el-color-warning-light-7); color: #333; }
.chip-purple { background: #7c3aed; }
.chip-red { background: var(--el-color-danger); }
.insuff-panel { background: var(--el-fill-color-light); border-radius:10px; padding:10px 12px; margin-top:12px; }
.fail-list { display:flex; flex-direction:column; gap:6px; }
.fail-row { display:flex; justify-content:space-between; align-items:center; background: var(--el-fill-color-blank); border-radius:8px; padding:6px 10px; border:1px solid var(--el-border-color-lighter); }
.fail-row .tname { max-width:60%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.fail-row .pval { font-family: ui-monospace, monospace; }
.fail-empty { color: var(--el-text-color-secondary); text-align:center; }

.error-panel { display:flex; flex-direction:column; gap:12px; margin-top:12px; }
.error-section { background: var(--el-fill-color-light); border-radius:10px; padding:10px 12px; border:1px solid var(--el-border-color-lighter); }
.section-title { font-weight:600; color: var(--el-text-color-primary); margin-bottom:6px; }
.error-paragraph { margin:0; line-height:1.6; color: var(--el-text-color-primary); word-break: break-word; white-space: pre-wrap; }
.error-stack { max-height:240px; overflow:auto; border:1px solid var(--el-border-color); border-radius:8px; background: var(--el-fill-color-blank); }
.error-stack pre { margin:0; padding:10px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace; font-size:12px; white-space: pre-wrap; word-break: break-word; }
.error-actions { display:flex; gap:8px; margin-top:8px; }
.error-meta { display:grid; grid-template-columns: repeat(2, 1fr); gap:8px; }
.error-meta div { display:flex; align-items:center; justify-content:space-between; background: var(--el-fill-color-blank); border-radius:8px; padding:6px 10px; border:1px solid var(--el-border-color-lighter); }
@media (max-width: 768px) { .error-stack { max-height:180px; } .error-meta { grid-template-columns: 1fr; } }
.running { background: var(--el-color-primary-light-9); color: var(--el-color-primary); }
.done { background: var(--el-color-success-light-9); color: var(--el-color-success); }
.error { background: var(--el-color-danger-light-9); color: var(--el-color-danger); }
.dialog-mask { position:fixed; inset:0; background:rgba(0,0,0,0.35); display:flex; align-items:center; justify-content:center; z-index:2000; }
.dialog { width:min(720px, 96vw); max-width:96vw; max-height:80vh; overflow:auto; background: var(--el-bg-color); border-radius:12px; border:1px solid var(--el-border-color); display:flex; flex-direction:column; box-shadow: 0 12px 36px rgba(0,0,0,0.12); }
.dialog-header { padding:12px 16px; border-bottom:1px solid var(--el-border-color-lighter); display:flex; align-items:center; justify-content:space-between; }
.dialog-body { padding:16px; display:flex; flex-direction:column; gap:16px; }
.summary-row { display:grid; grid-template-columns: repeat(4, 1fr); gap:12px; }
.summary-row .sum { display:flex; align-items:center; justify-content:space-between; background: var(--el-fill-color-light); border-radius:10px; padding:8px 12px; border:1px solid var(--el-border-color-lighter); }
.summary-row .pass { color: var(--el-color-success); }
.summary-row .fail { color: var(--el-color-danger); }
.status-chip { display:inline-block; min-width:64px; text-align:center; padding:4px 10px; border-radius:999px; font-size:12px; }
.meta { display:grid; grid-template-columns: repeat(2, 1fr); gap:12px; }
.meta div { display:flex; align-items:center; justify-content:space-between; background: var(--el-fill-color-blank); border-radius:10px; padding:8px 12px; border:1px solid var(--el-border-color-lighter); }
.chart-panel { background: var(--el-fill-color-light); border-radius:10px; padding:10px 12px; border:1px solid var(--el-border-color-lighter); }
.chart { width:100%; height:360px; }
.placeholder { display:flex; align-items:center; justify-content:center; height:100%; }
.placeholder-card { width:min(640px, 96%); border:1px solid var(--el-border-color); border-radius:12px; padding:24px; background: var(--el-bg-color); text-align:center; box-shadow: 0 10px 26px rgba(0,0,0,0.06); }
.ph-title { font-size:18px; font-weight:600; color: var(--el-text-color-primary); margin-bottom:6px; }
.ph-desc { color: var(--el-text-color-secondary); }
@media (max-width: 1024px) { .tasks { grid-template-columns: 220px 1fr; } }
@media (max-width: 768px) { .tasks { grid-template-columns: 1fr; } .left { flex-direction:row; } }
</style>
 
