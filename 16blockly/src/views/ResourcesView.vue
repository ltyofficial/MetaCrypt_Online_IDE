<template>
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
              <span class="cell type">{{ languageLabel(item.language) }}</span>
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
  </div>
  <!-- 随机性测试弹窗 -->
  <div class="modal-mask" v-if="showModal" @click.self="closeModal">
    <div class="modal">
      <div class="modal-header">
        <div class="modal-title">随机性测试参数</div>
        <button class="btn" @click="closeModal">关闭</button>
      </div>
      <div class="modal-body">
        <div class="hint">算法类型：{{ algorithmType }}</div>
        <div class="form-row">
          <label class="label">适配器</label>
          <select class="select" v-model="form.adapter">
            <option v-for="opt in adapterOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
          </select>
        </div>
        <div class="form-row">
          <label class="label">原语函数名</label>
          <input class="input" v-model="form.primitive" placeholder="如 sha256_bytes / encrypt_block / keystream">
        </div>
        <div class="form-row">
          <label class="label">种子（十六进制，可留空自动）</label>
          <input class="input" v-model="form.seedHex" placeholder="例如：a1b2c3...">
        </div>
        <div class="form-row">
          <label class="label">样本位数 nBits</label>
          <input class="input" type="number" v-model="form.nBits" min="1">
        </div>
        <div class="form-row">
          <label class="label">序列数 mSeq（一次初始化，不重播种）</label>
          <input class="input" type="number" v-model="form.mSeq" min="1">
        </div>
        <div class="error" v-if="modalError">{{ modalError }}</div>
        <div class="hint" v-if="modalLoading">正在获取适配器建议...</div>
      </div>
      <div class="modal-footer">
        <button class="btn" @click="closeModal">取消</button>
        <button class="btn primary" @click="submitRandomness">启动测试</button>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, onMounted } from 'vue'
