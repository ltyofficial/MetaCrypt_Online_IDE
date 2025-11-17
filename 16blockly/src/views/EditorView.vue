<template>
  <div class="editor-page">
    <header class="editor-header">
      <h1>MetaCrypto可视化编程平台</h1>
      <div class="language-selector">
        <label>代码生成器: </label>
        <select v-model="selectedLanguage">
          <option value="python">Python</option>
          <option value="javascript">JavaScript</option>
          <option value="mcl">MCL</option>
        </select>
      </div>
      <div class="actions">
        <label class="btn btn-secondary">
          导入XML
          <input type="file" @change="handleFileUpload($event)" accept=".xml" class="hidden-input">
        </label>
        <span v-if="lastSaveTime" class="save-status">已于{{ lastSaveTime }}保存</span>
        <span v-if="saveError" class="save-status error">{{ saveError }}</span>
        <button class="btn btn-primary" @click="downloadWorkspace">导出XML</button>
        <button class="btn btn-success" @click="generateCode">生成{{ languageTitle }}代码</button>
        <button class="btn btn-danger" @click="clearWorkspace">清空工作区</button>
        <button class="btn btn-primary" @click="manualSave">保存项目</button>
        <label style="display:flex; align-items:center; gap:6px; margin-left:8px;">
          <input type="checkbox" v-model="autoSaveEnabled" /> 自动保存
        </label>
      </div>
    </header>

    <main class="editor-main">
      <div class="blockly-container">
        <BlocklyEditor
          ref="blocklyEditor"
          :initial-xml="initialXml"
          :codeLanguage="selectedLanguage"
          @update:code="updateCode"
          @update:xml="updateXml"
        />
      </div>
      <div class="code-container">
        <h3>生成的{{ languageTitle }}代码</h3>
        <div class="code-scroll"><pre>{{ code }}</pre></div>
        <button v-if="selectedLanguage === 'javascript'" class="btn btn-run" @click="runJsCode">运行</button>
        <button v-if="selectedLanguage === 'python'" class="btn btn-run" @click="runPythonCode" :disabled="pyodideLoading">
          {{ pyodideLoading ? '初始化中...' : '运行' }}
        </button>
        <div v-if="showRunDialog" class="run-dialog-overlay" @click.self="showRunDialog = false">
          <div class="run-dialog">
            <h4>运行结果</h4>
            <div class="code-scroll run-output"><pre>{{ runResult }}</pre></div>
            <button class="btn btn-secondary" @click="showRunDialog = false">关闭</button>
          </div>
        </div>
        <!-- 首次保存命名对话框 -->
        <div v-if="showNameDialog" class="run-dialog-overlay" @click.self="cancelNameDialog">
          <div class="run-dialog">
            <h4>项目命名</h4>
            <input v-model="nameInput" class="name-input" placeholder="请输入项目名（留空默认“未命名”）" />
            <div style="display:flex; gap:8px; justify-content:flex-end; margin-top:12px;">
              <button class="btn btn-secondary" @click="cancelNameDialog">取消</button>
              <button class="btn btn-primary" @click="confirmNameAndSave">确认并保存</button>
            </div>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<script>
import { ref, computed, onMounted } from 'vue'
import BlocklyEditor from '../components/BlocklyEditor.vue'
// 在视图层集中加载自定义块与生成器扩展（v10 风格）
import '../blockly-python-custom.js'
import '../blockly-javascript-custom.js'
import '../blocks/crypto-blocks.js'
import '../generators/crypto-python-generators.js'
import '../generators/crypto-javascript-generators.js'
import '../generators/crypto-mcl-generators.js'
import '../generators/system-mcl-generators.js'
import { saveProject, getProject } from '../api/project'

