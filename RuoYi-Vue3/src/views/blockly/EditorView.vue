<template>
  <div class="editor-view">
  <div class="toolbar">
    <select v-model="lang" class="selector">
      <option value="mcl">MCL</option>
      <option value="python">Python</option>
      <option value="javascript">JavaScript</option>
    </select>
    <button class="btn" @click="onGenerate">生成代码</button>
    <button class="btn" @click="onClear">清空工作区</button>
    <button class="btn" @click="onExport">导出XML</button>
    <label class="btn" style="display:inline-flex; align-items:center; gap:6px; font-weight:400;">
      导入XML文件
      <input type="file" accept=".xml" @change="onImportFile($event)" style="display:none;" />
    </label>
    <button class="btn" @click="onManualSave">保存项目</button>
    <label class="btn" style="display:inline-flex; align-items:center; gap:6px;">
      <input type="checkbox" v-model="autoSaveEnabled" /> 自动保存
    </label>
    <span v-if="lastSaveTime" class="save-status">已于{{ lastSaveTime }}保存</span>
    <span v-if="saveError" class="save-status error">{{ saveError }}</span>
    <div style="margin-left:auto; display:flex; gap:8px; align-items:center;">
      <label>算法类型</label>
      <select v-model="algoType" class="selector">
        <option value="hash">hash</option>
        <option value="block_cipher">block_cipher</option>
        <option value="stream_cipher">stream_cipher</option>
        <option value="xof">xof</option>
        <option value="unknown">unknown</option>
      </select>
      <label>原语函数名</label>
      <input v-model="primitiveName" class="name-input" placeholder="如 sha256_bytes / encrypt_block / keystream" style="width:220px;" />
    </div>
  </div>
    <div class="content">
      <div class="left">
        <BlocklyEditor ref="editorRef" :initial-xml="initialXml" :code-language="lang" @update:code="onWorkspaceCode" @update:xml="onWorkspaceXml" />
      </div>
      <div class="right">
        <textarea v-model="text" class="code" placeholder="代码或XML显示区"></textarea>
      </div>
    </div>

    <div v-if="showNameDialog" class="name-dialog-mask" @click.self="cancelNameDialog">
      <div class="name-dialog">
        <div class="name-title">项目命名</div>
        <input v-model="nameInput" class="name-input" placeholder="请输入项目名（留空默认“未命名”）" />
        <div class="name-actions">
          <button class="btn" @click="cancelNameDialog">取消</button>
          <button class="btn" @click="confirmNameAndSave">确认并保存</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import BlocklyEditor from '@/components/blockly/BlocklyEditor.vue'
import { saveProject, getProject } from '@/api/blockly/project'
import { injectPrimitives } from '@/blockly/blockly-python-custom'

const lang = ref('mcl')
const text = ref('')
const editorRef = ref(null)
const autoSaveEnabled = ref(true)
const saving = ref(false)
const lastSaveTime = ref('')
const saveError = ref('')
const initialXml = ref('<xml xmlns="https://developers.google.com/blockly/xml"></xml>')
const projectId = ref(localStorage.getItem('blockly-project-id') || '')
const projectName = ref(localStorage.getItem('blockly-project-name') || '')
const showNameDialog = ref(false)
const nameInput = ref('')
const algoType = ref('unknown')
const primitiveName = ref('')

function onGenerate() {
  if (!editorRef.value) return
  text.value = editorRef.value.generateCode(lang.value)
}
function onClear() {
  if (!editorRef.value) return
  editorRef.value.clearWorkspace()
}
function onExport() {
  if (!editorRef.value) return
  text.value = editorRef.value.exportXml()
}
function onImportFile(e) {
  const file = e?.target?.files?.[0]
  if (!file || !editorRef.value) return
  editorRef.value.handleFileUpload(file).then((ok) => {
    if (!ok) alert('导入失败，请选择有效的XML文件')
  }).finally(() => {
    // 允许连续选择同一文件
    e.target.value = ''
  })
}

function onZoomIn() {
  if (!editorRef.value) return
  editorRef.value.zoomIn()
}

function onZoomOut() {
  if (!editorRef.value) return
  editorRef.value.zoomOut()
}

function onResetZoom() {
  if (!editorRef.value) return
  editorRef.value.resetZoom()
}

function ensureProjectId() {
  if (!projectId.value) {
    const s4 = () => Math.floor((1 + Math.random()) * 0x10000).toString(16).substring(1)
    projectId.value = `${s4()}${s4()}-${s4()}-${s4()}-${s4()}-${s4()}${s4()}${s4()}`
    localStorage.setItem('blockly-project-id', projectId.value)
  }
  return projectId.value
}

async function loadProject() {
  try {
    const pid = ensureProjectId()
    const res = await getProject(pid)
    if (res && res.code === 200 && res.data) {
      const meta = res.data.metadata || {}
      if (meta.language) lang.value = meta.language
      if (meta.xml) initialXml.value = meta.xml
      if (meta.name) {
        projectName.value = meta.name
        localStorage.setItem('blockly-project-name', meta.name)
      }
      if (meta.algorithm_type) algoType.value = meta.algorithm_type
      if (meta.primitive) primitiveName.value = meta.primitive
    } else {
      initialXml.value = '<xml xmlns="https://developers.google.com/blockly/xml"></xml>'
    }
  } catch {
    initialXml.value = '<xml xmlns="https://developers.google.com/blockly/xml"></xml>'
  }
}

let autoTimer = null
function scheduleAutoSave() {
  if (!autoSaveEnabled.value) return
  if (autoTimer) clearTimeout(autoTimer)
  autoTimer = setTimeout(() => { runAutoInference(); doSave(true) }, 1500)
}

