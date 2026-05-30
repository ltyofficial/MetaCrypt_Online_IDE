<template>
  <div class="landing">
    <div class="hero">
      <div class="hero-left">
          <div class="hero-greet">Welcome to MetaCrypto Online</div>
          <div class="hero-sub">Quickly enter cryptographic algorithm visual orchestration to build your cryptographic system.</div>
        </div>
        <div class="hero-cards">
          <div class="goto-card goto-composer" @click="createNewProject">
            <div class="goto-title">Create</div>
            <div class="goto-name">New Project</div>
          </div>
          <div class="goto-card goto-docs disabled" @click="goDocs">
          <div class="goto-title">Go to</div>
          <div class="goto-name">Docs</div>
          <div class="goto-tip">Coming Soon</div>
        </div>
      </div>
    </div>

    <!-- 资源列表部分 -->
    <div class="panel">
      <div class="panel-header">
        <h2>My Projects</h2>
      </div>
      <div class="panel-body">
        <div class="notice" v-if="!isLoggedIn">You are logged in as a guest and cannot view personal resources.</div>
        <div class="list">
          <div class="table">
            <div class="thead">
              <span>Project Name</span><span>Status</span><span>Actions</span>
            </div>
            <div class="tbody" v-if="loading">Loading...</div>
            <div class="tbody" v-else-if="error">{{ error }}</div>
            <div class="tbody" v-else-if="items.length === 0">No Data</div>
            <div class="tbody" v-else>
              <div class="row" v-for="item in items" :key="item.projectId">
                <span class="cell name">{{ item.name }}</span>
                <span class="cell status">Saved</span>
                <span class="cell actions">
                  <button class="action" @click="openProject(item)">Open</button>
                  <button class="action" @click="rename(item)">Rename</button>
                  <button class="action danger" @click="remove(item)">Delete</button>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { getToken } from '@/utils/auth'
import { listProjects, renameProject, deleteProject, getProject } from '@/api/blockly/project'

const router = useRouter()
function createNewProject() {
  localStorage.removeItem('blockly-project-id')
  localStorage.removeItem('blockly-project-name')
  router.push('/blockly/index')
}
function goDocs() { ElMessage.info('Documentation in progress, coming soon') }

// 资源列表逻辑
const isLoggedIn = ref(!!getToken())
const active = ref('mine')
const items = ref([])
const loading = ref(false)
const error = ref('')

function languageLabel(lang) {
  if (lang === 'python') return 'Python'
  if (lang === 'javascript') return 'JavaScript'
  if (lang === 'mcl') return 'MCL'
  return lang || 'Unknown'
}

function algoLabel(t) {
  if (!t || t === 'unknown') return 'Unknown Algorithm'
  if (t === 'hash') return 'Hash'
  if (t === 'block_cipher') return 'Block Cipher'
  if (t === 'stream_cipher') return 'Stream Cipher'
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
      error.value = 'Load failed'
    }
  } catch (e) {
    const code = e && (e.code ?? e.status)
    if (code === 401 || code === 403) error.value = 'No permission, please login again'
    else error.value = 'Network error, please try again later'
  } finally {
    loading.value = false
  }
}

function openProject(item) {
  try {
    localStorage.setItem('blockly-project-id', item.projectId)
    localStorage.setItem('blockly-project-name', item.name || 'Untitled')
    router.push('/blockly/index')
  } catch {}
}

async function rename(item) {
  const newName = window.prompt('Enter new project name', item.name || '')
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
    alert('Rename failed, please try again later')
  }
}

async function remove(item) {
  const ok = window.confirm(`Are you sure to delete project '${item.name || 'Untitled'}'? This action cannot be undone.`)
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
      alert('Delete failed, please try again later')
    }
  } catch {
    alert('Delete failed, please try again later')
  }
}

onMounted(fetchProjects)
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

/* 资源列表样式 */
.panel { display:flex; flex-direction:column; gap:12px; background: var(--el-bg-color); border-radius:12px; padding:12px; box-shadow:0 8px 22px rgba(0,0,0,0.04); border:1px solid var(--el-border-color); }
.panel-header { display:flex; align-items:center; justify-content:space-between; }
.panel-header h2 { margin: 0; font-size: 18px; font-weight: 600; }
.notice { margin-top:8px; color: var(--el-text-color-secondary); }
.table { margin-top:16px; border:1px solid var(--el-border-color); border-radius:12px; overflow:hidden; background: var(--el-fill-color-blank); }
.thead { display:grid; grid-template-columns: 2fr 1fr 1fr; background: var(--el-fill-color-light); padding:10px; color: var(--el-text-color-primary); }
.thead span:nth-child(3) { text-align:center; }
.tbody { padding:10px 12px; color: var(--el-text-color-secondary); }
.row { display:grid; grid-template-columns: 2fr 1fr 1fr; align-items:center; padding:8px 0; border-top:1px solid var(--el-border-color-lighter); color: var(--el-text-color-primary); }
.row:hover { background: var(--el-fill-color-lighter); }
.row .actions { display:flex; gap:8px; justify-content:center; }
.action { height:28px; padding:0 12px; border-radius:8px; border:1px solid var(--el-border-color); background: var(--el-fill-color-blank); color: var(--el-text-color-primary); cursor:pointer; white-space:nowrap; display:inline-flex; align-items:center; justify-content:center; transition: transform .12s ease, box-shadow .12s ease; }
.action:hover { transform: translateY(-1px); box-shadow:0 6px 16px rgba(0,0,0,0.06); }
.action.danger { border-color: var(--el-color-danger); color: var(--el-color-danger); }
.row:first-child { border-top:none; }
.cell { padding:0 4px; }
.name { color: var(--el-text-color-primary); }
.actions { display:flex; gap:8px; }

@media (max-width: 1100px) {
  .hero { grid-template-columns: 1fr; }
  .hero-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 800px) {
  .landing { padding: 14px; }
}
</style>
