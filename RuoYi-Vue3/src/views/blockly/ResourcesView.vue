<template>
  <div class="page">
    <div class="panel">
    <div class="panel-header">
      <h2>计算机资源</h2>
      <div class="tabs">
        <button :class="['tab', active==='mine' && 'active']" @click="active='mine'" :disabled="!isLoggedIn">你的资源</button>
        <button :class="['tab', active==='all' && 'active']" @click="active='all'">所有资源</button>
      </div>
    </div>
    <div class="panel-body">
      <div class="notice" v-if="!isLoggedIn">您在游客模式登录，无法查看个人资源</div>
      <div class="list">
        <div class="table">
          <div class="thead">
            <span>资源名称</span><span>类型</span><span>状态</span><span>操作</span>
          </div>
          <div class="tbody" v-if="loading">加载中...</div>
          <div class="tbody" v-else-if="error">{{ error }}</div>
          <div class="tbody" v-else-if="items.length === 0">No Data</div>
          <div class="tbody" v-else>
            <div class="row" v-for="item in items" :key="item.projectId">
              <span class="cell name">{{ item.name }}</span>
              <span class="cell type">{{ algoLabel(item._algorithmType) }}</span>
              <span class="cell status">已保存</span>
              <span class="cell actions">
                <button class="action" @click="openProject(item)">打开</button>
                <button class="action" @click="rename(item)">重命名</button>
                <button class="action" @click="openRandomnessModal(item)">随机性测试</button>
                <button class="action danger" @click="remove(item)">删除</button>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="modal-mask" v-if="showModal" @click.self="closeModal">
      <div class="modal">
        <div class="modal-header">
          <div class="modal-title">随机性测试参数</div>
          <button class="btn" @click="closeModal">关闭</button>
        </div>
        <div class="modal-body">
          <div class="hint">算法类型：{{ algorithmType }}</div>
          <div class="form-row">
            <label class="label">原语函数</label>
            <div class="hint">固定使用 primitive（根据算法类型自行实现签名）</div>
          </div>
          <div class="form-row">
            <label class="label">种子（十六进制，偶数位，可留空自动）</label>
            <input class="input" v-model="form.seedHex" placeholder="例如：a1b2c3d4（必须偶数位）">
          </div>
          <div class="form-row">
            <label class="label">样本位数 nBits</label>
            <div class="btn-group">
              <button 
                class="btn" 
                :class="{ active: form.nBits === 20000 }" 
                @click="form.nBits = 20000"
              >20K</button>
              <button 
                class="btn" 
                :class="{ active: form.nBits === 1000000 }" 
                @click="form.nBits = 1000000"
              >1M</button>
              <button 
                class="btn" 
                :class="{ active: form.nBits === 100000000 }" 
                @click="form.nBits = 100000000"
              >100M</button>
            </div>
          </div>
          <div class="form-row">
            <label class="label">序列数 mSeq（一次初始化，不重播种）</label>
            <input class="input" type="number" v-model.number="form.mSeq" min="1">
          </div>
          <div class="form-row">
            <label class="label">样本生成 GPU 加速</label>
            <div class="btn-group">
              <button 
                class="btn" 
                :class="{ active: form.useGpu === true }" 
                @click="form.useGpu = true"
              >🚀 启用</button>
              <button 
                class="btn" 
                :class="{ active: form.useGpu === false }" 
                @click="form.useGpu = false"
              >CPU</button>
            </div>
            <div class="hint" style="margin-top:4px">仅加速样本生成阶段（MCL CUDA Compiler），随机性检测本身已内置 CUDA 加速</div>
          </div>
          <div class="error" v-if="modalError">{{ modalError }}</div>
          <div class="hint" v-if="modalLoading">正在加载项目信息...</div>
        </div>
        <div class="modal-footer">
          <button class="btn" @click="closeModal">取消</button>
          <button class="btn primary" @click="submitRandomness">启动测试</button>
        </div>
      </div>
    </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { getToken } from '@/utils/auth'
import { listProjects, renameProject, deleteProject, getProject } from '@/api/blockly/project'
import { startRandomnessAdapter } from '@/api/blockly/randomness'
import router from '@/router'

const isLoggedIn = ref(!!getToken())
const active = ref('mine')
const items = ref([])
const loading = ref(false)
const error = ref('')
const testing = ref(false)
const showModal = ref(false)
const modalLoading = ref(false)
const modalError = ref('')
const selectedProjectId = ref('')
const algorithmType = ref('unknown')
const form = ref({ seedHex: '', nBits: 1000000, mSeq: 10, useGpu: true })

function languageLabel(lang) {
  if (lang === 'python') return 'Python'
  if (lang === 'javascript') return 'JavaScript'
  if (lang === 'mcl') return 'MCL'
  return lang || '未知'
}