async function onManualSave() {
  if (!projectName.value) {
    nameInput.value = ''
    showNameDialog.value = true
    return
  }
  await doSave(false)
}

function cancelNameDialog() { showNameDialog.value = false }
async function confirmNameAndSave() {
  const name = (nameInput.value || '').trim() || '未命名'
  projectName.value = name
  localStorage.setItem('blockly-project-name', name)
  showNameDialog.value = false
  await doSave(false)
}

async function doSave(isAuto) {
  if (saving.value || !editorRef.value) return
  try {
    saving.value = true
    const pid = ensureProjectId()
    let pyCode = editorRef.value.generateCode('python') || ''
    pyCode = injectPrimitives(pyCode, algoType.value)
    const jsCode = editorRef.value.generateCode('javascript') || ''
    const mclCode = editorRef.value.generateCode('mcl') || ''
    const xmlText = (editorRef.value.getXmlText && editorRef.value.getXmlText()) || text.value || ''
    const payload = {
      projectId: pid,
      pythonCode: pyCode,
      jsCode: jsCode,
      mclCode: mclCode,
      metadata: { name: projectName.value || '未命名', language: lang.value, xml: xmlText, savedAt: new Date().toISOString(), algorithm_type: algoType.value, primitive: primitiveName.value },
    }
    const res = await saveProject(payload)
    if (res && res.code === 200) {
      lastSaveTime.value = new Date().toLocaleTimeString()
      setTimeout(() => { lastSaveTime.value = '' }, 5000)
    }
  } catch (e) {
    const code = e && (e.code ?? e.status)
    if (!isAuto) {
      if (code === 401 || code === 403) saveError.value = '无权限，请重新登录'
      else saveError.value = '保存失败，请检查网络'
      setTimeout(() => { saveError.value = '' }, 3000)
    }
  } finally {
    saving.value = false
  }
}

function onWorkspaceCode(code) { scheduleAutoSave() }
function onWorkspaceXml(xml) { scheduleAutoSave() }

function runAutoInference() {
  if (!editorRef.value) return
  const py = editorRef.value.generateCode('python') || ''
  let inferred = 'unknown'
  if (/SM3\s*压缩|#\s*SM3\s*压缩|crypto_sm3_/i.test(py)) inferred = 'hash'
  else if (/Apply S-box substitution|\bsbox\b|crypto_sbox/i.test(py)) inferred = 'block_cipher'
  else {
    const defs = [...py.matchAll(/def\s+(\w+)\s*\(([^)]*)\)\s*:\s*[\s\S]*?return[\s\S]*?/g)]
    for (const m of defs) {
      const params = (m[2] || '').toLowerCase()
      if (/\bn[_]?bytes\b/.test(params)) { inferred = 'stream_cipher'; break }
    }
  }
  if (algoType.value === 'unknown') algoType.value = inferred
  const candidates = collectPrimitiveCandidates(py, inferred)
  if (!primitiveName.value && candidates.length > 0) primitiveName.value = candidates[0]
}

function collectPrimitiveCandidates(py, typeHint) {
  const out = []
  const matches = [...py.matchAll(/def\s+(\w+)\s*\(([^)]*)\)\s*:\s*([\s\S]*?)\n\s*\n/g)]
  for (const m of matches) {
    const name = m[1]
    const params = (m[2] || '').toLowerCase()
    const body = (m[3] || '')
    if (/return[\s\S]*bytes\s*\(|return[\s\S]*bytearray\s*\(|return[\s\S]*\.to_bytes\s*\(/.test(body) || /return\s*b['"]/i.test(body)) {
      if (typeHint === 'hash') {
        out.push(name)
      } else if (typeHint === 'block_cipher') {
        if (/\bkey\b/.test(params) && /\bblock\b/.test(params)) {
          out.push(name)
        } else {
          out.push(name)
        }
      } else if (typeHint === 'stream_cipher') {
        if (/\bn[_]?bytes\b/.test(params)) {
          out.push(name)
        } else {
          out.push(name)
        }
      } else {
        out.push(name)
      }
    }
  }
  return out
}

onMounted(() => { loadProject() })
</script>

<style scoped>
.editor-view {
  padding: 16px;
}
.toolbar {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}
.selector {
  padding: 6px 8px;
}
.btn {
  padding: 6px 10px;
  border: 1px solid var(--el-border-color, #dcdfe6);
  background: var(--el-fill-color-blank, #fff);
  border-radius: 4px;
  cursor: pointer;
}
.save-status { margin-left: 8px; font-size: 12px; color: #606266; }
.save-status.error { color: #ff6b6b; }
.content {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.left {
  min-height: 480px;
}
.right {
  min-height: 480px;
}
.code {
  width: 100%;
  height: calc(100vh - 140px);
  border: 1px solid var(--el-border-color, #dcdfe6);
  border-radius: 6px;
  padding: 8px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
}
.name-dialog-mask { position: fixed; inset: 0; background: rgba(0,0,0,0.5); display:flex; align-items:center; justify-content:center; }
.name-dialog { width: 420px; max-width: 90vw; background: #fff; border-radius: 8px; padding: 12px; }
.name-title { font-weight: 600; margin-bottom: 8px; }
.name-input { width: 100%; height: 32px; border: 1px solid var(--el-border-color, #dcdfe6); border-radius: 6px; padding: 0 8px; }
.name-actions { display:flex; gap:8px; justify-content:flex-end; margin-top: 12px; }
</style>
