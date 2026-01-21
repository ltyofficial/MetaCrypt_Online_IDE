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
            <!-- 任务基础信息卡片 -->
            <div class="task-info-card">
              <div class="info-row">
                <div class="info-item">
                  <span class="info-label">位数</span>
                  <span class="info-value">{{ formatBits(progressData?.nBits || result?.nBits) }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">序列数</span>
                  <span class="info-value">{{ progressData?.mSeq || result?.mSeq || '-' }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">目标队列</span>
                  <span class="info-value queue-badge" :class="queueBadgeClass">{{ queueDisplayName }}</span>
                </div>
              </div>
            </div>

            <!-- 实时进度面板（仅未完成任务显示） -->
            <div v-if="statusText === '未完成'" class="progress-panel">
              <div class="progress-header">
                <span class="progress-title">执行进度</span>
                <span class="progress-percent">{{ progressData?.progress || 0 }}%</span>
              </div>
              <div class="progress-bar-container">
                <div class="progress-bar" :style="{ width: (progressData?.progress || 0) + '%' }"></div>
              </div>
              <div class="pipeline-stages">
                <div 
                  v-for="stage in pipelineStages" 
                  :key="stage.id" 
                  class="stage-item"
                  :class="{ 
                    'completed': isStageCompleted(stage.id),
                    'current': isCurrentStage(stage.id),
                    'pending': !isStageCompleted(stage.id) && !isCurrentStage(stage.id)
                  }"
                >
                  <div class="stage-icon">
                    <span v-if="isStageCompleted(stage.id)">✓</span>
                    <span v-else-if="isCurrentStage(stage.id)" class="spinner"></span>
                    <span v-else>○</span>
                  </div>
                  <div class="stage-info">
                    <span class="stage-name">{{ stage.name }}</span>
                    <span v-if="getStageTime(stage.id)" class="stage-time">{{ getStageTime(stage.id) }}</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- 已完成任务：显示摘要和耗时 -->
            <div v-else class="summary-row">
              <div class="sum"><span>状态</span><span class="status-chip" :class="statusClass">{{ statusText }}</span></div>
              <div class="sum"><span>总体通过</span><b :class="result?.summary?.pass ? 'pass' : 'fail'">{{ result?.summary?.pass ? '是' : '否' }}</b></div>
              <div class="sum"><span>通过率</span><b>{{ passRateText }}</b></div>
            </div>
            
            <!-- 完成后的流水线耗时详情 -->
            <div v-if="statusText !== '未完成' && hasPipelineTimings" class="pipeline-timings-card">
              <div class="timings-header">
                <span class="timings-title">⏱️ 全流程耗时</span>
                <span class="total-time">{{ formatMs(pipelineTimings.total_task_ms) }}</span>
              </div>
              <div class="timings-grid">
                <div class="timing-row" v-if="pipelineTimings.generate_samples_ms">
                  <span class="timing-name">生成样本</span>
                  <span class="timing-bar-container">
                    <span class="timing-bar" :style="{ width: getTimingPercent('generate_samples_ms') + '%' }"></span>
                  </span>
                  <span class="timing-value">{{ formatMs(pipelineTimings.generate_samples_ms) }}</span>
                </div>
                <div class="timing-row" v-if="pipelineTimings.rddetector_ms">
                  <span class="timing-name">执行检测</span>
                  <span class="timing-bar-container">
                    <span class="timing-bar rddetector" :style="{ width: getTimingPercent('rddetector_ms') + '%' }"></span>
                  </span>
                  <span class="timing-value">{{ formatMs(pipelineTimings.rddetector_ms) }}</span>
                </div>
                <div class="timing-row" v-if="pipelineTimings.write_files_ms">
                  <span class="timing-name">写入文件</span>
                  <span class="timing-bar-container">
                    <span class="timing-bar" :style="{ width: getTimingPercent('write_files_ms') + '%' }"></span>
                  </span>
                  <span class="timing-value">{{ formatMs(pipelineTimings.write_files_ms) }}</span>
                </div>
                <div class="timing-row" v-if="pipelineTimings.parse_results_ms">
                  <span class="timing-name">解析结果</span>
                  <span class="timing-bar-container">
                    <span class="timing-bar" :style="{ width: getTimingPercent('parse_results_ms') + '%' }"></span>
                  </span>
                  <span class="timing-value">{{ formatMs(pipelineTimings.parse_results_ms) }}</span>
                </div>
              </div>
            </div>

            <!-- 样本生成加速卡片 (MCL CUDA Compiler) -->
            <div v-if="statusText !== '未完成' && hasGenerateTimings" class="generate-card">
              <div class="generate-card-header">
                <div class="generate-icon">🚀</div>
                <div class="generate-title">样本生成</div>
                <div class="header-right">
                  <!-- 加速比徽章 -->
                  <div v-if="generateTimings?.mode === 'gpu' && generateSpeedupRatio !== '-'" class="speedup-badge-wrapper">
                    <div class="speedup-badge generate-speedup">
                      <span class="speedup-label">加速比</span>
                      <span class="speedup-value">{{ generateSpeedupRatio }}×</span>
                    </div>
                    <div class="speedup-tooltip">
                      <div class="tooltip-row"><span>CPU 基准</span><b>~1 MB/s</b></div>
                      <div class="tooltip-row"><span>GPU 吞吐量</span><b>{{ generateTimings?.throughput_mbps?.toFixed(1) }} MB/s</b></div>
                      <div class="tooltip-divider"></div>
                      <div class="tooltip-note">MCL CUDA Compiler 动态编译加速</div>
                    </div>
                  </div>
                  <div class="gpu-method-badge" :class="generateModeBadgeClass" :title="generateTimings?.reason || ''">
                    {{ generateModeText }}
                  </div>
                </div>
              </div>
              <!-- 回退原因提示 -->
              <div v-if="generateTimings?.engine === 'cpu_fallback'" class="fallback-reason">
                <span class="fallback-icon">⚠️</span>
                <span class="fallback-text">{{ generateTimings?.reason }}</span>
              </div>
              <div class="generate-timings">
                <div class="timing-item" v-if="generateTimings?.total_ms !== undefined">
                  <div class="timing-label">生成耗时</div>
                  <div class="timing-value">{{ generateTimings.total_ms?.toFixed(1) }} <span class="timing-unit">ms</span></div>
                </div>
                <div class="timing-item highlight" v-if="generateTimings?.throughput_mbps !== undefined">
                  <div class="timing-label">吞吐量</div>
                  <div class="timing-value">{{ generateTimings.throughput_mbps?.toFixed(1) }} <span class="timing-unit">MB/s</span></div>
                </div>
                <div class="timing-item" v-if="result?.nBits">
                  <div class="timing-label">数据量</div>
                  <div class="timing-value">{{ formatBits(result.nBits * (result.mSeq || 1)) }} <span class="timing-unit">bits</span></div>
                </div>
                <div class="timing-item">
                  <div class="timing-label">序列数</div>
                  <div class="timing-value">{{ result?.mSeq || 1 }}</div>
                </div>
              </div>
            </div>

            <!-- GPU 计算信息卡片 -->
            <div v-if="statusText !== '未完成' && (methodText !== '-' || timingsText)" class="gpu-card">
              <div class="gpu-card-header">
                <div class="gpu-icon">⚡</div>
                <div class="gpu-title">计算引擎</div>
                <div class="header-right">
                  <!-- 加速比（带tooltip） -->
                  <div v-if="methodText === 'lcplt-gpu' && parsedTimings.total !== null" class="speedup-badge-wrapper">
                    <div class="speedup-badge">
                      <span class="speedup-label">加速比</span>
                      <span class="speedup-value">{{ speedupRatio }}×</span>
                    </div>
                    <div class="speedup-tooltip">
                      <div class="tooltip-row"><span>CPU 基准耗时</span><b>{{ cpuBaselineMs }} ms</b></div>
                      <div class="tooltip-row"><span>GPU 实际耗时</span><b>{{ parsedTimings.total }} ms</b></div>
                      <div class="tooltip-divider"></div>
                      <div class="tooltip-note">基于 Intel Core Ultra 7 155H + RTX 3050 4GB Laptop 测试</div>
                    </div>
                  </div>
                  <div class="gpu-method-badge" :class="methodText === 'lcplt-gpu' ? 'gpu-badge' : 'cpu-badge'">
                    {{ methodText === 'lcplt-gpu' ? 'GPU 加速' : methodText === 'lcplt-cpu' ? 'CPU' : methodText }}
                  </div>
                </div>
              </div>
              <div v-if="timingsText" class="gpu-timings">
                <div class="timing-item" v-if="parsedTimings.total !== null">
                  <div class="timing-label">GPU 总耗时</div>
                  <div class="timing-value">{{ parsedTimings.total }} <span class="timing-unit">ms</span></div>
                </div>
                <div class="timing-item" v-if="parsedTimings.h2d !== null">
                  <div class="timing-label">H2D 传输</div>
                  <div class="timing-value">{{ parsedTimings.h2d }} <span class="timing-unit">ms</span></div>
                </div>
                <div class="timing-item highlight" v-if="parsedTimings.kernel !== null">
                  <div class="timing-label">Kernel 计算</div>
                  <div class="timing-value">{{ parsedTimings.kernel }} <span class="timing-unit">ms</span></div>
                </div>
                <div class="timing-item" v-if="parsedTimings.d2h !== null">
                  <div class="timing-label">D2H 传输</div>
                  <div class="timing-value">{{ parsedTimings.d2h }} <span class="timing-unit">ms</span></div>
                </div>
              </div>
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
import { getRandomnessStatus, getRandomnessResult, getRandomnessTasks, deleteRandomnessTask, getRandomnessProgress } from '@/api/blockly/randomness'
import * as echarts from 'echarts'

const selectedTab = ref('randomness')
const jobId = ref(localStorage.getItem('randomness-job-id') || '')
const inputJobId = ref('')
const status = ref('')
const result = ref(null)
const tasks = ref([])
let timer = null
let progressTimer = null  // 进度轮询定时器
const showDialog = ref(false)
const jobStartedAt = ref(localStorage.getItem('randomness-job-started-at') || '')
const currentError = ref('')
const errorFilter = ref('')
const currentErrorObj = computed(() => normalizeError(currentError.value))
const hasErrorMeta = computed(() => !!(currentErrorObj.value.meta && Object.keys(currentErrorObj.value.meta).length))
// 只有真正的异常错误（有 techStack 或 techCode 不是 UNKNOWN/TEST_FAILED）才显示错误详情
const errorSectionVisible = computed(() => {
  if (statusText.value !== '失败') return false
  const err = currentErrorObj.value
  // 如果有堆栈信息，说明是真正的异常
  if (err.techStack) return true
  // 如果错误代码不是 UNKNOWN 或 TEST_FAILED，说明是真正的错误
  if (err.techCode && err.techCode !== 'UNKNOWN' && err.techCode !== 'TEST_FAILED') return true
  return false
})
const metaErrorVisible = computed(() => statusText.value !== '成功' && !!currentError.value)
const insufficientSectionVisible = computed(() => !!(result.value && result.value.summary && result.value.summary.pass === false))
// 修改：有测试结果就显示图表，无论通过与否
const chartVisible = computed(() => !!(result.value && result.value.summary && Array.isArray(result.value.tests) && result.value.tests.length > 0))
const chartRef = ref(null)
let chartInst = null
const failedTests = computed(() => {
  const r = result.value
  if (!r || !Array.isArray(r.tests)) return []
  const alpha = (r.summary && r.summary.alpha) || 0.01
  return r.tests.filter(x => typeof x.p === 'number' && x.p < alpha)
})

// ==================== 进度相关状态 ====================
const progressData = ref(null)
const pipelineStages = [
  { id: 'initializing', name: '初始化', progress: 0 },
  { id: 'preparing_seed', name: '准备参数', progress: 10 },
  { id: 'generating_samples', name: '生成样本', progress: 20 },
  { id: 'writing_samples', name: '写入文件', progress: 40 },
  { id: 'running_rddetector', name: '执行检测', progress: 50 },
  { id: 'parsing_results', name: '解析结果', progress: 80 },
  { id: 'saving_results', name: '保存结果', progress: 90 },
  { id: 'completed', name: '完成', progress: 100 },
]

// 队列显示名称
const queueDisplayName = computed(() => {
  const q = progressData.value?.targetQueue || result.value?.targetQueue
  const map = {
    'gpu_high': 'GPU 高优先级',
    'gpu_low': 'GPU 低优先级',
    'cpu_high': 'CPU 高优先级',
    'cpu_default': 'CPU 默认',
  }
  return map[q] || q || '-'
})

const queueBadgeClass = computed(() => {
  const q = progressData.value?.targetQueue || result.value?.targetQueue
  if (q?.startsWith('gpu')) return 'queue-gpu'
  if (q?.startsWith('cpu')) return 'queue-cpu'
  return ''
})

// 判断步骤状态
function isStageCompleted(stageId) {
  const currentStage = progressData.value?.currentStage
  if (!currentStage) return false
  const currentIdx = pipelineStages.findIndex(s => s.id === currentStage)
  const stageIdx = pipelineStages.findIndex(s => s.id === stageId)
  return stageIdx < currentIdx
}

function isCurrentStage(stageId) {
  return progressData.value?.currentStage === stageId
}

function getStageTime(stageId) {
  const timings = progressData.value?.timings || result.value?.pipelineTimings || {}
  const keyMap = {
    'initializing': 'parse_code_ms',
    'preparing_seed': 'prepare_seed_ms',
    'generating_samples': 'generate_samples_ms',
    'writing_samples': 'write_files_ms',
    'running_rddetector': 'rddetector_ms',
    'parsing_results': 'parse_results_ms',
  }
  const key = keyMap[stageId]
  if (key && timings[key] !== undefined) {
    return formatMs(timings[key])
  }
  return null
}

// pipelineTimings
const pipelineTimings = computed(() => {
  return result.value?.pipelineTimings || progressData.value?.timings || {}
})

const hasPipelineTimings = computed(() => {
  const t = pipelineTimings.value
  return t && (t.generate_samples_ms || t.rddetector_ms || t.total_task_ms)
})

function getTimingPercent(key) {
  const t = pipelineTimings.value
  const total = t.total_task_ms || 1
  const val = t[key] || 0
  return Math.min(100, (val / total) * 100)
}

function formatMs(ms) {
  if (ms === null || ms === undefined) return '-'
  if (ms >= 60000) return (ms / 60000).toFixed(1) + ' 分钟'
  if (ms >= 1000) return (ms / 1000).toFixed(1) + ' 秒'
  return ms.toFixed(0) + ' ms'
}

// 进度轮询
async function fetchProgress() {
  if (!jobId.value || statusText.value !== '未完成') return
  try {
    const resp = await getRandomnessProgress(jobId.value)
    if (resp && resp.code === 200 && resp.data) {
      progressData.value = resp.data
      // 如果任务完成，停止轮询并刷新结果
      if (resp.data.status === 'success' || resp.data.status === 'fail') {
        stopProgressPolling()
        await tick()
        mergeCurrentTask()
      }
    }
  } catch (e) {
    console.warn('Failed to fetch progress:', e)
  }
}

function startProgressPolling() {
  stopProgressPolling()
  fetchProgress()
  progressTimer = setInterval(fetchProgress, 2000)  // 每2秒轮询一次
}

function stopProgressPolling() {
  if (progressTimer) {
    clearInterval(progressTimer)
    progressTimer = null
  }
}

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

// ==================== 样本生成计时 ====================
const generateTimings = computed(() => {
  const r = result.value
  if (!r) return null
  // 优先从 generateTimings 字段获取
  const gt = r.generateTimings
  if (gt && (gt.total_ms !== undefined || gt.mode !== undefined)) {
    return gt
  }
  return null
})

const hasGenerateTimings = computed(() => {
  const gt = generateTimings.value
  return gt && (gt.total_ms !== undefined || gt.throughput_mbps !== undefined)
})

const generateModeText = computed(() => {
  const gt = generateTimings.value
  if (!gt) return '-'
  const mode = gt.mode
  const engine = gt.engine
  // 优先显示更具体的引擎信息
  if (engine === 'mcl_cuda') return 'GPU 加速'
  if (engine === 'cpu_fallback') return 'CPU (回退)'
  if (engine === 'cpu') return 'CPU'
  // 兼容旧格式
  if (mode === 'gpu') return 'GPU 加速'
  if (mode === 'cpu' || mode === 'raw') return 'CPU'
  if (mode === 'raw-fallback') return 'CPU (回退)'
  return mode || '-'
})

const generateModeBadgeClass = computed(() => {
  const gt = generateTimings.value
  if (!gt) return ''
  return gt.mode === 'gpu' ? 'gpu-badge' : 'cpu-badge'
})

// 样本生成加速比 - 由于没有确定的基准，暂不显示加速比
// 只有当后端提供了 cpu_baseline_ms 时才计算
const generateSpeedupRatio = computed(() => {
  const gt = generateTimings.value
  if (!gt) return '-'
  // 只有当后端提供了 CPU 基准时间时才计算加速比
  if (gt.cpu_baseline_ms && gt.gpu_time_ms) {
    const ratio = gt.cpu_baseline_ms / gt.gpu_time_ms
    return ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1)
  }
  return '-'
})

