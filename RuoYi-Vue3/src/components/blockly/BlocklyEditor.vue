<template>
  <div class="blockly-editor">
    <div ref="blocklyDiv" class="blockly-workspace"></div>
  </div>
</template>

<script setup>
import { onMounted, onBeforeUnmount, ref, watch } from 'vue'
import * as Blockly from 'blockly/core'
import 'blockly/blocks'
import { javascriptGenerator } from 'blockly/javascript'
import { pythonGenerator } from 'blockly/python'
import MCL from '@/blockly/blockly-mcl.js'
import { applyAllPatches } from '@/blockly/utils/blockly-patches.js'

// 引入自定义积木与生成器
import '@/blockly/blocks/crypto-blocks.js'
import '@/blockly/generators/crypto-mcl-generators.js'
import '@/blockly/generators/system-mcl-generators.js'
import '@/blockly/generators/crypto-python-generators.js'
import '@/blockly/generators/crypto-javascript-generators.js'


// 引入已有的生成器定制
import '@/blockly/blockly-javascript-custom.js'
import '@/blockly/blockly-python-custom.js'

const emit = defineEmits(['update:code', 'update:xml'])
const props = defineProps({
  initialXml: { type: String, default: '<xml xmlns="https://developers.google.com/blockly/xml"></xml>' },
  codeLanguage: { type: String, default: 'mcl' },
  algorithmType: { type: String, default: 'unknown' }
})

const blocklyDiv = ref(null)
let workspace = null

const toolboxXmlOld = `
<xml xmlns="https://developers.google.com/blockly/xml" style="display: none">
  <category name="逻辑" colour="#5C81A6">
    <block type="logic_compare"></block>
    <block type="logic_operation"></block>
    <block type="logic_negate"></block>
    <block type="logic_boolean"></block>
    <block type="logic_null"></block>
    <block type="logic_ternary"></block>
  </category>
  <category name="循环" colour="#5CA65C">
    <block type="controls_repeat_ext"></block>
    <block type="controls_whileUntil"></block>
    <block type="controls_for"></block>
    <block type="controls_forEach"></block>
    <block type="controls_flow_statements"></block>
  </category>
  <category name="数学" colour="#5C68A6">
    <block type="math_number"></block>
    <block type="math_arithmetic"></block>
    <block type="math_single"></block>
    <block type="math_trig"></block>
    <block type="math_constant"></block>
    <block type="math_modulo"></block>
    <block type="math_constrain"></block>
    <block type="math_random_int"></block>
    <block type="math_random_float"></block>
  </category>
  <category name="文本" colour="#5BA58C">
    <block type="text"></block>
    <block type="text_join"></block>
    <block type="text_append"></block>
    <block type="text_length"></block>
    <block type="text_isEmpty"></block>
    <block type="text_indexOf"></block>
    <block type="text_charAt"></block>
    <block type="text_getSubstring"></block>
    <block type="text_changeCase"></block>
    <block type="text_trim"></block>
    <block type="text_print"></block>
  </category>
  <category name="列表" colour="#745BA5">
    <block type="lists_create_with"></block>
    <block type="lists_create_empty"></block>
    <block type="lists_repeat"></block>
    <block type="lists_length"></block>
    <block type="lists_isEmpty"></block>
    <block type="lists_indexOf"></block>
    <block type="lists_getIndex"></block>
    <block type="lists_setIndex"></block>
    <block type="lists_getSublist"></block>
    <block type="lists_split"></block>
    <block type="lists_sort"></block>
  </category>
  <category name="变量" colour="#A65C81" custom="VARIABLE"></category>
  <category name="函数" colour="#A6745C" custom="PROCEDURE"></category>
  <category name="密码学" colour="#A65C5C">
    <!-- 基础与表达式 -->
    <block type="crypto_number"></block>
    <block type="crypto_assign"></block>
    <block type="crypto_expr_infix"></block>
    <block type="crypto_get_text"></block>
    <block type="crypto_bitwise_expr"></block>
    <block type="crypto_bitwise_not32"></block>
    <block type="crypto_not"></block>
    <block type="crypto_xor"></block>
    <block type="crypto_rotate_left"></block>
    <block type="crypto_logic_compound"></block>
    <block type="crypto_mod_inverse"></block>
    <block type="crypto_sbox"></block>
    <block type="crypto_sbox_def"></block>
    <block type="crypto_sbox_4x4"></block>
    <block type="crypto_sbox_8x8"></block>
    <block type="crypto_sbox_16x16"></block>
    <block type="crypto_sm4_sbox_sub"></block>
    <block type="crypto_iterate"></block>
    <block type="crypto_bit_length"></block>
    <block type="crypto_partition_to_array"></block>
    <block type="crypto_convert_to_int"></block>
    <block type="crypto_load_curve_params"></block>
    <block type="crypto_load_point"></block>
    <block type="crypto_point_double"></block>
    <block type="crypto_ecc_add"></block>
    <block type="crypto_ecc_multiply"></block>
    <block type="crypto_sm3_pad_text"></block>
    <block type="crypto_sm3_pad_hex"></block>
    <block type="crypto_sm3_pad"></block>
    <block type="crypto_sm3_compress"></block>
    <block type="crypto_sha256_pad"></block>
    <block type="crypto_sha256_pad_hex"></block>
  </category>
</xml>`