function algoLabel(t) {
  if (!t || t === 'unknown') return '未知算法'
  if (t === 'hash') return '哈希'
  if (t === 'block_cipher') return '分组密码'
  if (t === 'stream_cipher') return '流密码'
  if (t === 'xof') return 'XOF'
  return t
}

async function fetchProjects() {
  if (!isLoggedIn.value) return
  loading.value = true
  error.value = ''
  try {
    const res = await listProjects()
    if (res && res.code === 200) {
      const base = Array.isArray(res.data) ? res.data : []
      items.value = base.map(it => ({ ...it, _algorithmType: 'unknown' }))
      try {
        const metas = await Promise.all(items.value.map(it => getProject(it.projectId).catch(() => null)))
        metas.forEach((gp, idx) => {
          if (gp && gp.code === 200 && gp.data && gp.data.metadata) {
            const a = gp.data.metadata.algorithm_type
            if (a) items.value[idx]._algorithmType = a
          }
        })
      } catch {}
    } else {
      error.value = '加载失败'
    }
  } catch (e) {
    const code = e && (e.code ?? e.status)
    if (code === 401 || code === 403) error.value = '无权限，请重新登录'
    else error.value = '网络错误，请稍后再试'
  } finally {
    loading.value = false
  }
}

function openProject(item) {
  try {
    localStorage.setItem('blockly-project-id', item.projectId)
    localStorage.setItem('blockly-project-name', item.name || '未命名')
    router.push('/blockly/index')
  } catch {}
}

async function rename(item) {
  const newName = window.prompt('输入新的项目名称', item.name || '')
  if (newName === null) return
  const name = (newName || '').trim()
  if (!name) return
  try {
    const res = await renameProject({ projectId: item.projectId, name })
    if (res && res.code === 200) {
      item.name = name
      const currentId = localStorage.getItem('blockly-project-id')
      if (currentId === item.projectId) localStorage.setItem('blockly-project-name', name)
    }
  } catch {
    alert('重命名失败，请稍后再试')
  }
}

async function remove(item) {
  const ok = window.confirm(`确认删除项目“${item.name || '未命名'}”？此操作不可恢复。`)
  if (!ok) return
  try {
    const res = await deleteProject(item.projectId)
    if (res && res.code === 200) {
      items.value = items.value.filter(x => x.projectId !== item.projectId)
      const currentId = localStorage.getItem('blockly-project-id')
      if (currentId === item.projectId) {
        localStorage.removeItem('blockly-project-id')
        localStorage.removeItem('blockly-project-name')
      }
    } else {
      alert('删除失败，请稍后再试')
    }
  } catch {
    alert('删除失败，请稍后再试')
  }
}

async function openRandomnessModal(item) {
  if (!isLoggedIn.value) { alert('请先登录后再执行随机性测试'); return }
  selectedProjectId.value = item.projectId
  showModal.value = true
  modalError.value = ''
  modalLoading.value = true
  form.value = { seedHex: '', nBits: 1000000, mSeq: 10 }
  try {
    const gp = await getProject(item.projectId)
    if (gp && gp.code === 200 && gp.data && gp.data.metadata) {
      const meta = gp.data.metadata || {}
        if (meta.algorithm_type) algorithmType.value = meta.algorithm_type
    }
  } catch {
    modalError.value = '无法获取项目信息，请稍后再试'
  } finally {
    modalLoading.value = false
  }
}

async function submitRandomness() {
  if (testing.value) return
  modalError.value = ''
  const f = form.value
  if (!Number.isFinite(+f.nBits) || +f.nBits < 20000) { modalError.value = '位数至少为 20000'; return }
  if (!Number.isFinite(+f.mSeq) || +f.mSeq < 1) { modalError.value = '序列数至少为 1'; return }
  if (f.seedHex) {
    const seed = f.seedHex.trim()
    const m = seed.match(/^0x([0-9a-fA-F]+)$|^([0-9a-fA-F]+)$/)
    if (!m) { modalError.value = '种子必须为十六进制'; return }
    const hexPart = (m[1] || m[2] || '')
    if (hexPart.length % 2 !== 0) { modalError.value = '种子必须为偶数位十六进制'; return }
  }
  try {
    testing.value = true
    const payload = {
      projectId: selectedProjectId.value,
      primitive: 'primitive',
      seedHex: f.seedHex ? f.seedHex.trim() : undefined,
      nBits: +f.nBits,
      mSeq: +f.mSeq,
      useGpu: f.useGpu === true
    }
    const res = await startRandomnessAdapter(payload)
    if (res && res.code === 200) {
      const jid = res.data && res.data.jobId
      if (jid) {
        localStorage.setItem('randomness-job-id', jid)
        localStorage.setItem('randomness-project-id', selectedProjectId.value)
        const startedCN = new Date().toLocaleString('zh-CN', { hour12: false, timeZone: 'Asia/Shanghai' })
        localStorage.setItem('randomness-job-started-at', startedCN)
      }
      showModal.value = false
      router.push('/tasks/index')
    } else {
      modalError.value = res?.msg || '测试任务启动失败'
    }
  } catch {
    modalError.value = '随机性测试启动失败，请稍后再试'
  } finally {
    testing.value = false
  }
}

