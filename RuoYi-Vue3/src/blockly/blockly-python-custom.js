/**
 * 自定义Blockly Python代码生成器配置
 * 针对Blockly 8.0.5版本优化
 */

// 注意：8.0.5版本还不支持直接从blockly/python导入pythonGenerator
// 8.0.5版本的Python生成器作为Blockly.Python提供
import * as Blockly from 'blockly';
import 'blockly/python';

// 确保Python代码生成器初始化
console.log('初始化Python代码生成器:', new Date().toISOString());
console.log('Python生成器状态:', !!Blockly.Python);

// 配置text_print块的Python代码生成
function configureTextPrintBlock() {
  if (Blockly.Python) {
    Blockly.Python['text_print'] = function(block) {
      // 获取要打印的文本
      const msg = Blockly.Python.valueToCode(block, 'TEXT', Blockly.Python.ORDER_NONE) || "''";
      // 返回Python print语句
      return 'print(' + msg + ')\n';
    };
    console.log('成功配置text_print块的Python代码生成');
    return true;
  } else {
    console.warn('Python生成器不可用，无法配置text_print块');
    return false;
  }
}

// 适配 v10：动态导入 pythonGenerator 并使用 forBlock 注册（若可用）
async function configureTextPrintBlockV10() {
  try {
    const mod = await import('blockly/python');
    const pyGen = mod && (mod.pythonGenerator || mod['pythonGenerator']);
    if (pyGen && pyGen.forBlock) {
      pyGen.forBlock['text_print'] = function(block) {
        const msg = pyGen.valueToCode(block, 'TEXT', pyGen.ORDER_NONE) || "''";
        return 'print(' + msg + ')\n';
      };
      console.log('成功配置text_print块的Python代码生成 (v10 forBlock 注册)');
      return true;
    } else {
      console.log('未检测到 pythonGenerator.forBlock，保持 v8 注册方式');
      return false;
    }
  } catch (e) {
    console.warn('动态导入 pythonGenerator 失败，保持 v8 写法:', e);
    return false;
  }
}

// 立即尝试配置
const initResult = configureTextPrintBlock();
console.log('初始配置结果:', initResult);

// 兼容 v10：尝试使用 pythonGenerator.forBlock 注册
configureTextPrintBlockV10();

// DOM加载完成后再次尝试配置，确保生成器已加载
document.addEventListener('DOMContentLoaded', async () => {
  console.log('DOM加载完成，确认Python生成器状态:', !!Blockly.Python);
  if (!initResult) {
    const retryResult = configureTextPrintBlock();
    console.log('重试配置结果:', retryResult);
  }
  // v10 再次尝试注册
  const v10Result = await configureTextPrintBlockV10();
  console.log('v10 注册结果:', v10Result);
});

// 导出Python生成器和配置函数，使其在应用中可访问
export { configureTextPrintBlock };
export function injectPrimitives(pyCode, algorithmType) {
  const code = String(pyCode || '')
  if (!code.trim()) return code

  // 已有 primitive 时不再注入
  if (/(^|\n)\s*def\s+primitive\s*\(/.test(code)) return code

  const lines = code.split('\n')
  const head = []
  const body = []

  // 收集出现过的 global 名称，便于 algo 声明同名全局
  const globalNames = new Set(['data'])

  // 将完整的 def 块（含函数体）收集到 head，其余顶层语句收集到 body
  let inDef = false
  let defIndent = 0

  for (const line of lines) {
    const t = line.trim()
    const indent = line.match(/^\s*/)[0].length

    const g = line.match(/^\s*global\s+([A-Za-z0-9_,\s]+)/)
    if (g) {
      g[1].split(',').map((s) => s.trim()).filter(Boolean).forEach((name) => globalNames.add(name))
    }

    if (inDef) {
      if (t === '') {
        head.push(line)
        continue
      }
      if (indent > defIndent) {
        head.push(line)
        continue
      }
      // dedent，结束 def 块，重新判别本行
      inDef = false
      defIndent = 0
    }

    if (/^def\s+/.test(t) || /^@/.test(t)) {
      inDef = /^def\s+/.test(t)
      defIndent = indent
      head.push(line)
    } else {
      body.push(line)
    }
  }

  if (body.length === 0) return code

  // 过滤会覆盖 seed 的 data = None 以及常见冗余的 None 重置
  const noneVars = ['data','padded','n','B','W','W_prime','CVs','blk_idx','sched_idx','x']
  const filteredBody = body.filter((l) => {
    const trimmed = l.trimEnd()
    return !new RegExp(`^\\s*(?:${noneVars.join('|')})\\s*=\\s*None\\s*$`).test(trimmed)
  })
  const bodyIndented = filteredBody.map((l) => '    ' + l).join('\n')

  const algoName = 'algo'
  const globalLine = Array.from(globalNames).join(', ')
  const algo = `\ndef ${algoName}(seed: bytes) -> bytes:\n    global ${globalLine}\n    data = seed\n${bodyIndented}\n    _ret = None\n    try:\n        if 'CVs' in globals() and 'n' in globals():\n            _v = CVs[n] if isinstance(n, int) and n < len(CVs) else CVs[-1]\n            if isinstance(_v, str):\n                _ret = bytes.fromhex(_v)\n            elif isinstance(_v, (bytes, bytearray)):\n                _ret = bytes(_v)\n    except Exception:\n        _ret = None\n    if _ret is None:\n        try:\n            if isinstance(data, (bytes, bytearray)):\n                _ret = bytes(data)\n        except Exception:\n            _ret = None\n    return _ret or b""\n`

  const prim = `\n
def primitive(n_bytes: int, seed: bytes = b"") -> bytes:\n    out = bytearray()\n    ctr = 0\n    s = bytes(seed or b"")\n    while len(out) < int(n_bytes):\n        out.extend(${algoName}(s + ctr.to_bytes(8, "big")))\n        ctr += 1\n    return bytes(out[:int(n_bytes)])\n`

  const headJoined = head.join('\n')
  const sep = headJoined && headJoined.slice(-1) !== '\n' ? '\n' : ''
  return headJoined + sep + algo + prim
}