// CPU基准数据（根据实验测得，nBits -> CPU耗时ms）
// 基于 RTX 3050 4GB Laptop GPU 平台测试数据
const CPU_BASELINE_MAP = {
  1000000: 6385,    // 1M bits -> ~6.4s
  10000000: 63850,  // 10M bits -> ~64s (估算)
  100000000: 84746  // 100M bits -> ~85s
}

const cpuBaselineMs = computed(() => {
  const nBits = result.value?.nBits
  if (!nBits) return '-'
  // 查找最接近的基准
  const keys = Object.keys(CPU_BASELINE_MAP).map(Number).sort((a, b) => a - b)
  let baseline = CPU_BASELINE_MAP[nBits]
  if (baseline === undefined) {
    // 使用线性插值估算
    const closest = keys.reduce((prev, curr) => 
      Math.abs(curr - nBits) < Math.abs(prev - nBits) ? curr : prev
    )
    baseline = Math.round(CPU_BASELINE_MAP[closest] * (nBits / closest))
  }
  return baseline.toLocaleString()
})

const speedupRatio = computed(() => {
  const nBits = result.value?.nBits
  const gpuTime = parsedTimings.value?.total
  if (!nBits || !gpuTime || gpuTime === 0) return '-'
  
  const keys = Object.keys(CPU_BASELINE_MAP).map(Number).sort((a, b) => a - b)
  let cpuTime = CPU_BASELINE_MAP[nBits]
  if (cpuTime === undefined) {
    const closest = keys.reduce((prev, curr) => 
      Math.abs(curr - nBits) < Math.abs(prev - nBits) ? curr : prev
    )
    cpuTime = CPU_BASELINE_MAP[closest] * (nBits / closest)
  }
  
  const ratio = cpuTime / gpuTime
  return ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1)
})

