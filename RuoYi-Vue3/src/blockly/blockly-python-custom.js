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
  const t = String(algorithmType || '').toLowerCase()
  let extra = ''
  const fHash = 'def primitive_hash(data: bytes) -> bytes:\n    import hashlib\n    output = hashlib.sha256(data).digest()\n    return output\n'
  const fEnc = 'def primitive_encrypt_block(key: bytes, data: bytes) -> bytes:\n    import hashlib\n    output = hashlib.sha256(key + data).digest()[:16]\n    return output\n'
  const fStream = 'def primitive_keystream(n_bytes: int, data: bytes) -> bytes:\n    import hashlib\n    output = bytearray()\n    ctr = 0\n    while len(output) < int(n_bytes):\n        msg = data + ctr.to_bytes(8, "big")\n        output.extend(hashlib.sha256(msg).digest())\n        ctr += 1\n    return bytes(output[:int(n_bytes)])\n'
  const fXof = 'def primitive_xof(n_bytes: int, data: bytes) -> bytes:\n    import hashlib\n    output = bytearray()\n    ctr = 0\n    while len(output) < int(n_bytes):\n        msg = data + ctr.to_bytes(8, "big")\n        output.extend(hashlib.sha256(msg).digest())\n        ctr += 1\n    return bytes(output[:int(n_bytes)])\n'
  if (t === 'hash') extra = fHash
  else if (t === 'block_cipher') extra = fEnc
  else if (t === 'stream_cipher') extra = fStream
  else if (t === 'xof') extra = fXof
  else extra = fHash
  return (pyCode || '') + '\n\n' + extra
}