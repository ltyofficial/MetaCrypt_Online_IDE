<template>
  <div class="editor-view">
  <div class="toolbar" @click.stop>
    <div class="name-save">
      <input v-model="projectName" @input="onProjectNameInput" class="name-input" placeholder="请输入项目名称" />
      <button class="save-btn" :disabled="saving" @click="onManualSave">保存</button>
      <label class="auto-toggle"><input type="checkbox" v-model="autoSaveEnabled" /> 自动保存</label>
      <span v-if="saveError" class="save-status error">{{ saveError }}</span>
      <span v-if="lastSaveTime" class="save-status">已保存 {{ lastSaveTime }}</span>
    </div>

    <div class="spacer"></div>

    <div class="menu-row">
      <div class="menu-group" @mouseenter="openMenu = 'file'" @mouseleave="closeMenus">
        <button class="menu-trigger">文件 ▾</button>
        <div v-if="openMenu === 'file'" class="menu">
          <button class="menu-item" @click="onGenerate">生成代码</button>
          <button class="menu-item" @click="onExport">导出 XML</button>
          <label class="menu-item file-item">
            导入 XML
            <input type="file" accept=".xml" @change="onImportFile($event)" />
          </label>
          <button class="menu-item" @click="onClear">清空工作区</button>
        </div>
      </div>

      <div class="menu-group">
        <label class="menu-label">语言</label>
        <el-select v-model="lang" @change="onLanguageChange" class="selector-select" size="large" popper-class="blockly-select-popper">
          <el-option label="MCL" value="mcl" />
          <el-option label="Python" value="python" />
          <el-option label="JavaScript" value="javascript" />
        </el-select>
      </div>

      <div class="menu-group">
        <label class="menu-label">算法类型</label>
        <el-select v-model="algoType" @change="onAlgoTypeChange" class="selector-select" size="large" popper-class="blockly-select-popper">
          <el-option label="hash" value="hash" />
          <el-option label="block_cipher" value="block_cipher" />
          <el-option label="stream_cipher" value="stream_cipher" />
          <el-option label="xof" value="xof" />
          <el-option label="unknown" value="unknown" />
        </el-select>
      </div>

      <button class="primary-btn" @click="runCode">运行</button>
    </div>
  </div>
    <div class="content">
      <div class="left">
        <BlocklyEditor ref="editorRef" :initial-xml="initialXml" :code-language="lang" :algorithm-type="algoType" @update:code="onWorkspaceCode" @update:xml="onWorkspaceXml" />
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

    <!-- 运行结果弹窗 -->
    <div v-if="showRunDialog" class="run-dialog-overlay" @click.self="showRunDialog = false">
      <div class="run-dialog">
        <h4>运行结果</h4>
        <pre class="run-output">{{ runResult }}</pre>
        <div class="name-actions" style="margin-top: 15px;">
          <button class="btn" @click="showRunDialog = false">关闭</button>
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
const openMenu = ref('')
const showNameDialog = ref(false)
const nameInput = ref('')
const algoType = ref('unknown')
const primitiveName = ref('')

const showRunDialog = ref(false)
const runResult = ref('')
const pyodideReady = ref(false)
const pyodideInstance = ref(null)
const pyodideLoading = ref(false)

function closeMenus() { openMenu.value = '' }

function onLanguageChange() {
  onGenerate()
}

function onAlgoTypeChange() {
  onGenerate()
}

