<template>
  <div class="blockly-editor">
    <div ref="blocklyDiv" class="blockly-workspace"></div>
  </div>
</template>

<script setup>
import { onMounted, onBeforeUnmount, ref, watch } from 'vue'
import * as Blockly from 'blockly'
import 'blockly/blocks'
import { javascriptGenerator } from 'blockly/javascript'
import { pythonGenerator } from 'blockly/python'
import MCL from '@/blockly/blockly-mcl.js'
import { applyAllPatches } from '@/blockly/utils/blockly-patches.js'

// 寮曞叆鑷畾涔夌Н鏈ㄤ笌鐢熸垚鍣?
import '@/blockly/blocks/crypto-blocks.js'
import '@/blockly/generators/crypto-mcl-generators.js'
import '@/blockly/generators/system-mcl-generators.js'
import '@/blockly/generators/crypto-python-generators.js'
import '@/blockly/generators/crypto-javascript-generators.js'


// 寮曞叆宸叉湁鐨勭敓鎴愬櫒瀹氬埗
import '@/blockly/blockly-javascript-custom.js'
import '@/blockly/blockly-python-custom.js'

const emit = defineEmits(['update:code', 'update:xml'])
const props = defineProps({
  initialXml: { type: String, default: '<xml xmlns="https://developers.google.com/blockly/xml"></xml>' },
  codeLanguage: { type: String, default: 'javascript' }
})
const blocklyDiv = ref(null)
let workspace = null