const toolboxXml = `
<xml xmlns="https://developers.google.com/blockly/xml" style="display: none">
  <category name="控制流编排" colour="#5C81A6">
    <block type="logic_compare"></block>
    <block type="logic_operation"></block>
    <block type="logic_negate"></block>
    <block type="logic_boolean"></block>
    <block type="logic_ternary"></block>
    <block type="logic_null"></block>
    <block type="crypto_assign"></block>
    <block type="controls_repeat_ext"></block>
    <block type="controls_whileUntil"></block>
    <block type="controls_for"></block>
    <block type="controls_forEach"></block>
    <block type="controls_flow_statements"></block>
    <block type="crypto_iterate"></block>
  </category>
  <category name="基础变量" colour="#A65C81" custom="VARIABLE">
    <block type="crypto_number"></block>
  </category>
  <category name="基础数学" colour="#5C68A6">
    <block type="math_number"></block>
    <block type="math_arithmetic"></block>
    <block type="math_single"></block>
    <block type="math_trig"></block>
    <block type="math_constant"></block>
    <block type="math_modulo"></block>
    <block type="math_constrain"></block>
    <block type="math_random_int"></block>
    <block type="math_random_float"></block>
  </category>
  <category name="数组空间" colour="#745BA5">
    <block type="lists_create_with"></block>
    <block type="lists_create_empty"></block>
    <block type="lists_repeat"></block>
    <block type="lists_length"></block>
    <block type="lists_isEmpty"></block>
    <block type="lists_indexOf"></block>
    <block type="lists_getIndex"></block>
    <block type="lists_setIndex"></block>
    <block type="lists_getSublist"></block>
    <block type="lists_split"></block>
    <block type="lists_sort"></block>
    <block type="crypto_partition_to_array"></block>
  </category>
  <category name="消息处理空间" colour="#5BA58C">
    <block type="text"></block>
    <block type="crypto_get_text"></block>
    <block type="text_join"></block>
    <block type="text_append"></block>
    <block type="text_length"></block>
    <block type="text_isEmpty"></block>
    <block type="text_indexOf"></block>
    <block type="text_charAt"></block>
    <block type="text_getSubstring"></block>
    <block type="text_changeCase"></block>
    <block type="text_trim"></block>
    <block type="text_print"></block>
    <block type="crypto_bit_length"></block>
    <block type="crypto_convert_to_int"></block>
  </category>
  <category name="逻辑运算单元" colour="#5CA65C">
    <block type="crypto_expr_infix"></block>
    <block type="crypto_bitwise_expr"></block>
    <block type="crypto_bitwise_not32"></block>
    <block type="crypto_not"></block>
    <block type="crypto_xor"></block>
    <block type="crypto_logic_compound"></block>
    <block type="crypto_rotate_left"></block>
    <block type="crypto_rotate_left_op"></block>
  </category>
  <category name="非线性运算单元" colour="#A65C5C">
    <block type="crypto_sbox"></block>
    <block type="crypto_sbox_def"></block>
    <block type="crypto_sbox_4x4"></block>
    <block type="crypto_sbox_8x8"></block>
    <block type="crypto_sbox_16x16"></block>
    <block type="crypto_sbox_configurable"></block>
    <block type="crypto_sm4_sbox_sub"></block>
  </category>
  <category name="哈希与填充单元" colour="#8E44AD">
    <block type="crypto_sm3_pad_text"></block>
    <block type="crypto_sm3_pad_hex"></block>
    <block type="crypto_sm3_pad"></block>
    <block type="crypto_sm3_compress"></block>
    <block type="crypto_sha256_pad"></block>
    <block type="crypto_sha256_pad_hex"></block>
  </category>
  <category name="数论与密钥推导单元" colour="#D35400">
    <block type="crypto_mod_inverse"></block>
  </category>
  <category name="椭圆曲线运算单元" colour="#16A085">
    <block type="crypto_load_curve_params"></block>
    <block type="crypto_load_point"></block>
    <block type="crypto_point_double"></block>
    <block type="crypto_ecc_add"></block>
    <block type="crypto_ecc_multiply"></block>
  </category>
  <category name="函数封装空间" colour="#A6745C" custom="PROCEDURE"></category>
</xml>`

