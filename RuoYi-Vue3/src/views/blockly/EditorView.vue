<template>
  <div class="editor-view">
  <div class="toolbar" @click.stop>
    <div class="name-save">
      <input v-model="projectName" @input="onProjectNameInput" class="name-input" placeholder="Enter Project Name" />
      <button class="save-btn" :disabled="saving" @click="onManualSave">Save</button>
      <div class="save-status-group">
        <label class="auto-toggle"><input type="checkbox" v-model="autoSaveEnabled" /> Auto Save</label>
        <span v-if="saveError" class="save-status error">{{ saveError }}</span>
        <span v-if="lastSaveTime" class="save-status">Saved {{ lastSaveTime }}</span>
      </div>
    </div>

    <div class="spacer"></div>

    <div class="menu-row">
      <div class="menu-group" style="gap: 10px; display: flex; align-items: center;">
        <label class="primary-btn file-item" style="cursor:pointer; display:inline-flex; align-items:center; justify-content:center; margin-bottom: 0; font-weight: normal; font-size: 14px;">
          Import Project
          <input type="file" accept=".xml,.json" @change="onImportFile($event)" />
        </label>
        <button class="primary-btn" style="font-size: 14px;" @click="onExport">Export Project</button>
        <button class="primary-btn" style="font-size: 14px;" @click="onExportCode">Export Code</button>
      </div>

      <div class="menu-group">
        <label class="menu-label">Language</label>
        <el-select v-model="lang" @change="onLanguageChange" class="selector-select" size="large" popper-class="blockly-select-popper">
          <el-option label="JavaScript" value="javascript" />
          <el-option label="Python" value="python" />
          <el-option label="MCL" value="mcl" />
        </el-select>
      </div>

      <button class="primary-btn" @click="runCode">Run Code</button>
    </div>
  </div>
    <div class="content">
      <div class="left">
        <BlocklyEditor ref="editorRef" :initial-xml="initialXml" :code-language="lang" @update:code="onWorkspaceCode" @update:xml="onWorkspaceXml" />
      </div>
      <div class="right">
        <textarea v-model="text" class="code" placeholder="Code or XML Display Area"></textarea>
        <div v-if="showRunPanel" class="terminal-panel">
          <div class="terminal-header">
            <span>Run Result</span>
            <button class="terminal-close" @click="showRunPanel = false">×</button>
          </div>
          <pre class="terminal-output">{{ runResult }}</pre>
        </div>
      </div>
    </div>

    <div v-if="showNameDialog" class="name-dialog-mask" @click.self="cancelNameDialog">
      <div class="name-dialog">
        <div class="name-title">Project Name</div>
        <input v-model="nameInput" class="name-input" placeholder="Enter project name" />
        <div class="name-actions">
          <button class="btn" @click="cancelNameDialog">Cancel</button>
          <button class="btn" @click="confirmNameAndSave">Confirm & Save</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import BlocklyEditor from '@/components/blockly/BlocklyEditor.vue'
import { saveProject, getProject } from '@/api/blockly/project'
import { injectPrimitives } from '@/blockly/blockly-python-custom'

const lang = ref('javascript')
const text = ref('')
const editorRef = ref(null)
const autoSaveEnabled = ref(true)
const saving = ref(false)
const lastSaveTime = ref('')
const saveError = ref('')
const initialXml = ref('<xml xmlns="https://developers.google.com/blockly/xml"></xml>')
const projectId = ref(localStorage.getItem('blockly-project-id') || '')
const projectName = ref(localStorage.getItem('blockly-project-name') || '')
const openMenu = ref('')
const showNameDialog = ref(false)
const nameInput = ref('')
const primitiveName = ref('')
const algoType = ref('unknown')

const showRunPanel = ref(false)
const runResult = ref('')
const pyodideReady = ref(false)
const pyodideInstance = ref(null)
const pyodideLoading = ref(false)

function closeMenus() { openMenu.value = '' }

function onLanguageChange() {
  onGenerate()
}