const toolbox = {
  kind: 'categoryToolbox',
  contents: [
    {
      kind: 'category',
      name: 'Control Flow',
      colour: '#5C81A6',
      contents: [
        { kind: 'block', type: 'logic_compare' },
        { kind: 'block', type: 'logic_operation' },
        { kind: 'block', type: 'logic_negate' },
        { kind: 'block', type: 'logic_boolean' },
        { kind: 'block', type: 'logic_ternary' },
        { kind: 'block', type: 'logic_null' },
        { kind: 'block', type: 'crypto_assign' },
        { kind: 'block', type: 'controls_if' },
        { kind: 'block', type: 'controls_repeat_ext' },
        { kind: 'block', type: 'controls_whileUntil' },
        { kind: 'block', type: 'controls_for' },
        { kind: 'block', type: 'controls_forEach' },
        { kind: 'block', type: 'controls_flow_statements' },
        { kind: 'block', type: 'crypto_iterate' }
      ]
    },
    {
      kind: 'category',
      name: 'Basic Variables',
      colour: '#A65C81',
      custom: 'VARIABLE'
    },
    {
      kind: 'category',
      name: 'Basic Math',
      colour: '#5C68A6',
      contents: [
        { kind: 'block', type: 'math_number' },
        { kind: 'block', type: 'math_arithmetic' },
        { kind: 'block', type: 'math_single' },
        { kind: 'block', type: 'math_trig' },
        { kind: 'block', type: 'math_constant' },
        { kind: 'block', type: 'math_number_property' },
        { kind: 'block', type: 'math_round' },
        { kind: 'block', type: 'math_modulo' },
        { kind: 'block', type: 'math_constrain' },
        { kind: 'block', type: 'math_random_int' },
        { kind: 'block', type: 'math_random_float' }
      ]
    },
    {
      kind: 'category',
      name: 'Array Space',
      colour: '#745BA5',
      contents: [
        { kind: 'block', type: 'lists_create_with' },
        { kind: 'block', type: 'lists_create_empty' },
        { kind: 'block', type: 'lists_repeat' },
        { kind: 'block', type: 'lists_length' },
        { kind: 'block', type: 'lists_isEmpty' },
        { kind: 'block', type: 'lists_indexOf' },
        { kind: 'block', type: 'lists_getIndex' },
        { kind: 'block', type: 'lists_setIndex' },
        { kind: 'block', type: 'lists_getSublist' },
        { kind: 'block', type: 'lists_split' },
        { kind: 'block', type: 'lists_sort' },
        { kind: 'block', type: 'crypto_partition_to_array_fast5' }
      ]
    },
    {
      kind: 'category',
      name: 'Message Processing Space',
      colour: '#5BA58C',
      contents: [
        { kind: 'block', type: 'text' },
        { kind: 'block', type: 'crypto_get_text' },
        { kind: 'block', type: 'text_join' },
        { kind: 'block', type: 'text_append' },
        { kind: 'block', type: 'text_length' },
        { kind: 'block', type: 'text_isEmpty' },
        { kind: 'block', type: 'text_indexOf' },
        { kind: 'block', type: 'text_charAt' },
        { kind: 'block', type: 'text_getSubstring' },
        { kind: 'block', type: 'text_changeCase' },
        { kind: 'block', type: 'text_trim' },
        { kind: 'block', type: 'text_print' },
        { kind: 'block', type: 'crypto_bit_length' },
        { kind: 'block', type: 'crypto_convert_to_int' },
        { kind: 'block', type: 'crypto_hex_concat' },
        { kind: 'block', type: 'crypto_hex_concat_many' },
        { kind: 'block', type: 'crypto_int_to_hex_fixed' },
        { kind: 'block', type: 'crypto_hex_to_int' }
      ]
    },
    {
      kind: 'category',
      name: 'Logic Operations Units',
      colour: '#5CA65C',
      contents: [
        { kind: 'block', type: 'crypto_expr_infix' },
        { kind: 'block', type: 'crypto_bitwise_expr' },
        { kind: 'block', type: 'crypto_bitwise_not32' },
        { kind: 'block', type: 'crypto_not' },
        { kind: 'block', type: 'crypto_xor' },
        { kind: 'block', type: 'crypto_logic_compound' },
        { kind: 'block', type: 'crypto_rotate_left' },
        { kind: 'block', type: 'crypto_rotate_left_op' }
      ]
    },
    {
      kind: 'category',
      name: 'Nonlinear Operation Units',
      colour: '#A65C5C',
      contents: [
        { kind: 'block', type: 'crypto_sbox' },
        { kind: 'block', type: 'crypto_sbox_def' },
        { kind: 'block', type: 'crypto_sbox_8x8' },
        { kind: 'block', type: 'crypto_sbox_16x16' },
        { kind: 'block', type: 'crypto_sbox_configurable' },
        { kind: 'block', type: 'crypto_sm4_sbox_sub' }
      ]
    },
    {
      kind: 'category',
      name: 'Hash & Padding Units',
      colour: '#8E44AD',
      contents: [
        { kind: 'block', type: 'crypto_sm3_pad' },
        //{ kind: 'block', type: 'crypto_sm3_pad_hex' },
        { kind: 'block', type: 'crypto_sm3_pad_hex_fast' },
        //{ kind: 'block', type: 'crypto_sm3_pad_hex_fast2' },
        { kind: 'block', type: 'crypto_group_count_fast' },
        { kind: 'block', type: 'crypto_sm3_compress' },
        //{ kind: 'block', type: 'crypto_sha256_pad' },
        //{ kind: 'block', type: 'crypto_sha256_pad_hex' },
        { kind: 'block', type: 'crypto_words_to_hex_8x32' },
        { kind: 'block', type: 'crypto_sm2_za_build' }
      ]
    },
    {
      kind: 'category',
      name: 'Number Theory & Key Derivation',
      colour: '#D35400',
      contents: [
        { kind: 'block', type: 'crypto_mod_inverse' },
        { kind: 'block', type: 'crypto_mod_n_normalize' },
        { kind: 'block', type: 'crypto_hash_hex_to_int_mod_n' },
        { kind: 'block', type: 'crypto_random_scalar_mod_n' }
      ]
    },
    {
      kind: 'category',
      name: 'Elliptic Curve Operations',
      colour: '#16A085',
      contents: [
        { kind: 'block', type: 'crypto_load_curve_params' },
        { kind: 'block', type: 'crypto_load_point' },
        { kind: 'block', type: 'crypto_point_get_x' },
        { kind: 'block', type: 'crypto_point_get_y' },
        { kind: 'block', type: 'crypto_point_is_on_curve' },
        { kind: 'block', type: 'crypto_point_is_infinity' },
        { kind: 'block', type: 'crypto_point_double' },
        { kind: 'block', type: 'crypto_ecc_add' },
        { kind: 'block', type: 'crypto_ecc_multiply' },
        { kind: 'block', type: 'crypto_ecdh_public_key' },
        { kind: 'block', type: 'crypto_ecdh_shared_key' },
        { kind: 'block', type: 'crypto_sm2_sign' },
        { kind: 'block', type: 'crypto_sm2_verify' }
      ]
    },
    {
      kind: 'category',
      name: 'Function Encapsulation',
      colour: '#A6745C',
      custom: 'PROCEDURE'
    }
  ]
}