export default {
  components: { BlocklyEditor },
  setup() {
    const blocklyEditor = ref(null)
    const code = ref('// 拖放块后将显示生成的代码')
    const xml = ref('')
    const initialXml = ref('<xml xmlns="https://developers.google.com/blockly/xml"></xml>')
    const selectedLanguage = ref('python')
    const showRunDialog = ref(false)
    const runResult = ref('')
    const pyodideReady = ref(false)
    const pyodideInstance = ref(null)
    const pyodideLoading = ref(false)
    const autoSaveEnabled = ref(true)
    const saving = ref(false)
    const lastSaveTime = ref('')
    const projectId = ref(localStorage.getItem('blockly-project-id') || '')
    const projectName = ref(localStorage.getItem('blockly-project-name') || '')
    const showNameDialog = ref(false)
    const nameInput = ref('')
    const saveError = ref('')
    const isLoggedIn = ref(!!localStorage.getItem('token'))

    const languageTitle = computed(() => {
      if (selectedLanguage.value === 'python') return 'Python'
      if (selectedLanguage.value === 'javascript') return 'JavaScript'
      if (selectedLanguage.value === 'mcl') return 'MCL'
      return selectedLanguage.value
    })

    const handleFileUpload = (event) => {
      const file = event.target.files[0]
      if (file && blocklyEditor.value) {
        blocklyEditor.value.handleFileUpload(file).catch(err => console.error('文件导入错误:', err))
      }
    }
    const downloadWorkspace = () => { blocklyEditor.value?.downloadWorkspace() }
    const generateCode = () => { code.value = blocklyEditor.value?.generateCode() || '' }
    const clearWorkspace = () => { blocklyEditor.value?.clearWorkspace(); code.value = '// 工作区已清空' }
    const updateCode = (newCode) => { code.value = newCode || '// 无代码'; scheduleAutoSave() }
    const updateXml = (newXml) => { xml.value = newXml; scheduleAutoSave() }

    const ensureProjectId = () => {
      if (!projectId.value) {
        const s4 = () => Math.floor((1 + Math.random()) * 0x10000).toString(16).substring(1)
        projectId.value = `${s4()}${s4()}-${s4()}-${s4()}-${s4()}-${s4()}${s4()}${s4()}`
        localStorage.setItem('blockly-project-id', projectId.value)
      }
      return projectId.value
    }

    const loadProject = async () => {
      try {
        const pid = ensureProjectId()
        const res = await getProject(pid)
        if (res && res.code === 200 && res.data) {
          const meta = res.data.metadata || {}
          if (meta.language) selectedLanguage.value = meta.language
          if (meta.xml) initialXml.value = meta.xml
          if (meta.name) {
            projectName.value = meta.name
            localStorage.setItem('blockly-project-name', meta.name)
          }
        } else {
          initialXml.value = '<xml xmlns="https://developers.google.com/blockly/xml"></xml>'
        }
      } catch (e) {
        console.error('加载项目失败', e)
        initialXml.value = '<xml xmlns="https://developers.google.com/blockly/xml"></xml>'
      }
    }

    let autoSaveTimer = null
    const scheduleAutoSave = () => {
      if (!autoSaveEnabled.value || !isLoggedIn.value) return
      if (autoSaveTimer) clearTimeout(autoSaveTimer)
      autoSaveTimer = setTimeout(() => { doSave(true) }, 1500)
    }

    const manualSave = async () => {
      if (!projectName.value) {
        nameInput.value = ''
        showNameDialog.value = true
        return
      }
      await doSave(false)
    }

    const cancelNameDialog = () => { showNameDialog.value = false }
    const confirmNameAndSave = async () => {
      const name = (nameInput.value || '').trim() || '未命名'
      projectName.value = name
      localStorage.setItem('blockly-project-name', name)
      showNameDialog.value = false
      await doSave(false)
    }

    const doSave = async (isAuto) => {
      if (saving.value || !blocklyEditor.value || !isLoggedIn.value) {
        if (!isLoggedIn.value && !isAuto) {
          saveError.value = '请先登录'
          setTimeout(() => { saveError.value = '' }, 3000)
        }
        return
      }
      try {
        saving.value = true
        const pid = ensureProjectId()
        const pyCode = blocklyEditor.value.generateCode('python') || ''
        const jsCode = blocklyEditor.value.generateCode('javascript') || ''
        const mclCode = blocklyEditor.value.generateCode('mcl') || ''
        const xmlText = blocklyEditor.value.getXmlText() || xml.value || ''
        // 后端采用 Pydantic 的 camelCase 别名校验，需使用驼峰字段
        const payload = {
          projectId: pid,
          pythonCode: pyCode,
          jsCode: jsCode,
          mclCode: mclCode,
          metadata: { name: projectName.value || '未命名', language: selectedLanguage.value, xml: xmlText, savedAt: new Date().toISOString() }
        }
        const res = await saveProject(payload)
        if (res && res.code === 200) {
          lastSaveTime.value = new Date().toLocaleTimeString()
          setTimeout(() => { lastSaveTime.value = '' }, 5000)
        }
      } catch (e) {
        console.error('保存失败', e)
        const code = e && (e.code ?? e.status)
        if (code === 401 || code === 403) {
          saveError.value = '无权限，请重新登录'
        } else {
          saveError.value = '保存失败，请检查网络'
        }
        setTimeout(() => { saveError.value = '' }, 3000)
      } finally {
        saving.value = false
      }
    }

    const initPyodide = async () => {
      if (pyodideReady.value || pyodideLoading.value) return
      pyodideLoading.value = true
      try {
        pyodideInstance.value = await loadPyodide()
        pyodideReady.value = true
      } finally { pyodideLoading.value = false }
    }

    const runPythonCode = async () => {
      if (!pyodideReady.value) { showRunDialog.value = true; await initPyodide() }
      try {
        pyodideInstance.value.runPython(`\nimport sys\nfrom io import StringIO\nsys.stdout = StringIO()`)
        const result = pyodideInstance.value.runPython(code.value)
        const stdout = pyodideInstance.value.runPython('sys.stdout.getvalue()')
        let output = stdout || ''
        if (result !== undefined && result !== null) output += String(result) + '\n'
        runResult.value = output || '[无输出]'
      } catch (e) { runResult.value = '错误: ' + e.message }
      showRunDialog.value = true
    }

    const runJsCode = () => {
      let output = ''
      const originalLog = console.log
      console.log = function(...args) { output += args.map(a => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ') + '\n'; originalLog.apply(console, args) }
      try { const result = eval(code.value); if (result !== undefined) output += String(result) + '\n'; runResult.value = output || '[无输出]' }
      catch (e) { runResult.value = '错误: ' + e.message }
      console.log = originalLog
      showRunDialog.value = true
    }

    onMounted(() => { loadProject().catch(err => console.error(err)) })

    return { blocklyEditor, code, xml, initialXml, selectedLanguage, languageTitle, handleFileUpload, downloadWorkspace, generateCode, clearWorkspace, updateCode, updateXml, showRunDialog, runResult, runJsCode, runPythonCode, pyodideReady, pyodideLoading, initPyodide, autoSaveEnabled, manualSave, lastSaveTime, showNameDialog, nameInput, confirmNameAndSave, cancelNameDialog, saveError }
  }
}
</script>

<style scoped>
.editor-page { display:flex; flex-direction:column; height:100%; }
.editor-header { display:flex; align-items:center; gap:16px; padding:12px 16px; border-bottom:1px solid #182243; }
.editor-header h1 { font-size:18px; }
.language-selector select { height:32px; border-radius:8px; background:#0b1220; color:#cfe3ff; border:1px solid #334155; }
.actions { margin-left:auto; display:flex; gap:8px; }
.btn { height:32px; border-radius:8px; cursor:pointer; padding:0 10px; }
.btn-secondary { background:transparent; border:1px solid #334155; color:#cfe3ff; }
.btn-primary { background:#1f4bd6; border:none; color:#fff; }
.btn-success { background:#22c55e; border:none; color:#00131f; }
.btn-danger { background:#ef4444; border:none; color:#fff; }
.hidden-input { display:none; }
.editor-main { display:flex; height:calc(100% - 60px); }
.blockly-container { flex:1; min-width:0; border-right:1px solid #182243; }
.code-container { flex:0 1 40%; width:auto; padding:12px; display:flex; flex-direction:column; min-width:320px; }
.code-scroll { flex:1; min-height:0; overflow:auto; border:1px solid #182243; border-radius:8px; padding:8px; background:#0b1220; color:#e6f2ff; }
.code-scroll pre { margin:0; white-space:pre; }
.btn-run { margin-top:8px; height:36px; border-radius:8px; background:#2bd1ff; border:none; color:#00131f; font-weight:700; }
.save-status { font-size:13px; color:#9fb7d9; }
.save-status.error { color:#ff6b6b; }
.run-dialog-overlay { position:fixed; inset:0; background:rgba(0,0,0,0.6); display:flex; align-items:center; justify-content:center; }
.run-dialog { width:640px; max-width:90vw; max-height:80vh; background:#0f172a; color:#e6f2ff; border-radius:12px; padding:16px; display:flex; flex-direction:column; }
.run-dialog .run-output { margin-top:8px; max-height:50vh; }
.name-input { width:100%; height:32px; border-radius:8px; background:#0b1220; color:#cfe3ff; border:1px solid #334155; padding:0 8px; }
@media (max-width: 1280px) { .editor-main { gap:0; } .code-container { flex-basis: 36%; min-width:300px; } }
@media (max-width: 1100px) { .editor-main { flex-direction:column; } .code-container { width:100%; flex: 0 0 auto; border-top:1px solid #182243; } .blockly-container { min-height:60vh; } }
</style>