function onGenerate() {
  if (!editorRef.value) return
  const raw = editorRef.value.generateCode(lang.value)
  text.value = (lang.value === 'python') ? injectPrimitives(raw, algoType.value) : raw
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
    if (!ok) {
      alert('导入失败，请选择有效的XML文件')
    } else {
      // 导入视为新项目，避免覆盖旧项目
      const baseName = String(file.name || '导入项目').replace(/\.[^.]+$/, '') || '导入项目'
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
  const nameVal = (reason === 'import') ? (newName || '导入项目') : '未命名'
  projectName.value = nameVal
  localStorage.setItem('blockly-project-name', projectName.value)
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
  if (!projectName.value) onProjectNameInput()
  if (!projectName.value) projectName.value = '未命名'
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

function onWorkspaceCode(code) {
  if (lang.value === 'python') {
    text.value = injectPrimitives(code, algoType.value)
  } else {
    text.value = code
  }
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
      throw new Error('Pyodide 脚本尚未加载完成，请刷新页面重试');
    }
    pyodideInstance.value = await loadPyodide();
    pyodideReady.value = true;
    console.log('Pyodide初始化成功');
  } catch (error) {
    console.error('Pyodide初始化失败:', error);
    throw error;
  } finally {
    pyodideLoading.value = false;
  }
};

// 运行代码统筹函数
async function runCode() {
  if (lang.value === 'mcl') {
    alert('MCL 语言是中间表示语言，无法在浏览器中直接运行，请生成 JS 或 Python 代码。');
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
    runResult.value = output || '[无输出]';
  } catch (e) {
    runResult.value = '错误: ' + e.message;
  }
  console.log = originalLog;
  showRunDialog.value = true;
}

// 运行 Python 代码
async function runPythonCode(codeStr) {
  if (!pyodideReady.value) {
    runResult.value = '正在初始化 Python 环境，请稍候...\n这可能需要几秒钟时间。';
    showRunDialog.value = true;
    try {
      await initPyodide();
    } catch (error) {
      runResult.value = 'Python 环境初始化失败: ' + error.message;
      return;
    }
    if (!pyodideReady.value) {
      runResult.value = 'Python 环境初始化失败';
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
    
    runResult.value = output || '[无输出]';
  } catch (error) {
    runResult.value = '错误: ' + error.message;
  }
  
  showRunDialog.value = true;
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
.right { height:100%; background: var(--el-bg-color); border:1px solid var(--el-border-color); border-radius:12px; padding:8px; display:flex; }
.code { width:100%; height:100%; border:1px solid var(--el-border-color); border-radius:10px; padding:10px; background: var(--el-fill-color-blank); color: var(--el-text-color-primary); font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace; resize:none; }
.run-output { max-height:50vh; overflow:auto; border:1px solid var(--el-border-color); border-radius:10px; padding:8px; background:#0b1220; color:#e6f2ff; }
.name-dialog-mask { position:fixed; inset:0; background:rgba(0,0,0,0.5); display:flex; align-items:center; justify-content:center; z-index:100; }
.name-dialog { width:420px; max-width:90vw; background: var(--el-bg-color); border-radius:12px; padding:14px; border:1px solid var(--el-border-color); box-shadow:0 10px 30px rgba(0,0,0,0.18); }
.name-title { font-weight:600; margin-bottom:8px; color: var(--el-text-color-primary); }
.name-actions { display:flex; gap:8px; justify-content:flex-end; margin-top:12px; }
.btn { padding:8px 12px; border-radius:10px; border:1px solid var(--el-border-color); background: var(--el-fill-color-blank); cursor:pointer; }
.btn:hover { background: var(--el-fill-color-light); }

/* 运行弹窗样式 */
.run-dialog-overlay {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
}

.run-dialog {
  background: #fff;
  padding: 24px 20px 16px 20px;
  border-radius: 8px;
  min-width: 400px;
  max-width: 80vw;
  box-shadow: 0 2px 16px rgba(0,0,0,0.18);
}

.run-dialog h4 {
  margin-top: 0;
  margin-bottom: 10px;
  color: #333;
}

.run-dialog .run-output {
  background: #282c34;
  color: #abb2bf;
  padding: 10px;
  border-radius: 4px;
  max-height: 400px;
  overflow: auto;
  font-family: "Consolas", "Fira Code", monospace;
  font-size: 14px;
  white-space: pre-wrap;
  word-break: break-word;
}
@media (max-width: 1200px) { .content { grid-template-columns: 1fr; } .right { height:320px; } .code { height:300px; } }
</style>