const theme = Blockly.Theme.defineTheme('customTheme', {
  base: Blockly.Themes.Classic,
  componentStyles: {
    workspaceBackgroundColour: '#ffffff',
    toolboxBackgroundColour: '#F9F9F9',
    toolboxForegroundColour: '#1C313A',
    flyoutBackgroundColour: '#F0F0F0',
    flyoutForegroundColour: '#1C313A',
    flyoutOpacity: 0.9,
    scrollbarColour: '#CCDAE0',
    scrollbarOpacity: 0.8
  }
})

function initWorkspace() {
  workspace = Blockly.inject(blocklyDiv.value, {
    toolbox: toolbox,
    theme: theme,
    scrollbars: true,
    move: {
      scrollbars: true,
      drag: true,
      wheel: true
    },
    grid: {
      spacing: 20,
      length: 3,
      colour: '#ccc',
      snap: false
    },
    zoom: {
      controls: true,
      wheel: true,
      startScale: 1,
      maxScale: 3,
      minScale: 0.3,
      scaleSpeed: 1.2
    },
    trashcan: true,
    comments: true,
    sounds: false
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
        emit('update:xml', '<!-- XML鐢熸垚澶辫触 -->')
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
  switch (lang) {
    case 'python':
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

// 鏇寸ǔ鍋ョ殑XML瑙ｆ瀽锛氫紭鍏堜娇鐢˙lockly鐨勮В鏋愬櫒锛屽け璐ュ垯鍥為€€鍒癉OMParser锛屽苟鑷姩鍖呰９鏍硅妭鐐?
function safeParseXmlOrState(text) {
  let src = (text || '').replace(/^\uFEFF/, '').trim()
  if (!src) throw new Error('Empty XML text')

  // 濡傛灉鏄簭鍒楀寲鐨凧SON鐘舵€侊紝鐩存帴杩斿洖
  if (src.startsWith('{')) {
    try {
      const state = JSON.parse(src)
      return { kind: 'state', value: state }
    } catch {
      // 缁х画鎸塜ML澶勭悊
    }
  }

  // 濡傛灉缂哄皯<xml>鏍癸紝浣嗗寘鍚?block>锛岃嚜鍔ㄥ寘瑁?
  const hasXmlTag = /^<\s*xml(\s+[^>]*)?>/i.test(src)
  if (!hasXmlTag && /<\s*block[\s>]/i.test(src)) {
    src = `<xml xmlns="https://developers.google.com/blockly/xml">${src}</xml>`
  }

  // 浼樺厛灏濊瘯 Blockly 鐨勫師鐢熻В鏋愬櫒锛屽畠鐨勫閿欐€ф洿濂?
  let doc = null
  const textToDom = (Blockly.Xml && Blockly.Xml.textToDom) || (Blockly.utils && Blockly.utils.xml && Blockly.utils.xml.textToDom)
  
  if (typeof textToDom === 'function') {
    try {
      doc = textToDom(src)
    } catch (e) {
      // 蹇界暐
    }
  }

  // 濡傛灉鍘熺敓瑙ｆ瀽澶辫触锛屽洖閫€鍒?DOMParser锛堝厛鍋氫竴浜涢潪娉曞瓧绗︽竻鐞嗭級
  if (!doc) {
    src = src.replace(/&(?!amp;|lt;|gt;|quot;|apos;)/g, '&amp;')
    src = src.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    const parser = new DOMParser()
    doc = parser.parseFromString(src, 'text/xml')
    if (doc.getElementsByTagName('parsererror').length) {
      throw new Error('DOMParser was unable to parse XML')
    }
  }

  // 棰勫鐞嗭細淇 procedure 鍧椾腑 name 涓虹┖鐨勯棶棰?
  // 娉ㄦ剰 doc 鏈夊彲鑳芥槸 Document锛屼篃鏈夊彲鑳芥槸 Element (textToDom 杩斿洖 Element)
  const isElement = doc instanceof Element
  const elements = isElement ? [doc] : [doc.documentElement]
  
  elements.forEach(root => {
    if (!root) return
    const procedureDefBlocks = root.querySelectorAll('block[type="procedures_defnoreturn"], block[type="procedures_defreturn"]')
    procedureDefBlocks.forEach((block, index) => {
      const nameField = block.querySelector('field[name="NAME"]')
      if (nameField) {
        const currentName = nameField.textContent
        if (!currentName || currentName.trim() === '' || currentName === 'null') {
          nameField.textContent = 'unnamed_procedure_' + index
        }
      }
    })
  })

  return { kind: 'xml', value: doc }
}

function importXml(xmlText) {
  try {
    const originalEquals = Blockly.Names.equals
    const originalGetName = Blockly.Names.prototype.getName

    if (originalEquals) {
      Blockly.Names.equals = function(a, b) {
        if (a === null || a === undefined) a = ''
        if (b === null || b === undefined) b = ''
        a = String(a)
        b = String(b)
        return a.toLowerCase() === b.toLowerCase()
      }
    }

    if (originalGetName) {
      Blockly.Names.prototype.getName = function(a, b) {
        if (a === null || a === undefined) {
          console.warn('XML getName called with null/undefined name, using default')
          a = 'unnamed_' + Math.random().toString(36).substr(2, 9)
        }
        a = String(a)
        return originalGetName.call(this, a, b)
      }
    }

    try {
      const parsed = safeParseXmlOrState(xmlText)
      const clearAndLoad = Blockly.Xml && Blockly.Xml.clearWorkspaceAndLoadFromXml
      const domToWorkspace = Blockly.Xml && Blockly.Xml.domToWorkspace

      if (parsed.kind === 'state') {
        Blockly.serialization && Blockly.serialization.workspaces && Blockly.serialization.workspaces.load(parsed.value, workspace)
      } else {
        const xmlDom = parsed.value
        if (typeof clearAndLoad === 'function') {
          clearAndLoad(xmlDom, workspace)
        } else if (typeof domToWorkspace === 'function') {
          workspace && workspace.clear()
          domToWorkspace(xmlDom, workspace)
        } else {
          throw new Error('XML workspace loader not available')
        }
      }

      // 鍒濆鍖栨墍鏈?procedures 鍧楃殑 arguments_ 瀛楁
      if (workspace) {
        const allBlocks = workspace.getAllBlocks()
        allBlocks.forEach(block => {
          if (block.type && (block.type === 'procedures_defreturn' || block.type === 'procedures_defnoreturn')) {
            if (!block.arguments_) {
              block.arguments_ = []
            }
          }
        })
      }

      return true
    } catch (e) {
      console.error('Import XML failed:', e, '\nPreview:', String(xmlText || '').slice(0, 200))
      return false
    } finally {
      if (originalEquals) Blockly.Names.equals = originalEquals
      if (originalGetName) Blockly.Names.prototype.getName = originalGetName
    }
  } catch (e) {
    console.error('Import process failed:', e)
    return false
  }
}

// 鏈湴鏂囦欢瀵煎叆锛氳鍙栨枃鏈悗澶嶇敤 importXml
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

let resizeObserver = null

onMounted(() => {
  initWorkspace()
  emit('update:code', generateCode(props.codeLanguage))
  
  // 鐩戝惉瀹瑰櫒澶у皬鍙樺寲锛岃嚜鍔ㄨ皟鏁碆lockly鐢诲竷浠ヤ慨澶嶅彸涓嬭UI閿欎綅闂
  if (blocklyDiv.value && window.ResizeObserver) {
    resizeObserver = new ResizeObserver(() => {
      if (workspace) {
        Blockly.svgResize(workspace)
      }
    })
    resizeObserver.observe(blocklyDiv.value)
  } else {
    window.addEventListener('resize', handleResize)
  }
})

function handleResize() {
  if (workspace) {
    Blockly.svgResize(workspace)
  }
}

onBeforeUnmount(() => {
  if (resizeObserver) {
    resizeObserver.disconnect()
    resizeObserver = null
  } else {
    window.removeEventListener('resize', handleResize)
  }
  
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

watch(() => props.codeLanguage, (newLang) => {
  if (workspace) {
    emit('update:code', generateCode(newLang || 'javascript'))
  }
})

// 鏆撮湶缁欑埗缁勪欢璋冪敤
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
  min-height: 0;
  overflow: hidden;
}
.blockly-workspace {
  width: 100%;
  height: 100%;
  flex: 1;
  min-height: 400px;
  border: 1px solid var(--el-border-color, #dcdfe6);
  border-radius: 6px;
  overflow: hidden;
}

/* 淇鍙兘鐨剒-index闂锛岀‘淇濆脊鍑哄眰鍜屼笅鎷夎彍鍗曟纭樉绀?*/
:deep(.blocklyFlyout) {
  z-index: 30 !important;
}
:deep(.blocklyToolboxDiv) {
  z-index: 20 !important;
}
:deep(.blocklyWidgetDiv) {
  z-index: 100 !important;
}
:deep(.blocklyDropDownDiv) {
  z-index: 110 !important;
}
:deep(.blocklyTooltipDiv) {
  z-index: 120 !important;
}
</style>