function onGenerate() {
  if (!editorRef.value) return
  const raw = editorRef.value.generateCode(lang.value)
  // 取消强制包裹逻辑，原样输出 Python 代码
  text.value = raw
}
function onClear() {
  if (!editorRef.value) return
  editorRef.value.clearWorkspace()
}
function onExport() {
  if (!editorRef.value) return
  const xml = editorRef.value.exportXml()
  const name = projectName.value || 'Untitled'
  const blob = new Blob([xml], { type: 'application/xml' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${name}.xml`
  document.body.appendChild(a)
  a.click()
  setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url) }, 0)
}

function onExportCode() {
  const code = text.value || ''
  if (!code) return
  const ext = lang.value === 'python' ? 'py' : (lang.value === 'javascript' ? 'js' : 'txt')
  const name = projectName.value || 'Untitled'
  const blob = new Blob([code], { type: 'text/plain' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${name}.${ext}`
  document.body.appendChild(a)
  a.click()
  setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url) }, 0)
}

function onImportFile(e) {
  const file = e?.target?.files?.[0]
  if (!file || !editorRef.value) return
  editorRef.value.handleFileUpload(file).then((ok) => {
    if (!ok) {
      alert('Import failed, please select a valid XML file')
    } else {
      // 导入视为新项目，避免覆盖旧项目
      const baseName = String(file.name || 'Imported Project').replace(/\.[^.]+$/, '') || 'Imported Project'
      resetProjectId('import', baseName)
      text.value = ''
    }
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

function resetProjectId(reason = 'import', newName = '') {
  const s4 = () => Math.floor((1 + Math.random()) * 0x10000).toString(16).substring(1)
  projectId.value = `${s4()}${s4()}-${s4()}-${s4()}-${s4()}-${s4()}${s4()}${s4()}`
  localStorage.setItem('blockly-project-id', projectId.value)
  const nameVal = (reason === 'import') ? (newName || 'Imported Project') : 'Untitled'
  projectName.value = nameVal
  localStorage.setItem('blockly-project-name', projectName.value)
  lang.value = 'javascript'
  algoType.value = 'unknown'
  primitiveName.value = ''
  lastSaveTime.value = ''
}

function onProjectNameInput() {
  const name = (projectName.value || '').trim()
  projectName.value = name
  localStorage.setItem('blockly-project-name', name)
}

async function loadProject() {
  try {
    const pid = ensureProjectId()
    const res = await getProject(pid)
    if (res && res.code === 200 && res.data) {
      const meta = res.data.metadata || {}
      lang.value = meta.language || 'javascript'
      if (meta.xml) initialXml.value = meta.xml
      if (meta.name) {
        projectName.value = meta.name
        localStorage.setItem('blockly-project-name', meta.name)
      }
      if (meta.primitive) primitiveName.value = meta.primitive
    } else {
      lang.value = 'javascript'
      initialXml.value = '<xml xmlns="https://developers.google.com/blockly/xml"></xml>'
    }
  } catch {
    lang.value = 'javascript'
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
  if (!projectName.value) onProjectNameInput()
  if (!projectName.value) projectName.value = 'Untitled'
  await doSave(false)
}

function cancelNameDialog() { showNameDialog.value = false }
async function confirmNameAndSave() {
  const name = (nameInput.value || '').trim() || 'Untitled'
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
    // 恢复后端的包裹存储，对接测评环境
    pyCode = injectPrimitives(pyCode, algoType.value)
    const jsCode = editorRef.value.generateCode('javascript') || ''
    const mclCode = editorRef.value.generateCode('mcl') || ''
    const xmlText = (editorRef.value.getXmlText && editorRef.value.getXmlText()) || text.value || ''
    const payload = {
      projectId: pid,
      pythonCode: pyCode,
      jsCode: jsCode,
      mclCode: mclCode,
      metadata: { name: projectName.value || 'Untitled', language: lang.value, xml: xmlText, savedAt: new Date().toISOString(), primitive: primitiveName.value, algorithm_type: algoType.value },
    }
    const res = await saveProject(payload)
    if (res && res.code === 200) {
      lastSaveTime.value = new Date().toLocaleTimeString()
      setTimeout(() => { lastSaveTime.value = '' }, 5000)
    }
  } catch (e) {
    const code = e && (e.code ?? e.status)
    if (!isAuto) {
      if (code === 401 || code === 403) saveError.value = 'No permission, please login again'
      else saveError.value = 'Save failed, please check network'
      setTimeout(() => { saveError.value = '' }, 3000)
    }
  } finally {
    saving.value = false
  }
}

function onWorkspaceCode(code) {
  text.value = code
  scheduleAutoSave()
}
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
  const effectiveType = (algoType.value && algoType.value !== 'unknown') ? algoType.value : inferred
  if (algoType.value === 'unknown') algoType.value = inferred
  const candidates = collectPrimitiveCandidates(py, effectiveType)
  if (!primitiveName.value && candidates.length > 0) primitiveName.value = candidates[0]
}
function collectPrimitiveCandidates(py, typeHint) {
  const out = []
  const matches = [...py.matchAll(/def\s+(\w+)\s*\(([^)]*)\)\s*:\s*([\s\S]*?)\n\s*\n/g)]
  for (const m of matches) {
    const name = m[1]
    const params = (m[2] || '').toLowerCase()
    const body = (m[3] || '')
    const returnsBytes = /return[\s\S]*bytes\s*\(|return[\s\S]*bytearray\s*\(|return[\s\S]*\.to_bytes\s*\(/.test(body) || /return\s*b['"]/i.test(body)
    if (!returnsBytes) continue

    const nameLower = name.toLowerCase()
    const hasKey = /\bkey\b/.test(params)
    const hasBlock = /\bblock\b|\bplain|\bcipher/.test(params)
    const hasLen = /\bn[_]?bytes\b|\blen|\bsize/.test(params)

    const isHashName = /hash|sm3|sha|digest/.test(nameLower)
    const isCipherName = /enc|encrypt|decrypt|sm4|aes|des|block/.test(nameLower)

    if (typeHint === 'hash') {
      if (isHashName) out.unshift(name)
      else out.push(name)
      continue
    }

    if (typeHint === 'block_cipher') {
      if ((isCipherName && hasKey) || (hasKey && hasBlock)) out.unshift(name)
      else if (isCipherName) out.splice(Math.min(out.length, 1), 0, name)
      else out.push(name)
      continue
    }

    if (typeHint === 'stream_cipher') {
      if (hasLen) out.unshift(name)
      else out.push(name)
      continue
    }

    out.push(name)
  }
  return out
}

// 初始化Pyodide
const initPyodide = async () => {
  if (pyodideReady.value || pyodideLoading.value) return;
  pyodideLoading.value = true;
  try {
    // 依赖 index.html 引入的 pyodide.js
    if (typeof loadPyodide === 'undefined') {
      throw new Error('Pyodide script not loaded, please refresh and try again');
    }
    pyodideInstance.value = await loadPyodide();
    pyodideReady.value = true;
    console.log('Pyodide initialized successfully');
  } catch (error) {
    console.error('Pyodide initialization failed:', error);
    throw error;
  } finally {
    pyodideLoading.value = false;
  }
};

// 运行代码统筹函数
async function runCode() {
  if (lang.value === 'mcl') {
    alert('MCL is an intermediate representation language and cannot be run directly in the browser. Please generate JS or Python code.');
    return;
  }

  // 生成最新代码
  onGenerate();
  const codeStr = text.value;

  if (lang.value === 'javascript') {
    runJsCode(codeStr);
  } else if (lang.value === 'python') {
    await runPythonCode(codeStr);
  }
}

// 运行 JS 代码
function runJsCode(codeStr) {
  let output = '';
  const originalLog = console.log;
  console.log = function(...args) {
    output += args.map(a => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ') + '\n';
    originalLog.apply(console, args);
  };
  try {
    // eslint-disable-next-line no-eval
    const result = eval(codeStr);
    if (result !== undefined) {
      output += String(result) + '\n';
    }
    runResult.value = output || '[No Output]';
  } catch (e) {
    runResult.value = 'Error: ' + e.message;
  }
  console.log = originalLog;
  showRunPanel.value = true;
}

// 运行 Python 代码
async function runPythonCode(codeStr) {
  if (!pyodideReady.value) {
    runResult.value = 'Initializing Python environment, please wait...\nThis may take a few seconds.';
    showRunPanel.value = true;
    try {
      await initPyodide();
    } catch (error) {
      runResult.value = 'Python environment initialization failed: ' + error.message;
      return;
    }
    if (!pyodideReady.value) {
      runResult.value = 'Python environment initialization failed';
      return;
    }
  }

  let output = '';
  try {
    // 重定向 Python 的 print 输出
    pyodideInstance.value.runPython(`
import sys
from io import StringIO
sys.stdout = StringIO()
    `);
    
    // 运行用户代码
    const result = pyodideInstance.value.runPython(codeStr);
    
    // 获取 print 输出
    const stdout = pyodideInstance.value.runPython('sys.stdout.getvalue()');
    if (stdout) {
      output += stdout;
    }
    
    // 如果有返回值，也显示出来
    if (result !== undefined && result !== null) {
      output += String(result) + '\n';
    }
    
    runResult.value = output || '[No Output]';
  } catch (error) {
    runResult.value = 'Error: ' + error.message;
  }
  
  showRunPanel.value = true;
}

onMounted(() => { loadProject() })
onMounted(() => { document.addEventListener('click', closeMenus) })
onUnmounted(() => { document.removeEventListener('click', closeMenus) })
</script>

<style scoped>
.editor-view { padding: 16px; background: var(--el-bg-color-page); color: var(--el-text-color-primary); }
.toolbar { display:flex; align-items:center; gap:10px; padding:12px; background: var(--el-bg-color); border:1px solid var(--el-border-color); border-radius:12px; box-shadow:0 8px 22px rgba(0,0,0,0.04); position:relative; z-index:200; flex-wrap:wrap; }
.menu-row { display:flex; align-items:center; gap:10px; }
.menu-group { position:relative; display:flex; align-items:center; gap:6px; }
.menu-trigger { padding:8px 12px; border-radius:10px; border:1px solid var(--el-border-color); background: var(--el-fill-color-blank); color: var(--el-text-color-primary); cursor:pointer; transition: all .12s ease; }
.menu-trigger:hover { background: var(--el-fill-color-light); }
.menu { position:absolute; top:110%; left:0; min-width:160px; background: var(--el-bg-color); border:1px solid var(--el-border-color); border-radius:10px; box-shadow:0 12px 26px rgba(0,0,0,0.12); padding:6px; display:flex; flex-direction:column; gap:4px; z-index:300; }
.menu-item { padding:8px 10px; text-align:left; border:1px solid transparent; border-radius:8px; background: transparent; color: var(--el-text-color-primary); cursor:pointer; transition: background .12s ease, transform .12s ease; }
.menu-item:hover { background: var(--el-fill-color-light); transform: translateY(-1px); }
.file-item { position:relative; overflow:hidden; }
.file-item input { position:absolute; inset:0; opacity:0; cursor:pointer; }
.menu-label { font-size:12px; color: var(--el-text-color-secondary); }
.selector-select { width: 160px; }
.selector-select :deep(.el-input__wrapper) { border-radius:10px; border:1px solid var(--el-border-color); background: var(--el-fill-color-blank); box-shadow:0 6px 18px rgba(0,0,0,0.06); }
.selector-select :deep(.el-input__inner) { color: var(--el-text-color-primary); font-weight:500; }
.selector-select :deep(.el-select__caret) { color: var(--el-text-color-secondary); }
.blockly-select-popper { background: var(--el-bg-color); border:1px solid var(--el-border-color); box-shadow:0 12px 26px rgba(0,0,0,0.12); border-radius:10px; }
.blockly-select-popper .el-select-dropdown__item { color: var(--el-text-color-primary); }
.blockly-select-popper .el-select-dropdown__item.hover { background: var(--el-fill-color-light); }
.blockly-select-popper .el-select-dropdown__item.selected { font-weight:600; color: var(--el-color-primary); }
.spacer { flex:1; }
.name-save { display:flex; align-items:center; gap:8px; }
.save-status-group { display: flex; flex-direction: column; justify-content: center; gap: 2px; }
.name-input { width:220px; height:36px; border:1px solid var(--el-border-color); border-radius:10px; padding:0 10px; background: var(--el-fill-color-blank); color: var(--el-text-color-primary); }
.primary-btn { height:36px; padding:0 14px; border:none; border-radius:10px; background: var(--el-color-primary); color: var(--el-color-white); cursor:pointer; box-shadow:0 8px 18px rgba(0,0,0,0.08); transition: transform .12s ease, opacity .12s ease; }
.primary-btn:hover { opacity:0.94; transform: translateY(-1px); }
.primary-btn:disabled { opacity:0.6; cursor:not-allowed; box-shadow:none; }
.save-btn { height:36px; padding:0 14px; border:none; border-radius:10px; background: var(--el-color-primary); color: var(--el-color-white); cursor:pointer; box-shadow:0 8px 18px rgba(0,0,0,0.08); transition: transform .12s ease, opacity .12s ease; }
.save-btn:hover { opacity:0.94; transform: translateY(-1px); }
.save-btn:disabled { opacity:0.6; cursor:not-allowed; box-shadow:none; }
.auto-toggle { display:flex; align-items:center; gap:4px; font-size:12px; color: var(--el-text-color-secondary); }
.save-status { font-size:12px; color: var(--el-text-color-secondary); }
.save-status.error { color: var(--el-color-danger); }
.content { display:grid; grid-template-columns: minmax(0,3fr) minmax(0,1fr); gap:12px; margin-top:12px; height: calc(100vh - 210px); }
.left { height:100%; background: var(--el-bg-color); border:1px solid var(--el-border-color); border-radius:12px; padding:8px; overflow:hidden; }
.right { height:100%; background: var(--el-bg-color); border:1px solid var(--el-border-color); border-radius:12px; padding:8px; display:flex; flex-direction:column; gap:8px; }
.code { width:100%; flex:1; border:1px solid var(--el-border-color); border-radius:10px; padding:10px; background: var(--el-fill-color-blank); color: var(--el-text-color-primary); font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace; resize:none; }

.terminal-panel {
  height: 200px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color);
  border-radius: 10px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.terminal-header {
  background: var(--el-fill-color-light);
  color: var(--el-text-color-primary);
  padding: 8px 12px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  font-weight: bold;
  border-bottom: 1px solid var(--el-border-color);
  user-select: none;
}
.terminal-close {
  background: transparent;
  border: none;
  color: var(--el-text-color-regular);
  cursor: pointer;
  font-size: 18px;
  line-height: 1;
}
.terminal-close:hover {
  color: var(--el-text-color-primary);
}
.terminal-output {
  flex: 1;
  margin: 0;
  padding: 10px;
  overflow: auto;
  background: #0b1220;
  color: #e6f2ff;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
  font-size: 13px;
  white-space: pre-wrap;
  word-break: break-word;
}

.name-dialog-mask { position:fixed; inset:0; background:rgba(0,0,0,0.5); display:flex; align-items:center; justify-content:center; z-index:100; }
.name-dialog { width:420px; max-width:90vw; background: var(--el-bg-color); border-radius:12px; padding:14px; border:1px solid var(--el-border-color); box-shadow:0 10px 30px rgba(0,0,0,0.18); }
.name-title { font-weight:600; margin-bottom:8px; color: var(--el-text-color-primary); }
.name-actions { display:flex; gap:8px; justify-content:flex-end; margin-top:12px; }
.btn { padding:8px 12px; border-radius:10px; border:1px solid var(--el-border-color); background: var(--el-fill-color-blank); cursor:pointer; }
.btn:hover { background: var(--el-fill-color-light); }

@media (max-width: 1200px) { .content { grid-template-columns: 1fr; } .right { height:320px; } .code { height:300px; } }
</style>