function initWorkspace() {
  applyAllPatches(Blockly)
  workspace = Blockly.inject(blocklyDiv.value, {
    toolbox: toolboxXml,
    renderer: 'zelos',
    media: '/blockly/media/',
    theme: Blockly.Themes.Classic,
    scrollbars: true,
    trashcan: true,
    comments: true,
    sounds: false,
    zoom: { controls: true, wheel: true, startScale: 1, maxScale: 2, minScale: 0.5, scaleSpeed: 1.1 },
  })

  let updateTimeout = null
  workspace.addChangeListener((event) => {
    if (updateTimeout) clearTimeout(updateTimeout)
    const isDrag = event && (event.type === Blockly.Events.BLOCK_DRAG || (event.type === Blockly.Events.BLOCK_MOVE && event.reason === 'drag'))
    updateTimeout = setTimeout(() => {
      const code = generateCode(props.codeLanguage)
      emit('update:code', code)
      try {
        const xmlDom = Blockly.Xml.workspaceToDom(workspace)
        const xmlText = (Blockly.utils && Blockly.utils.xml && Blockly.utils.xml.domToText)
          ? Blockly.utils.xml.domToText(xmlDom)
          : Blockly.Xml.domToText(xmlDom)
        emit('update:xml', xmlText)
      } catch (e) {
        emit('update:xml', '<!-- XML生成失败 -->')
      }
      updateTimeout = null
    }, isDrag ? 500 : 150)
  })

  if (props.initialXml) {
    importXml(props.initialXml)
  }
}

function generateCode(lang = 'mcl') {
  if (!workspace) return ''
  const algoHint = String(props.algorithmType || 'unknown').toLowerCase()
  switch (lang) {
    case 'python':
      pythonGenerator.algorithmTypeHint = algoHint
      return pythonGenerator.workspaceToCode(workspace)
    case 'javascript':
      return javascriptGenerator.workspaceToCode(workspace)
    case 'mcl':
    default:
      return MCL.workspaceToCode(workspace)
  }
}

function clearWorkspace() {
  if (workspace) workspace.clear()
}

function zoomIn() {
  if (workspace) workspace.setScale(workspace.getScale() * 1.1)
}

function zoomOut() {
  if (workspace) workspace.setScale(workspace.getScale() / 1.1)
}

function resetZoom() {
  if (workspace) workspace.setScale(1)
}

function exportXml() {
  const xmlDom = Blockly.Xml.workspaceToDom(workspace)
  return Blockly.Xml.domToText(xmlDom)
}

function getXmlText() {
  try {
    const xmlDom = Blockly.Xml.workspaceToDom(workspace)
    const toText = (Blockly.utils && Blockly.utils.xml && Blockly.utils.xml.domToText)
      ? Blockly.utils.xml.domToText(xmlDom)
      : Blockly.Xml.domToText(xmlDom)
    return toText
  } catch (e) { return '' }
}