function formatBits(n) {
  if (n === null || n === undefined) return '-'
  if (n >= 1e9) return (n / 1e9).toFixed(1) + ' G'
  if (n >= 1e6) return (n / 1e6).toFixed(1) + ' M'
  if (n >= 1e3) return (n / 1e3).toFixed(1) + ' K'
  return n.toString()
}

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

const parsedTimings = computed(() => {
  const r = result.value
  const sr = r && r.summary
  const t = sr?.timings || r?.timings || sr?.lcpltTimings || r?.lcpltTimings
  const base = { total: null, h2d: null, kernel: null, d2h: null }
  if (!t) return base
  if (t.total_ms !== undefined) base.total = t.total_ms
  if (t.h2d_ms !== undefined) base.h2d = t.h2d_ms
  if (t.kernel_ms !== undefined) base.kernel = t.kernel_ms
  if (t.d2h_ms !== undefined) base.d2h = t.d2h_ms
  return base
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
  progressData.value = null
  await tick()
  mergeCurrentTask()
  const t = tasks.value.find(x => x.jobId === jid)
  currentError.value = (t && t.error) || ''
  if (!result.value && t) {
    if (t.rawStatus === 'fail') status.value = 'error'
    else if (t.rawStatus === 'success') status.value = 'done'
  }
  showDialog.value = true
  
  // 如果任务未完成，启动进度轮询
  if (t && t.rawStatus === 'running') {
    startProgressPolling()
  } else {
    // 已完成任务，获取一次进度数据用于显示耗时
    fetchProgress()
  }
  
  await nextTick()
  if (chartVisible.value) renderChart()
}

function closeDialog() {
  showDialog.value = false
  stopProgressPolling()  // 关闭弹窗时停止轮询
  if (chartInst) { 
    window.removeEventListener('resize', resizeChart)
    chartInst.dispose()
    chartInst = null 
  }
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

// closeDialog 已在上方定义，此处移除重复定义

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
  const alpha = (r?.summary && typeof r.summary.alpha === 'number') ? r.summary.alpha : 0.01
  
  // 按p值排序，失败的排在前面更醒目
  const sortedTests = [...tests].sort((a, b) => {
    const aPass = (typeof a.p === 'number' && a.p >= alpha) ? 1 : 0
    const bPass = (typeof b.p === 'number' && b.p >= alpha) ? 1 : 0
    if (aPass !== bPass) return aPass - bPass // 失败在前
    return (b.p || 0) - (a.p || 0) // 同状态按p值降序
  })
  
  const names = sortedTests.map(t => String(t.name || ''))
  const pVals = sortedTests.map(t => (typeof t.p === 'number' ? t.p : null))
  
  // 通过=绿色，失败=红色
  const passColor = '#10b981'
  const failColor = '#ef4444'
  
  const h = Math.max(400, tests.length * 32)
  try { chartRef.value.style.height = h + 'px' } catch {}
  if (!chartInst) chartInst = echarts.init(chartRef.value)
  
  const option = {
    tooltip: { 
      trigger: 'axis',
      formatter: (params) => {
        const d = params[0]
        const p = d.value
        const pass = p !== null && p >= alpha
        const statusText = pass ? '<span style="color:#10b981">✓ 通过</span>' : '<span style="color:#ef4444">✗ 失败</span>'
        return `<b>${d.name}</b><br/>p值: ${p !== null ? p.toFixed(6) : '-'}<br/>状态: ${statusText}<br/>阈值: ${alpha}`
      }
    },
    grid: { left: 200, right: 80, top: 16, bottom: 16 },
    xAxis: { 
      type: 'value', 
      min: 0, 
      max: 1,
      axisLabel: { formatter: '{value}' },
      splitLine: { lineStyle: { type: 'dashed', color: '#e5e7eb' } }
    },
    yAxis: { 
      type: 'category', 
      data: names, 
      axisLabel: { 
        interval: 0,
        formatter: (name) => name.length > 18 ? name.slice(0, 16) + '...' : name
      }, 
      axisTick: { alignWithLabel: true }
    },
    series: [{
      name: 'p值',
      type: 'bar',
      data: pVals.map((v, i) => {
        const pass = v !== null && v >= alpha
        return {
          value: v,
          itemStyle: { 
            color: pass ? passColor : failColor,
            borderRadius: [0, 4, 4, 0]
          },
          label: {
            show: true,
            position: 'right',
            formatter: () => pass ? '✓' : '✗',
            color: pass ? passColor : failColor,
            fontWeight: 'bold',
            fontSize: 14
          }
        }
      }),
      barWidth: 18,
      barCategoryGap: '35%'
    }],
    graphic: [{
      type: 'line',
      z: 100,
      shape: { x1: 0, y1: 0, x2: 0, y2: 1 },
      style: { stroke: '#ef4444', lineWidth: 2, lineDash: [4, 4] },
      position: [0, 0],
      silent: true
    }]
  }
  
  // 阈值线标注
  option.series[0].markLine = { 
    symbol: 'none', 
    lineStyle: { color: '#ef4444', type: 'dashed', width: 2 }, 
    label: { 
      show: true, 
      position: 'start',
      formatter: 'α = {c}',
      color: '#ef4444',
      fontWeight: 'bold'
    },
    data: [{ xAxis: alpha, name: 'alpha' }] 
  }
  
  chartInst.setOption(option, true)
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
.dialog { width:min(960px, 96vw); max-width:96vw; max-height:90vh; overflow:auto; background: var(--el-bg-color); border-radius:16px; border:1px solid var(--el-border-color); display:flex; flex-direction:column; box-shadow: 0 16px 48px rgba(0,0,0,0.15); }
.dialog-header { padding:16px 20px; border-bottom:1px solid var(--el-border-color-lighter); display:flex; align-items:center; justify-content:space-between; background: var(--el-fill-color-light); }
.dialog-body { padding:20px; display:flex; flex-direction:column; gap:20px; }

/* GPU 计算信息卡片 */
.gpu-card { background: linear-gradient(135deg, #1e3a5f 0%, #2d5a87 100%); border-radius:14px; padding:16px 20px; color:#fff; box-shadow: 0 4px 16px rgba(30,58,95,0.25); }
.gpu-card-header { display:flex; align-items:center; gap:12px; margin-bottom:14px; }
.gpu-icon { font-size:24px; }
.gpu-title { font-size:16px; font-weight:600; flex:1; }
.header-right { display:flex; align-items:center; gap:10px; }
.gpu-method-badge { padding:6px 14px; border-radius:20px; font-size:13px; font-weight:600; }
.gpu-badge { background: linear-gradient(135deg, #10b981 0%, #059669 100%); color:#fff; }
.cpu-badge { background: rgba(255,255,255,0.2); color:#fff; }

/* 样本生成卡片 (MCL CUDA Compiler) */
.generate-card { background: linear-gradient(135deg, #7c3aed 0%, #a855f7 100%); border-radius:14px; padding:16px 20px; color:#fff; box-shadow: 0 4px 16px rgba(124,58,237,0.25); }
.generate-card-header { display:flex; align-items:center; gap:12px; margin-bottom:14px; }
.generate-icon { font-size:24px; }
.generate-title { font-size:16px; font-weight:600; flex:1; }
.generate-timings { display:grid; grid-template-columns: repeat(4, 1fr); gap:12px; }
.generate-speedup { background: linear-gradient(135deg, #ec4899 0%, #db2777 100%); }

/* 回退原因提示 */
.fallback-reason { background: rgba(255,255,255,0.15); border-radius:8px; padding:8px 12px; margin-bottom:14px; display:flex; align-items:center; gap:8px; font-size:12px; }
.fallback-icon { font-size:14px; }
.fallback-text { color:rgba(255,255,255,0.9); word-break:break-all; }

/* 加速比徽章（带tooltip） */
.speedup-badge-wrapper { position:relative; }
.speedup-badge { display:flex; align-items:center; gap:8px; background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); padding:6px 14px; border-radius:20px; cursor:pointer; transition: transform 0.15s ease, box-shadow 0.15s ease; }
.speedup-badge:hover { transform: scale(1.05); box-shadow: 0 4px 12px rgba(245,158,11,0.4); }
.speedup-badge .speedup-label { font-size:12px; color:rgba(255,255,255,0.9); }
.speedup-badge .speedup-value { font-size:16px; font-weight:800; color:#fff; font-family: ui-monospace, monospace; }
.speedup-tooltip { position:absolute; top:calc(100% + 10px); right:0; min-width:280px; background:#1a1a2e; border:1px solid rgba(255,255,255,0.1); border-radius:12px; padding:14px 16px; box-shadow: 0 8px 24px rgba(0,0,0,0.3); opacity:0; visibility:hidden; transform:translateY(-8px); transition: opacity 0.2s ease, transform 0.2s ease, visibility 0.2s; z-index:100; }
.speedup-badge-wrapper:hover .speedup-tooltip { opacity:1; visibility:visible; transform:translateY(0); }
.speedup-tooltip::before { content:''; position:absolute; top:-6px; right:24px; width:12px; height:12px; background:#1a1a2e; border-left:1px solid rgba(255,255,255,0.1); border-top:1px solid rgba(255,255,255,0.1); transform:rotate(45deg); }
.tooltip-row { display:flex; justify-content:space-between; align-items:center; padding:6px 0; color:rgba(255,255,255,0.8); font-size:13px; }
.tooltip-row b { color:#fff; font-family: ui-monospace, monospace; }
.tooltip-divider { height:1px; background:rgba(255,255,255,0.1); margin:8px 0; }
.tooltip-note { font-size:11px; color:rgba(255,255,255,0.5); line-height:1.4; }

.gpu-timings { display:grid; grid-template-columns: repeat(4, 1fr); gap:12px; }
.timing-item { background: rgba(255,255,255,0.1); border-radius:10px; padding:12px; text-align:center; transition: transform 0.15s ease, background 0.15s ease; }
.timing-item:hover { background: rgba(255,255,255,0.15); transform: translateY(-2px); }
.timing-item.highlight { background: rgba(16,185,129,0.25); border:1px solid rgba(16,185,129,0.4); }
.timing-label { font-size:12px; color:rgba(255,255,255,0.7); margin-bottom:6px; }
.timing-value { font-size:20px; font-weight:700; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
.timing-unit { font-size:12px; font-weight:400; color:rgba(255,255,255,0.6); }

.summary-row { display:grid; grid-template-columns: repeat(3, 1fr); gap:12px; }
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
@media (max-width: 1024px) { .tasks { grid-template-columns: 220px 1fr; } .gpu-timings { grid-template-columns: repeat(2, 1fr); } .generate-timings { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 768px) { .tasks { grid-template-columns: 1fr; } .left { flex-direction:row; } .gpu-timings { grid-template-columns: repeat(2, 1fr); } .generate-timings { grid-template-columns: repeat(2, 1fr); } .summary-row { grid-template-columns: repeat(3, 1fr); } .header-right { flex-wrap:wrap; } }

/* ========== 任务进度面板样式 ========== */

/* 任务信息卡片 */
.task-info-card {
  background: var(--el-fill-color-light);
  border-radius: 12px;
  padding: 16px 20px;
  border: 1px solid var(--el-border-color-lighter);
}
.info-row {
  display: flex;
  gap: 24px;
  flex-wrap: wrap;
}
.info-item {
  display: flex;
  align-items: center;
  gap: 8px;
}
.info-label {
  font-size: 13px;
  color: var(--el-text-color-secondary);
}
.info-value {
  font-size: 15px;
  font-weight: 600;
  color: var(--el-text-color-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

/* 队列徽章 */
.queue-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 500;
}
.queue-gpu {
  background: linear-gradient(135deg, #10b981 0%, #059669 100%);
  color: #fff;
}
.queue-cpu {
  background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%);
  color: #fff;
}

/* 进度面板 */
.progress-panel {
  background: var(--el-fill-color-light);
  border-radius: 12px;
  padding: 20px;
  border: 1px solid var(--el-border-color-lighter);
}
.progress-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}
.progress-header h4 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}
.progress-percent {
  font-size: 20px;
  font-weight: 700;
  color: var(--el-color-primary);
  font-family: ui-monospace, monospace;
}

/* 进度条 */
.progress-bar-container {
  height: 8px;
  background: var(--el-fill-color-darker);
  border-radius: 4px;
  overflow: hidden;
  margin-bottom: 20px;
}
.progress-bar {
  height: 100%;
  background: linear-gradient(90deg, var(--el-color-primary) 0%, var(--el-color-primary-light-3) 100%);
  border-radius: 4px;
  transition: width 0.5s ease;
}

/* 流水线阶段 */
.pipeline-stages {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.stage-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border-radius: 10px;
  background: var(--el-fill-color-blank);
  border: 1px solid var(--el-border-color-lighter);
  transition: all 0.2s ease;
}
.stage-item.completed {
  background: var(--el-color-success-light-9);
  border-color: var(--el-color-success-light-5);
}
.stage-item.current {
  background: var(--el-color-primary-light-9);
  border-color: var(--el-color-primary-light-5);
  box-shadow: 0 2px 8px rgba(64, 158, 255, 0.15);
}
.stage-item.pending {
  opacity: 0.6;
}

/* 阶段图标 */
.stage-icon {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  font-size: 14px;
  flex-shrink: 0;
}
.stage-item.completed .stage-icon {
  background: var(--el-color-success);
  color: #fff;
}
.stage-item.current .stage-icon {
  background: var(--el-color-primary);
  color: #fff;
}
.stage-item.pending .stage-icon {
  background: var(--el-fill-color-darker);
  color: var(--el-text-color-secondary);
}

/* 阶段信息 */
.stage-info {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.stage-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--el-text-color-primary);
}
.stage-time {
  font-size: 13px;
  font-weight: 600;
  color: var(--el-color-success);
  font-family: ui-monospace, monospace;
}

/* 旋转加载动画 */
.spinner {
  width: 18px;
  height: 18px;
  border: 2px solid transparent;
  border-top-color: currentColor;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}

/* 流水线耗时卡片 */
.pipeline-timings-card {
  background: linear-gradient(135deg, #1e3a5f 0%, #2d5a87 100%);
  border-radius: 14px;
  padding: 20px;
  color: #fff;
  box-shadow: 0 4px 16px rgba(30,58,95,0.25);
}
.timings-header {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 16px;
}
.timings-header h4 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}
.timings-grid {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.timing-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.timing-row .timing-label {
  width: 120px;
  font-size: 13px;
  color: rgba(255,255,255,0.8);
  flex-shrink: 0;
}
.timing-row .timing-bar {
  flex: 1;
  height: 20px;
  background: rgba(255,255,255,0.15);
  border-radius: 4px;
  overflow: hidden;
  position: relative;
}
.timing-row .timing-fill {
  height: 100%;
  background: linear-gradient(90deg, #10b981 0%, #34d399 100%);
  border-radius: 4px;
  transition: width 0.3s ease;
}
.timing-row .timing-ms {
  width: 80px;
  text-align: right;
  font-size: 13px;
  font-weight: 600;
  font-family: ui-monospace, monospace;
  color: rgba(255,255,255,0.9);
  flex-shrink: 0;
}

/* 等待提示 */
.waiting-hint {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
  text-align: center;
}
.waiting-icon {
  font-size: 48px;
  margin-bottom: 16px;
  opacity: 0.8;
}
.waiting-hint h3 {
  margin: 0 0 8px 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}
.waiting-hint p {
  margin: 0;
  font-size: 14px;
  color: var(--el-text-color-secondary);
}
</style>
 