import { listProjects, renameProject, deleteProject } from '../api/project'
import { startRandomnessTest, startRandomnessAdapter, suggestAdapter } from '../api/randomness'
export default {
  setup() {
    const isLoggedIn = ref(!!localStorage.getItem('token'))
    const active = ref(isLoggedIn.value ? 'mine' : 'all')
    const items = ref([])
    const loading = ref(false)
    const error = ref('')
    const testing = ref(false)
    const showModal = ref(false)
    const modalLoading = ref(false)
    const modalError = ref('')
    const selectedProjectId = ref('')
    const algorithmType = ref('unknown')
    const form = ref({ adapter: '', primitive: '', seedHex: '', nBits: 1000000, mSeq: 10 })
    const adapterOptions = [
      { label: '自动（推荐）', value: 'auto' },
      { label: 'Hash_DRBG', value: 'hash_drbg' },
      { label: 'CTR_DRBG', value: 'ctr_drbg' },
      { label: 'Stream', value: 'stream' }
    ]

    const languageLabel = (lang) => {
      if (lang === 'python') return 'Python'
      if (lang === 'javascript') return 'JavaScript'
      if (lang === 'mcl') return 'MCL'
      return lang || '未知'
    }

    const fetchProjects = async () => {
      if (!isLoggedIn.value) return
      loading.value = true
      error.value = ''
      try {
        const res = await listProjects()
        if (res && res.code === 200) {
          items.value = Array.isArray(res.data) ? res.data : []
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

    const openProject = (item) => {
      try {
        localStorage.setItem('blockly-project-id', item.projectId)
        localStorage.setItem('blockly-project-name', item.name || '未命名')
        // 回到编辑器视图（应用默认视图为编辑器）
        window.location.href = '/'
      } catch (e) { console.error('打开项目失败', e) }
    }

    const rename = async (item) => {
      const newName = window.prompt('输入新的项目名称', item.name || '')
      if (newName === null) return
      const name = (newName || '').trim()
      if (!name) return
      try {
        const res = await renameProject({ projectId: item.projectId, name })
        if (res && res.code === 200) {
          item.name = name
          // 若当前编辑器正在该项目上，更新本地缓存名称
          const currentId = localStorage.getItem('blockly-project-id')
          if (currentId === item.projectId) {
            localStorage.setItem('blockly-project-name', name)
          }
        }
      } catch (e) {
        console.error('重命名失败', e)
        alert('重命名失败，请稍后再试')
      }
    }

    const remove = async (item) => {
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
      } catch (e) {
        console.error('删除失败', e)
        alert('删除失败，请稍后再试')
      }
    }

    const openRandomnessModal = async (item) => {
      if (!isLoggedIn.value) { alert('请先登录后再执行随机性测试'); return }
      selectedProjectId.value = item.projectId
      showModal.value = true
      modalError.value = ''
      modalLoading.value = true
      form.value = { adapter: 'auto', primitive: '', seedHex: '', nBits: 1000000, mSeq: 10 }
      try {
        const res = await suggestAdapter(item.projectId)
        if (res && res.code === 200 && res.data) {
          algorithmType.value = res.data.algorithmType || 'unknown'
          form.value.adapter = res.data.adapterSuggested || 'auto'
        }
      } catch (e) {
        console.error('获取适配器建议失败', e)
        modalError.value = '无法获取适配器建议，您可手动选择'
      } finally {
        modalLoading.value = false
      }
    }

    const submitRandomness = async () => {
      if (testing.value) return
      modalError.value = ''
      const f = form.value
      if (!f.primitive || !f.primitive.trim()) { modalError.value = '请输入原语函数名'; return }
      if (!Number.isFinite(+f.nBits) || +f.nBits <= 0) { modalError.value = '请输入有效的位数'; return }
      if (!Number.isFinite(+f.mSeq) || +f.mSeq < 1) { modalError.value = '序列数至少为 1'; return }
      try {
        testing.value = true
        const payload = {
          project_id: selectedProjectId.value,
          adapter: f.adapter || 'auto',
          primitive: f.primitive.trim(),
          seed_hex: f.seedHex ? f.seedHex.trim() : undefined,
          n_bits: +f.nBits,
          m_seq: +f.mSeq
        }
        const res = await startRandomnessAdapter(payload)
        if (res && res.code === 200 && res.data && res.data.jobId) {
          localStorage.setItem('randomness-job-id', res.data.jobId)
          localStorage.setItem('randomness-project-id', selectedProjectId.value)
          showModal.value = false
          const url = new URL(window.location.href)
          url.searchParams.set('view', 'tasks')
          window.location.href = url.toString()
        } else {
          modalError.value = res?.msg || '测试任务启动失败'
        }
      } catch (e) {
        console.error('随机性测试启动失败', e)
        modalError.value = '随机性测试启动失败，请稍后再试'
      } finally {
        testing.value = false
      }
    }

    const closeModal = () => { showModal.value = false }

    onMounted(fetchProjects)

    return { active, isLoggedIn, items, loading, error, languageLabel, openProject, rename, remove, openRandomnessModal, submitRandomness, closeModal, showModal, modalLoading, modalError, form, adapterOptions, algorithmType }
  }
}
</script>

<style scoped>
.panel { display:flex; flex-direction:column; gap:12px; }
.panel-header { display:flex; align-items:center; justify-content:space-between; }
.tabs { display:flex; gap:8px; }
.tab { height:32px; padding:0 12px; border-radius:8px; border:1px solid #334155; background:transparent; color:#cfe3ff; cursor:pointer; }
.tab.active { background:#1e2a4a; }
.tab:disabled { opacity:0.6; cursor:not-allowed; }
.notice { margin-top:8px; color:#9fb7d9; }
.table { margin-top:16px; border:1px solid #182243; border-radius:12px; overflow:hidden; }
.thead { display:grid; grid-template-columns: 2fr 1fr 1fr 1fr; background:#142138; padding:10px; }
.tbody { padding:10px 12px; color:#9fb7d9; }
.row { display:grid; grid-template-columns: 2fr 1fr 1fr 1fr; align-items:center; padding:8px 0; border-top:1px solid #182243; }
.row:first-child { border-top:none; }
.cell { padding:0 4px; }
.name { color:#cfe3ff; }
.actions { display:flex; gap:8px; }
.action { height:28px; padding:0 10px; border-radius:6px; border:1px solid #334155; background:transparent; color:#cfe3ff; cursor:pointer; }
.action.danger { border-color:#7f1d1d; color:#ff6b6b; }

/* 随机性测试弹窗 */
.modal-mask { position:fixed; inset:0; background:rgba(0,0,0,0.5); display:flex; align-items:center; justify-content:center; z-index:1000; }
.modal { width:520px; max-width:90vw; background:#0f1b34; border:1px solid #182243; border-radius:12px; color:#cfe3ff; box-shadow:0 10px 30px rgba(0,0,0,0.4); }
.modal-header { padding:14px 16px; border-bottom:1px solid #182243; display:flex; align-items:center; justify-content:space-between; }
.modal-title { font-size:16px; }
.modal-body { padding:16px; display:flex; flex-direction:column; gap:12px; }
.form-row { display:flex; flex-direction:column; gap:6px; }
.label { color:#9fb7d9; font-size:13px; }
.input, .select { height:32px; background:#0b1530; border:1px solid #334155; border-radius:6px; color:#cfe3ff; padding:0 10px; }
.hint { color:#9fb7d9; font-size:12px; }
.error { color:#ff6b6b; font-size:13px; }
.modal-footer { padding:14px 16px; border-top:1px solid #182243; display:flex; gap:8px; justify-content:flex-end; }
.btn { height:32px; padding:0 12px; border-radius:8px; border:1px solid #334155; background:transparent; color:#cfe3ff; cursor:pointer; }
.btn.primary { background:#1e2a4a; }
</style>