function downloadWorkspace() {
  try {
    const xmlText = getXmlText()
    const blob = new Blob([xmlText], { type: 'application/xml' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'blockly_workspace.xml'
    document.body.appendChild(a)
    a.click()
    setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url) }, 0)
  } catch {}
}

// 更稳健的XML解析：优先使用Blockly的解析器，失败则回退到DOMParser，并自动包裹根节点
function safeParseXmlOrState(text) {
  let src = (text || '').replace(/^\uFEFF/, '').trim()
  if (!src) throw new Error('Empty XML text')

  // 如果是序列化的JSON状态，直接返回
  if (src.startsWith('{')) {
    try {
      const state = JSON.parse(src)
      return { kind: 'state', value: state }
    } catch {
      // 继续按XML处理
    }
  }

  // 如果缺少<xml>根，但包含<block>，自动包裹
  const hasXmlTag = /^<\s*xml(\s+[^>]*)?>/i.test(src)
  if (!hasXmlTag && /<\s*block[\s>]/i.test(src)) {
    src = `<xml xmlns="https://developers.google.com/blockly/xml">${src}</xml>`
  }

  // 先尝试Blockly自带解析器
  try {
    const textToDom =
      (Blockly.Xml && Blockly.Xml.textToDom) ||
      (Blockly.utils && Blockly.utils.xml && Blockly.utils.xml.textToDom)
    if (typeof textToDom === 'function') {
      const dom = textToDom(src)
      return { kind: 'xml', value: dom }
    }
  } catch (e) {
    // 继续尝试DOMParser
  }

  // 回退：修复孤立的&符号并移除非法控制字符后使用DOMParser
  src = src.replace(/&(?!amp;|lt;|gt;|quot;|apos;)/g, '&amp;')
  src = src.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')

  const parser = new DOMParser()
  const doc = parser.parseFromString(src, 'text/xml')
  if (doc.getElementsByTagName('parsererror').length) {
    throw new Error('DOMParser was unable to parse')
  }
  return { kind: 'xml', value: doc }
}

function importXml(xmlText) {
  try {
    const parsed = safeParseXmlOrState(xmlText)
    const clearAndLoad = Blockly.Xml && Blockly.Xml.clearWorkspaceAndLoadFromXml
    const domToWorkspace = Blockly.Xml && Blockly.Xml.domToWorkspace

    if (parsed.kind === 'state') {
      // v10+ 工作区序列化加载
      Blockly.serialization && Blockly.serialization.workspaces && Blockly.serialization.workspaces.load(parsed.value, workspace)
      return true
    }

    const xmlDom = parsed.value
    if (typeof clearAndLoad === 'function') {
      clearAndLoad(xmlDom, workspace)
    } else if (typeof domToWorkspace === 'function') {
      workspace && workspace.clear()
      domToWorkspace(xmlDom, workspace)
    } else {
      throw new Error('XML workspace loader not available')
    }
    return true
  } catch (e) {
    console.error('Import XML failed:', e, '\nPreview:', String(xmlText || '').slice(0, 200))
    return false
  }
}

// 本地文件导入：读取文本后复用 importXml
async function handleFileUpload(file) {
  if (!file) return false
  try {
    const content = await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = (e) => resolve(e.target.result)
      reader.onerror = reject
      reader.readAsText(file)
    })
    return importXml(String(content || ''))
  } catch (e) {
    console.error('Read file failed:', e)
    return false
  }
}

onMounted(() => {
  initWorkspace()
})

onBeforeUnmount(() => {
  if (workspace) {
    workspace.dispose()
    workspace = null
  }
})

watch(() => props.initialXml, (newXml) => {
  if (workspace && newXml) {
    importXml(newXml)
  }
})

// 暴露给父组件调用
defineExpose({
  generateCode,
  clearWorkspace,
  exportXml,
  importXml,
  handleFileUpload,
  zoomIn,
  zoomOut,
  resetZoom,
  getXmlText,
  downloadWorkspace,
})
</script>

<style scoped>
.blockly-editor {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
}
.blockly-workspace {
  width: 100%;
  flex: 1;
  min-height: 400px;
  border: 1px solid var(--el-border-color, #dcdfe6);
  border-radius: 6px;
  overflow: hidden;
}
</style>