function closeModal() { showModal.value = false }

onMounted(fetchProjects)
</script>

<style scoped>
.page { padding: 16px 24px; background: var(--el-bg-color-page); color: var(--el-text-color-primary); }
.panel { display:flex; flex-direction:column; gap:12px; background: var(--el-bg-color); border-radius:12px; padding:12px; box-shadow:0 8px 22px rgba(0,0,0,0.04); border:1px solid var(--el-border-color); }
.panel-header { display:flex; align-items:center; justify-content:space-between; }
.tabs { display:flex; gap:8px; }
.tab { height:32px; padding:0 12px; border-radius:8px; border:1px solid var(--el-border-color); background: var(--el-fill-color-blank); color: var(--el-text-color-primary); cursor:pointer; }
.tab.active { background: var(--el-fill-color-light); color: var(--el-color-primary); border-color: var(--el-color-primary); }
.tab:disabled { opacity:0.6; cursor:not-allowed; }
.notice { margin-top:8px; color: var(--el-text-color-secondary); }
.table { margin-top:16px; border:1px solid var(--el-border-color); border-radius:12px; overflow:hidden; background: var(--el-fill-color-blank); }
.thead { display:grid; grid-template-columns: 2fr 1fr 1fr 1fr; background: var(--el-fill-color-light); padding:10px; color: var(--el-text-color-primary); }
.thead span:nth-child(4) { text-align:center; }
.tbody { padding:10px 12px; color: var(--el-text-color-secondary); }
.row { display:grid; grid-template-columns: 2fr 1fr 1fr 1fr; align-items:center; padding:8px 0; border-top:1px solid var(--el-border-color-lighter); color: var(--el-text-color-primary); }
.row:hover { background: var(--el-fill-color-lighter); }
.row .actions { display:flex; gap:8px; justify-content:center; }
.action { height:28px; padding:0 12px; border-radius:8px; border:1px solid var(--el-border-color); background: var(--el-fill-color-blank); color: var(--el-text-color-primary); cursor:pointer; white-space:nowrap; display:inline-flex; align-items:center; justify-content:center; transition: transform .12s ease, box-shadow .12s ease; }
.action:hover { transform: translateY(-1px); box-shadow:0 6px 16px rgba(0,0,0,0.06); }
.action.danger { border-color: var(--el-color-danger); color: var(--el-color-danger); }
.row:first-child { border-top:none; }
.cell { padding:0 4px; }
.name { color: var(--el-text-color-primary); }
.actions { display:flex; gap:8px; }
.modal-mask { position:fixed; inset:0; background:rgba(0,0,0,0.5); display:flex; align-items:center; justify-content:center; z-index:1000; }
.modal { width:520px; max-width:90vw; background: var(--el-bg-color); border:1px solid var(--el-border-color); border-radius:12px; color: var(--el-text-color-primary); box-shadow:0 10px 30px rgba(0,0,0,0.18); }
.modal-header { padding:14px 16px; border-bottom:1px solid var(--el-border-color-lighter); display:flex; align-items:center; justify-content:space-between; }
.modal-title { font-size:16px; }
.modal-body { padding:16px; display:flex; flex-direction:column; gap:12px; }
.form-row { display:flex; flex-direction:column; gap:6px; }
.label { color: var(--el-text-color-secondary); font-size:13px; }
.input, .select { height:32px; background: var(--el-fill-color-blank); border:1px solid var(--el-border-color); border-radius:6px; color: var(--el-text-color-primary); padding:0 10px; }
.hint { color: var(--el-text-color-secondary); font-size:12px; }
.error { color: var(--el-color-danger); font-size:13px; }
.modal-footer { padding:14px 16px; border-top:1px solid var(--el-border-color-lighter); display:flex; gap:8px; justify-content:flex-end; }
.btn { height:32px; padding:0 12px; border-radius:8px; border:1px solid var(--el-border-color); background: var(--el-fill-color-blank); color: var(--el-text-color-primary); cursor:pointer; }
.btn.primary { background: var(--el-color-primary); border:none; color: var(--el-color-white); }
.btn.active { background: var(--el-color-primary); border-color: var(--el-color-primary); color: var(--el-color-white); }
.btn-group { display:flex; gap:8px; }
.btn-group .btn { flex:1; }
</style>
