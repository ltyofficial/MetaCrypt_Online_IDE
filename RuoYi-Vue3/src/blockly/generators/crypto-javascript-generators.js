/**
 * 密码学相关的JavaScript代码生成器
 * 为Blockly块生成对应的JavaScript代码
 * 适配Blockly 10.4.3版本
 * 按照密码学工具箱中的模块顺序组织
 */

// 导入Blockly核心和JavaScript生成器
import * as Blockly from 'blockly';
import { javascriptGenerator } from 'blockly/javascript';
import { Names } from 'blockly/core';

// 确保Blockly存在
if (typeof Blockly === 'undefined') {
  throw new Error('Blockly is not loaded');
}

// 确保JavaScript生成器已经初始化
if (!javascriptGenerator) {
  throw new Error('Blockly JavaScript generator is not loaded');
}

console.log('加载crypto-javascript-generators.js，JavaScript生成器状态:', !!javascriptGenerator);

// ==================== 基础块生成器 ====================

// 数字块（如果需要自定义）
javascriptGenerator.forBlock['math_number'] = function(block) {
  var code = Number(block.getFieldValue('NUM'));
  var order = code >= 0 ? javascriptGenerator.ORDER_ATOMIC : javascriptGenerator.ORDER_UNARY_NEGATION;
  return [code, order];
};

// ==================== S-box相关生成器 ====================

// S-box替换代码生成器
javascriptGenerator.forBlock['crypto_sbox'] = function(block) {
  const input = block.getFieldValue('Input') || '00';
  const output = block.getFieldValue('Output') || 'B';
  
  return `${output} = sbox[parseInt("${input}", 16)];\n`;
};

// S-box定义代码生成器
javascriptGenerator.forBlock['crypto_sbox_def'] = function(block) {
  const box = javascriptGenerator.valueToCode(block, 'new_box', javascriptGenerator.ORDER_ATOMIC) || '[]';
  
  return `const sbox = ${box};\n`;
};

// 4x4 S-box表格代码生成器
javascriptGenerator.forBlock['crypto_sbox_4x4'] = function(block) {
  const s_box = [];
  
  // 读取所有表格单元格的值
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const value = block.getFieldValue('S' + col + row) || '0';
      s_box.push(value);
    }
  }
  
  return [`[${s_box.join(', ')}]`, javascriptGenerator.ORDER_ATOMIC];
};

// 8x8 S-box表格代码生成器 (输出一维数组)
javascriptGenerator.forBlock['crypto_sbox_8x8'] = function(block) {
  const s_box = [];
  // 读取所有8x8表格单元格的值
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      // 字段名格式: Sij (i=行, j=列)
      const value = block.getFieldValue(`S${i}${j}`) || '00';
      // 确保输出为十六进制字符串，例如 '0xAB'
      s_box.push(`0x${value.toUpperCase()}`);
    }
  }
  // 返回一个包含64个十六进制字符串的JavaScript数组
  return [`[${s_box.join(', ')}]`, javascriptGenerator.ORDER_ATOMIC];
};

// 16x16 S-box表格代码生成器 (输出一维数组)
javascriptGenerator.forBlock['crypto_sbox_16x16'] = function(block) {
  const s_box = [];
  // 读取所有16x16表格单元格的值
  for (let i = 0; i < 16; i++) {
    for (let j = 0; j < 16; j++) {
      // 字段名格式: Sij (i=行, j=列, 使用十六进制)
      const fieldName = `S${i.toString(16).toUpperCase()}${j.toString(16).toUpperCase()}`;
      const value = block.getFieldValue(fieldName) || '00';
      // 确保输出为十六进制字符串，例如 '0xAB'
      s_box.push(`0x${value.toUpperCase()}`);
    }
  }
  // 返回一个包含256个十六进制字符串的JavaScript数组
  return [`[${s_box.join(', ')}]`, javascriptGenerator.ORDER_ATOMIC];
};

// 可配置S-box块代码生成器
javascriptGenerator.forBlock['crypto_sbox_configurable'] = function(block) {
  // 获取用户设置的行数和列数
  const rows = parseInt(block.getFieldValue('ROWS_COUNT')) || 4;
  const cols = parseInt(block.getFieldValue('COLS_COUNT')) || 4;
  
  // 获取用户选择的输出格式
  const outputFormat = block.getFieldValue('OUTPUT_FORMAT') || block.outputFormat_ || '2d';
  
  let s_box = [];
  
  // 根据用户选择的输出格式决定生成方式
  if (outputFormat === '1d') {
    // 一维数组格式：[值1, 值2, 值3, ...]
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const value = block.getFieldValue('S' + row + col) || '0';
        s_box.push(value);
      }
    }
    return [`[${s_box.join(', ')}]`, javascriptGenerator.ORDER_ATOMIC];
  } else {
    // 二维数组格式：[[行1], [行2], [行3], ...]
    for (let row = 0; row < rows; row++) {
      let rowArr = [];
      for (let col = 0; col < cols; col++) {
        const value = block.getFieldValue('S' + row + col) || '0';
        rowArr.push(value);
      }
      s_box.push(`[${rowArr.join(', ')}]`);
    }
    return [`[${s_box.join(', ')}]`, javascriptGenerator.ORDER_ATOMIC];
  }
};

// ==================== 循环移位生成器 ====================

// 循环左移代码生成器
javascriptGenerator.forBlock['crypto_rotate_left'] = function(block) {
  const input = javascriptGenerator.valueToCode(block, 'Input', javascriptGenerator.ORDER_ATOMIC) || '0';
  const bits = block.getFieldValue('bit') || '0';
  const output = javascriptGenerator.valueToCode(block, 'Output', javascriptGenerator.ORDER_ATOMIC) || 'result';
  
  return `${output} = (((${input} << ${bits}) | (${input} >>> (32 - ${bits}))) >>> 0);\n`;
};

// 带组合操作的循环左移代码生成器
javascriptGenerator.forBlock['crypto_rotate_left_op'] = function(block) {
  const input = javascriptGenerator.valueToCode(block, 'Input', javascriptGenerator.ORDER_ATOMIC) || '0';
  const option = block.getFieldValue('option') || 'ROL32_XOR';
  const bits = block.getFieldValue('bit') || '0';
  const output = javascriptGenerator.valueToCode(block, 'Output', javascriptGenerator.ORDER_ATOMIC) || 'result';
  
  let operation = '';
  if (option === 'ROL32_XOR') {
    operation = '^';
  } else if (option === 'ROL32_AND') {
    operation = '&';
  } else if (option === 'ROL32_OR') {
    operation = '|';
  } else if (option === 'ROL32_ADD') {
    operation = '+';
  }
  
  return `${output} = ((${input} ${operation} (((${input} << ${bits}) | (${input} >>> (32 - ${bits}))) >>> 0)) >>> 0);\n`;
};

// ==================== 逻辑运算生成器 ====================

// 异或运算代码生成器
javascriptGenerator.forBlock['crypto_xor'] = function(block) {
  const instr = block.getFieldValue('instr') || 'XOR';
  const a = javascriptGenerator.valueToCode(block, 'A', javascriptGenerator.ORDER_ATOMIC) || '0';
  const b = javascriptGenerator.valueToCode(block, 'B', javascriptGenerator.ORDER_ATOMIC) || '0';
  const c = javascriptGenerator.valueToCode(block, 'C', javascriptGenerator.ORDER_ATOMIC) || 'result';
  
  let operation = '';
  if (instr === 'XOR') {
    operation = '^';
  } else if (instr === 'OR') {
    operation = '|';
  } else if (instr === 'AND') {
    operation = '&';
  }
  
  return `${c} = ((${a} ${operation} ${b}) >>> 0);\n`;
};

// 复合逻辑运算代码生成器
javascriptGenerator.forBlock['crypto_logic_compound'] = function(block) {
  const instr = block.getFieldValue('instr') || 'XOR_XOR';
  const a = javascriptGenerator.valueToCode(block, 'A', javascriptGenerator.ORDER_ATOMIC) || '0';
  const b = javascriptGenerator.valueToCode(block, 'B', javascriptGenerator.ORDER_ATOMIC) || '0';
  const c = javascriptGenerator.valueToCode(block, 'C', javascriptGenerator.ORDER_ATOMIC) || 'result';
  
  const [op1, op2] = instr.split('_');
  
  let operation1 = '';
  let operation2 = '';
  
  if (op1 === 'XOR') operation1 = '^';
  else if (op1 === 'OR') operation1 = '|';
  else if (op1 === 'AND') operation1 = '&';
  
  if (op2 === 'XOR') operation2 = '^';
  else if (op2 === 'OR') operation2 = '|';
  else if (op2 === 'AND') operation2 = '&';
  
  return `${c} = (((${a} ${operation1} ${b}) ${operation2} ${b}) >>> 0);\n`;
};

// 非运算代码生成器
javascriptGenerator.forBlock['crypto_not'] = function(block) {
  const value1 = javascriptGenerator.valueToCode(block, 'VALUE1', javascriptGenerator.ORDER_ATOMIC) || '0';
  const value2 = javascriptGenerator.valueToCode(block, 'VALUE2', javascriptGenerator.ORDER_ATOMIC) || 'result';
  
  return `${value2} = (~${value1}) >>> 0;\n`;
};

// 可插入的按位逻辑运算表达式块生成器
javascriptGenerator.forBlock['crypto_bitwise_expr'] = function(block) {
  const a = javascriptGenerator.valueToCode(block, 'A', javascriptGenerator.ORDER_ATOMIC) || '0';
  const b = javascriptGenerator.valueToCode(block, 'B', javascriptGenerator.ORDER_ATOMIC) || '0';
  const op = block.getFieldValue('OP') || 'AND';
  let code = '';
  if (op === 'AND') code = `((${a} & ${b}) >>> 0)`;
  else if (op === 'OR') code = `((${a} | ${b}) >>> 0)`;
  else if (op === 'XOR') code = `((${a} ^ ${b}) >>> 0)`;
  else if (op === 'ROL32') code = `(((${a} << ${b}) | (${a} >>> (32 - ${b}))) >>> 0)`;
  else if (op === 'ROR32') code = `(((${a} >>> ${b}) | (${a} << (32 - ${b}))) >>> 0)`;
  else if (op === 'SHL32') code = `(((${a} << ${b})) >>> 0)`;
  else if (op === 'SHR32') code = `(((${a} >>> ${b})) >>> 0)`;
  return [code, javascriptGenerator.ORDER_ATOMIC];
};

// 32位按位取反块
javascriptGenerator.forBlock['crypto_bitwise_not32'] = function(block) {
  var a = javascriptGenerator.valueToCode(block, 'A', javascriptGenerator.ORDER_ATOMIC) || '0';
  var code = `((~${a}) >>> 0)`;
  return [code, javascriptGenerator.ORDER_ATOMIC];
};

// ==================== ECC椭圆曲线生成器 ====================

// ECC曲线参数加载代码生成器
javascriptGenerator.forBlock['crypto_load_curve_params'] = function(block) {
  const a = block.getFieldValue('a') || '0';
  const b = block.getFieldValue('b') || '0';
  const p = block.getFieldValue('p') || '0';
  
  return `curve = {a: ${a}, b: ${b}, p: ${p}};\n`;
};

// ECC点加载代码生成器
javascriptGenerator.forBlock['crypto_load_point'] = function(block) {
  const point = javascriptGenerator.valueToCode(block, 'point', javascriptGenerator.ORDER_ATOMIC) || 'P';
  const x = block.getFieldValue('x') || '0';
  const y = block.getFieldValue('y') || '0';
  
  return `${point} = {x: ${x}, y: ${y}};\n`;
};

// ECC点倍点代码生成器
javascriptGenerator.forBlock['crypto_point_double'] = function(block) {
  const value1 = javascriptGenerator.valueToCode(block, 'value1', javascriptGenerator.ORDER_ATOMIC) || 'P';
  const value2 = javascriptGenerator.valueToCode(block, 'value2', javascriptGenerator.ORDER_ATOMIC) || 'R';
  
  return `
// 点倍点运算
const lambda_val = (3 * ${value1}.x * ${value1}.x + curve.a) * modInverse(2 * ${value1}.y, curve.p) % curve.p;
${value2} = {
    x: (lambda_val * lambda_val - 2 * ${value1}.x) % curve.p,
    y: (lambda_val * (${value1}.x - ((lambda_val * lambda_val - 2 * ${value1}.x) % curve.p)) - ${value1}.y) % curve.p
};
if (${value2}.x < 0) ${value2}.x += curve.p;
if (${value2}.y < 0) ${value2}.y += curve.p;

// 辅助函数: 模逆运算
function modInverse(a, m) {
  a = ((a % m) + m) % m;
  for (let x = 1; x < m; x++) {
    if ((a * x) % m === 1) {
      return x;
    }
  }
  return 1;
}
`;
};

javascriptGenerator.forBlock['crypto_mod_inverse'] = function(block) {
  const d = javascriptGenerator.valueToCode(block, 'D', javascriptGenerator.ORDER_ATOMIC) || 'd';
  const e = javascriptGenerator.valueToCode(block, 'E', javascriptGenerator.ORDER_ATOMIC) || 'e';
  const phi = javascriptGenerator.valueToCode(block, 'PHI', javascriptGenerator.ORDER_ATOMIC) || 'phi_n';
  if (!javascriptGenerator.definitions_) javascriptGenerator.definitions_ = {};
  if (!javascriptGenerator.definitions_['modInverseBig_helper']) {
    javascriptGenerator.definitions_['modInverseBig_helper'] = `
function modInverseBig(a, m){
  a = ((a % m) + m) % m;
  let t = 0n, newT = 1n, r = m, newR = a;
  while (newR !== 0n) {
    const q = r / newR;
    const tmpT = newT; newT = t - q * newT; t = tmpT;
    const tmpR = newR; newR = r - q * newR; r = tmpR;
  }
  if (r !== 1n) throw new Error('inverse does not exist');
  if (t < 0n) t += m;
  return t;
}
`;
  }
  const code = `${d} = modInverseBig(BigInt(${e}), BigInt(${phi}));\n`;
  return code;
};

// ECC点加法代码生成器 
javascriptGenerator.forBlock['crypto_ecc_add'] = function(block) {
  const value1 = javascriptGenerator.valueToCode(block, 'value1', javascriptGenerator.ORDER_ATOMIC) || 'P';
  const value2 = javascriptGenerator.valueToCode(block, 'value2', javascriptGenerator.ORDER_ATOMIC) || 'Q';
  const value3 = javascriptGenerator.valueToCode(block, 'value3', javascriptGenerator.ORDER_ATOMIC) || 'R';
  
  return `
// 点加法运算
if (${value1}.x === ${value2}.x && ${value1}.y === ${value2}.y) {
    // 点相同，调用倍点公式
    const lambda_val = (3 * ${value1}.x * ${value1}.x + curve.a) * modInverse(2 * ${value1}.y, curve.p) % curve.p;
    ${value3} = {
        x: (lambda_val * lambda_val - 2 * ${value1}.x) % curve.p,
        y: (lambda_val * (${value1}.x - ((lambda_val * lambda_val - 2 * ${value1}.x) % curve.p)) - ${value1}.y) % curve.p
    };
} else {
    // 点不同，使用加法公式
    const lambda_val = (${value2}.y - ${value1}.y) * modInverse(${value2}.x - ${value1}.x, curve.p) % curve.p;
    ${value3} = {
        x: (lambda_val * lambda_val - ${value1}.x - ${value2}.x) % curve.p,
        y: (lambda_val * (${value1}.x - ((lambda_val * lambda_val - ${value1}.x - ${value2}.x) % curve.p)) - ${value1}.y) % curve.p
    };
}
if (${value3}.x < 0) ${value3}.x += curve.p;
if (${value3}.y < 0) ${value3}.y += curve.p;

// 辅助函数: 模逆运算
function modInverse(a, m) {
  a = ((a % m) + m) % m;
  for (let x = 1; x < m; x++) {
    if ((a * x) % m === 1) {
      return x;
    }
  }
  return 1;
}
`;
};

// ECC点乘法代码生成器
javascriptGenerator.forBlock['crypto_ecc_multiply'] = function(block) {
  const value1 = javascriptGenerator.valueToCode(block, 'value1', javascriptGenerator.ORDER_ATOMIC) || 'P';
  const value2 = javascriptGenerator.valueToCode(block, 'value2', javascriptGenerator.ORDER_ATOMIC) || 'R';
  const times = block.getFieldValue('times') || '0';
  
  return `
// 点乘法运算 - 使用倍加算法
let k = ${times};
let P_temp = {...${value1}};
let result = {x: 0, y: 0, infinity: true};

while (k > 0) {
  if (k & 1) {
    // 如果结果点为无穷远点，则直接赋值为当前点
    if (result.infinity) {
      result = {x: P_temp.x, y: P_temp.y, infinity: false};
    } else {
      // 点加运算
      const lambda_val = (result.y - P_temp.y) * modInverse(result.x - P_temp.x, curve.p) % curve.p;
      const x = (lambda_val * lambda_val - result.x - P_temp.x) % curve.p;
      const y = (lambda_val * (result.x - x) - result.y) % curve.p;
      result = {x: x, y: y, infinity: false};
    }
  }
  
  // 倍点运算
  const lambda_val = (3 * P_temp.x * P_temp.x + curve.a) * modInverse(2 * P_temp.y, curve.p) % curve.p;
  const x = (lambda_val * lambda_val - 2 * P_temp.x) % curve.p;
  const y = (lambda_val * (P_temp.x - x) - P_temp.y) % curve.p;
  P_temp = {x: x, y: y};
  
  k = k >> 1;
  
  if (result.x < 0) result.x += curve.p;
  if (result.y < 0) result.y += curve.p;
  if (P_temp.x < 0) P_temp.x += curve.p;
  if (P_temp.y < 0) P_temp.y += curve.p;
}

${value2} = {x: result.x, y: result.y};

// 辅助函数: 模逆运算
function modInverse(a, m) {
  a = ((a % m) + m) % m;
  for (let x = 1; x < m; x++) {
    if ((a * x) % m === 1) {
      return x;
    }
  }
  return 1;
}
`;
}; 

// ==================== 其他工具生成器 ====================

// 可插入表达式块生成器
javascriptGenerator.forBlock['crypto_expr_infix'] = function(block) {
  const left = javascriptGenerator.valueToCode(block, 'LEFT', javascriptGenerator.ORDER_ATOMIC) || '0';
  const right = javascriptGenerator.valueToCode(block, 'RIGHT', javascriptGenerator.ORDER_ATOMIC) || '0';
  const op = block.getFieldValue('OP') || '+';
  let code = '';
  if (op === '+') code = `(${left} + ${right})`;
  else if (op === '-') code = `(${left} - ${right})`;
  else if (op === '*') code = `(${left} * ${right})`;
  else if (op === '/') code = `(${left} / ${right})`;
  else if (op === '%') code = `(${left} % ${right})`;
  else if (op === '&') code = `((${left} & ${right}) >>> 0)`;
  else if (op === '|') code = `((${left} | ${right}) >>> 0)`;
  else if (op === '^') code = `((${left} ^ ${right}) >>> 0)`;
  else if (op === '<<') code = `((${left} << ${right}) >>> 0)`;
  else if (op === '>>') code = `((${left} >> ${right}) >>> 0)`;
  else if (op === '>>>') code = `(${left} >>> ${right})`;
  return [code, javascriptGenerator.ORDER_ATOMIC];
};

// 自定义迭代循环块生成器
javascriptGenerator.forBlock['crypto_iterate'] = function(block) {
  const varName = block.getFieldValue('VAR') || 'i';
  const times = block.getFieldValue('TIMES') || 32;
  let branch = javascriptGenerator.statementToCode(block, 'DO');
  if (!branch || branch.trim() === "") {
    branch = '  // 空操作\n';
  }
  return `// 迭代循环\nfor (let ${varName} = 0; ${varName} < ${times}; ${varName}++) {\n${branch}}\n`;
};

// 赋值块生成器
javascriptGenerator.forBlock['crypto_assign'] = function(block) {
  const left = javascriptGenerator.valueToCode(block, 'LEFT', javascriptGenerator.ORDER_ATOMIC) || 'result';
  const right = javascriptGenerator.valueToCode(block, 'RIGHT', javascriptGenerator.ORDER_ATOMIC) || '0';
  return `${left} = ${right};\n`;
};

// 获取文本块生成器
javascriptGenerator.forBlock['crypto_get_text'] = function(block) {
  const text = block.getFieldValue('TEXT') || '';
  return [text, javascriptGenerator.ORDER_ATOMIC];
};

// ==================== SM3/SM4相关生成器 ====================

// SM4 S-box 替换块代码生成器
javascriptGenerator.forBlock['crypto_sm4_sbox_sub'] = function(block) {
  const inputVar = javascriptGenerator.valueToCode(block, 'INPUT_VAR', javascriptGenerator.ORDER_ATOMIC) || '0';
  const outputVar = javascriptGenerator.valueToCode(block, 'OUTPUT_VAR', javascriptGenerator.ORDER_ATOMIC) || 'result';

  // 生成直接使用用户定义 sbox 的 JavaScript 代码
  const code = `
// SM4 S-box 替换操作
if (typeof sbox === 'undefined' || !Array.isArray(sbox) || sbox.length < 256) {
  console.error("错误: 全局变量 'sbox' 没有定义或格式不正确。请先使用S-box定义块定义它。");
  throw new Error("Global variable 'sbox' is not defined properly");
}

const _input_val = ${inputVar};
const _b0 = (_input_val >>> 24) & 0xFF;
const _b1 = (_input_val >>> 16) & 0xFF;
const _b2 = (_input_val >>> 8) & 0xFF;
const _b3 = _input_val & 0xFF;

const _s_b0 = sbox[_b0];
const _s_b1 = sbox[_b1];
const _s_b2 = sbox[_b2];
const _s_b3 = sbox[_b3];

${outputVar} = (_s_b0 << 24) | (_s_b1 << 16) | (_s_b2 << 8) | _s_b3;
`;
  return code;
};

// SM3 消息填充：b = 填充(a)
javascriptGenerator.forBlock['crypto_sm3_pad'] = function(block) {
  const left = javascriptGenerator.valueToCode(block, 'LEFT', javascriptGenerator.ORDER_ATOMIC) || 'm_padded';
  const right = javascriptGenerator.valueToCode(block, 'RIGHT', javascriptGenerator.ORDER_ATOMIC) || 'm';
  
  if (!javascriptGenerator.definitions_) javascriptGenerator.definitions_ = {};
  if (!javascriptGenerator.definitions_['sm3_pad_helper_js']) {
    javascriptGenerator.definitions_['sm3_pad_helper_js'] = `
function sm3Pad(m){
  var src;
  if (m instanceof Uint8Array) {
    src = m;
  } else if (typeof m === 'string') {
    src = new TextEncoder().encode(m);
  } else if (Array.isArray(m)) {
    src = Uint8Array.from(m);
  } else {
    src = Uint8Array.from([]);
  }
  var byteLen = src.length;
  var l = BigInt(byteLen) * 8n;
  var hi = Number(l >> 32n) >>> 0;
  var lo = Number(l & 0xFFFFFFFFn) >>> 0;
  var bytes = Array.from(src);
  bytes.push(0x80);
  var currBits = (bytes.length * 8) % 512;
  var zeroBits = (currBits <= 448) ? (448 - currBits) : (512 - (currBits - 448));
  var zeroBytes = (zeroBits / 8) | 0;
  for (var i = 0; i < zeroBytes; i++) bytes.push(0);
  bytes.push((hi >>> 24) & 0xFF, (hi >>> 16) & 0xFF, (hi >>> 8) & 0xFF, hi & 0xFF);
  bytes.push((lo >>> 24) & 0xFF, (lo >>> 16) & 0xFF, (lo >>> 8) & 0xFF, lo & 0xFF);
  return Uint8Array.from(bytes);
}
`;
  }
  const code = `${left} = sm3Pad(${right});\n`;
  return code;
};

// SM3 十六进制字符串填充：b = 十六进制字符串填充(a)
javascriptGenerator.forBlock['crypto_sm3_pad_hex'] = function(block) {
  const left = javascriptGenerator.valueToCode(block, 'LEFT', javascriptGenerator.ORDER_ATOMIC) || 'm_padded';
  const right = javascriptGenerator.valueToCode(block, 'RIGHT', javascriptGenerator.ORDER_ATOMIC) || 'hexstr';
  
  if (!javascriptGenerator.definitions_) javascriptGenerator.definitions_ = {};
  if (!javascriptGenerator.definitions_['sm3_pad_helper_js']) {
    javascriptGenerator.definitions_['sm3_pad_helper_js'] = `
function sm3Pad(m){
  var src;
  if (m instanceof Uint8Array) {
    src = m;
  } else if (typeof m === 'string') {
    src = new TextEncoder().encode(m);
  } else if (Array.isArray(m)) {
    src = Uint8Array.from(m);
  } else {
    src = Uint8Array.from([]);
  }
  var byteLen = src.length;
  var l = BigInt(byteLen) * 8n;
  var hi = Number(l >> 32n) >>> 0;
  var lo = Number(l & 0xFFFFFFFFn) >>> 0;
  var bytes = Array.from(src);
  bytes.push(0x80);
  var currBits = (bytes.length * 8) % 512;
  var zeroBits = (currBits <= 448) ? (448 - currBits) : (512 - (currBits - 448));
  var zeroBytes = (zeroBits / 8) | 0;
  for (var i = 0; i < zeroBytes; i++) bytes.push(0);
  bytes.push((hi >>> 24) & 0xFF, (hi >>> 16) & 0xFF, (hi >>> 8) & 0xFF, hi & 0xFF);
  bytes.push((lo >>> 24) & 0xFF, (lo >>> 16) & 0xFF, (lo >>> 8) & 0xFF, lo & 0xFF);
  return Uint8Array.from(bytes);
}
`;
  }
  if (!javascriptGenerator.definitions_['hex_to_bytes_helper']) {
    javascriptGenerator.definitions_['hex_to_bytes_helper'] = `
function hexToBytes(hex){
  hex = String(hex).replace(/\\\s+/g,'');
  if (hex.length % 2 !== 0) throw new Error('hex length must be even');
  var out = new Uint8Array(hex.length/2);
  for (var i=0;i<out.length;i++) {
    var b = parseInt(hex.substr(i*2,2),16);
    if (Number.isNaN(b)) throw new Error('invalid hex at position '+(i*2));
    out[i] = b;
  }
  return out;
}
`;
  }
  const code = `${left} = sm3Pad(hexToBytes(${right}));\n`;
  return code;
}; 

// 加速十六进制字符串填充：优化 HEX 解码与内存写入
javascriptGenerator.forBlock['crypto_sm3_pad_hex_fast'] = function(block) {
  const left = javascriptGenerator.valueToCode(block, 'LEFT', javascriptGenerator.ORDER_ATOMIC) || 'm_padded';
  const right = javascriptGenerator.valueToCode(block, 'RIGHT', javascriptGenerator.ORDER_ATOMIC) || 'hexstr';

  if (!javascriptGenerator.definitions_) javascriptGenerator.definitions_ = {};
  if (!javascriptGenerator.definitions_['sm3_pad_fast_helper_js']) {
    javascriptGenerator.definitions_['sm3_pad_fast_helper_js'] = `
function sm3PadFast(m){
  var src = (m instanceof Uint8Array)
    ? m
    : (typeof m === 'string'
      ? new TextEncoder().encode(m)
      : (Array.isArray(m) ? Uint8Array.from(m) : Uint8Array.from([])));
  var byteLen = src.length;
  var l = byteLen * 8;
  var currBits = ((byteLen + 1) * 8) % 512;
  var zeroBits = (currBits <= 448) ? (448 - currBits) : (512 - (currBits - 448));
  var outLen = byteLen + 1 + (zeroBits / 8) + 8;
  var out = new Uint8Array(outLen);
  out.set(src);
  out[byteLen] = 0x80;
  var hi = Math.floor(l / 4294967296);
  var lo = l >>> 0;
  out[outLen - 8] = (hi >>> 24) & 0xFF;
  out[outLen - 7] = (hi >>> 16) & 0xFF;
  out[outLen - 6] = (hi >>> 8) & 0xFF;
  out[outLen - 5] = hi & 0xFF;
  out[outLen - 4] = (lo >>> 24) & 0xFF;
  out[outLen - 3] = (lo >>> 16) & 0xFF;
  out[outLen - 2] = (lo >>> 8) & 0xFF;
  out[outLen - 1] = lo & 0xFF;
  return out;
}
`;
  }
  if (!javascriptGenerator.definitions_['hex_to_bytes_fast_helper']) {
    javascriptGenerator.definitions_['hex_to_bytes_fast_helper'] = `
function hexNibbleFast(code){
  if (code >= 48 && code <= 57) return code - 48;
  if (code >= 65 && code <= 70) return code - 55;
  if (code >= 97 && code <= 102) return code - 87;
  return -1;
}
function hexToBytesFast(hex){
  if (hex instanceof Uint8Array) return hex;
  hex = String(hex).replace(/\\s+/g, '');
  if (hex.length % 2 !== 0) throw new Error('hex length must be even');
  var out = new Uint8Array(hex.length / 2);
  for (var i = 0; i < out.length; i++) {
    var hi = hexNibbleFast(hex.charCodeAt(i * 2));
    var lo = hexNibbleFast(hex.charCodeAt(i * 2 + 1));
    if (hi < 0 || lo < 0) throw new Error('invalid hex at position ' + (i * 2));
    out[i] = (hi << 4) | lo;
  }
  return out;
}
`;
  }
  return `${left} = sm3PadFast(hexToBytesFast(${right}));\n`;
};

// 加速十六进制字符串填充二：加入小消息快速路径
javascriptGenerator.forBlock['crypto_sm3_pad_hex_fast2'] = function(block) {
  const left = javascriptGenerator.valueToCode(block, 'LEFT', javascriptGenerator.ORDER_ATOMIC) || 'm_padded';
  const right = javascriptGenerator.valueToCode(block, 'RIGHT', javascriptGenerator.ORDER_ATOMIC) || 'hexstr';

  if (!javascriptGenerator.definitions_) javascriptGenerator.definitions_ = {};
  if (!javascriptGenerator.definitions_['sm3_pad_fast2_helper_js']) {
    javascriptGenerator.definitions_['sm3_pad_fast2_helper_js'] = `
function sm3PadFast2(m){
  var src = (m instanceof Uint8Array)
    ? m
    : (typeof m === 'string'
      ? new TextEncoder().encode(m)
      : (Array.isArray(m) ? Uint8Array.from(m) : Uint8Array.from([])));
  var byteLen = src.length;
  var l = byteLen * 8;

  if (byteLen < 56) {
    var out1 = new Uint8Array(64);
    out1.set(src);
    out1[byteLen] = 0x80;
    out1[56] = 0;
    out1[57] = 0;
    out1[58] = 0;
    out1[59] = 0;
    out1[60] = (l >>> 24) & 0xFF;
    out1[61] = (l >>> 16) & 0xFF;
    out1[62] = (l >>> 8) & 0xFF;
    out1[63] = l & 0xFF;
    return out1;
  }

  if (byteLen < 120) {
    var out2 = new Uint8Array(128);
    out2.set(src);
    out2[byteLen] = 0x80;
    out2[120] = 0;
    out2[121] = 0;
    out2[122] = 0;
    out2[123] = 0;
    out2[124] = (l >>> 24) & 0xFF;
    out2[125] = (l >>> 16) & 0xFF;
    out2[126] = (l >>> 8) & 0xFF;
    out2[127] = l & 0xFF;
    return out2;
  }

  var currBits = ((byteLen + 1) * 8) % 512;
  var zeroBits = (currBits <= 448) ? (448 - currBits) : (512 - (currBits - 448));
  var outLen = byteLen + 1 + (zeroBits / 8) + 8;
  var out = new Uint8Array(outLen);
  out.set(src);
  out[byteLen] = 0x80;
  var hi = Math.floor(l / 4294967296);
  var lo = l >>> 0;
  out[outLen - 8] = (hi >>> 24) & 0xFF;
  out[outLen - 7] = (hi >>> 16) & 0xFF;
  out[outLen - 6] = (hi >>> 8) & 0xFF;
  out[outLen - 5] = hi & 0xFF;
  out[outLen - 4] = (lo >>> 24) & 0xFF;
  out[outLen - 3] = (lo >>> 16) & 0xFF;
  out[outLen - 2] = (lo >>> 8) & 0xFF;
  out[outLen - 1] = lo & 0xFF;
  return out;
}
`;
  }
  if (!javascriptGenerator.definitions_['hex_to_bytes_fast_helper']) {
    javascriptGenerator.definitions_['hex_to_bytes_fast_helper'] = `
function hexNibbleFast(code){
  if (code >= 48 && code <= 57) return code - 48;
  if (code >= 65 && code <= 70) return code - 55;
  if (code >= 97 && code <= 102) return code - 87;
  return -1;
}
function hexToBytesFast(hex){
  if (hex instanceof Uint8Array) return hex;
  hex = String(hex).replace(/\\s+/g, '');
  if (hex.length % 2 !== 0) throw new Error('hex length must be even');
  var out = new Uint8Array(hex.length / 2);
  for (var i = 0; i < out.length; i++) {
    var hi = hexNibbleFast(hex.charCodeAt(i * 2));
    var lo = hexNibbleFast(hex.charCodeAt(i * 2 + 1));
    if (hi < 0 || lo < 0) throw new Error('invalid hex at position ' + (i * 2));
    out[i] = (hi << 4) | lo;
  }
  return out;
}
`;
  }
  return `${left} = sm3PadFast2(hexToBytesFast(${right}));\n`;
};

// 加速按位分组数：按位宽向上取整
javascriptGenerator.forBlock['crypto_group_count_fast'] = function(block) {
  const left = javascriptGenerator.valueToCode(block, 'LEFT', javascriptGenerator.ORDER_ATOMIC) || 'n';
  const data = javascriptGenerator.valueToCode(block, 'DATA', javascriptGenerator.ORDER_ATOMIC) || 'data';
  const unit = javascriptGenerator.valueToCode(block, 'UNIT', javascriptGenerator.ORDER_ATOMIC) || '512';

  if (!javascriptGenerator.definitions_) javascriptGenerator.definitions_ = {};
  if (!javascriptGenerator.definitions_['crypto_group_count_fast_helper']) {
    javascriptGenerator.definitions_['crypto_group_count_fast_helper'] = `
function cryptoCountBlocksFast(data, unitBits){
  unitBits = Number(unitBits);
  if (!Number.isInteger(unitBits) || unitBits <= 0) {
    throw new Error('unitBits must be a positive integer');
  }
  var bitLen;
  if (typeof data === 'number') {
    bitLen = Number(data);
  } else if (typeof data === 'bigint') {
    bitLen = Number(data);
  } else if (data instanceof Uint8Array || Array.isArray(data)) {
    bitLen = data.length * 8;
  } else if (typeof data === 'string') {
    bitLen = data.length * 8;
  } else if (data && typeof data.length === 'number') {
    bitLen = Number(data.length) * 8;
  } else {
    throw new Error('unsupported data type for cryptoCountBlocksFast');
  }
  if (!Number.isFinite(bitLen) || bitLen < 0) {
    throw new Error('bit length must be a non-negative finite number');
  }
  return Math.ceil(bitLen / unitBits);
}
`;
  }

  return `${left} = cryptoCountBlocksFast(${data}, ${unit});\n`;
};

// 变量长度（比特）块生成器
javascriptGenerator.forBlock['crypto_bit_length'] = function(block) {
  const x = javascriptGenerator.valueToCode(block, 'X', javascriptGenerator.ORDER_ATOMIC) || '0';
  const code = `(function(__crypto_temp_var__) {
    if (typeof __crypto_temp_var__ === 'string') return __crypto_temp_var__.length * 8;
    if (__crypto_temp_var__ instanceof Uint8Array || Array.isArray(__crypto_temp_var__)) return __crypto_temp_var__.length * 8;
    if (typeof __crypto_temp_var__ === 'number') return 32;
    return 0;
  })(${x})`;
  return [code, javascriptGenerator.ORDER_ATOMIC];
};

// 划分为块至数组块生成器
// 旧版模块保留，仅用于兼容；存在安全隐患/BUG，2026-05-04
javascriptGenerator.forBlock['crypto_partition_to_array'] = function(block) {
  const src = javascriptGenerator.valueToCode(block, 'SRC', javascriptGenerator.ORDER_ATOMIC) || '[]';
  const count = javascriptGenerator.valueToCode(block, 'COUNT', javascriptGenerator.ORDER_ATOMIC) || '0';
  const target = javascriptGenerator.valueToCode(block, 'TARGET', javascriptGenerator.ORDER_ATOMIC) || 'W';
  
  const code = `
// 均匀划分（严格整除，写入预分配数组）
(function() {
  let __crypto_data__ = ${src};
  
  // 处理不同输入类型
  if (__crypto_data__ instanceof Uint8Array) {
    __crypto_data__ = Array.from(__crypto_data__);
  } else if (typeof __crypto_data__ === 'number') {
    // 如果是32位整数，转换为4字节数组（大端序）
    const __crypto_num__ = __crypto_data__ >>> 0; // 确保无符号32位
    __crypto_data__ = [
      (__crypto_num__ >>> 24) & 0xFF,
      (__crypto_num__ >>> 16) & 0xFF,
      (__crypto_num__ >>> 8) & 0xFF,
      __crypto_num__ & 0xFF
    ];
  } else if (!Array.isArray(__crypto_data__)) {
    console.warn("crypto_partition_to_array: 输入必须是数组、Uint8Array或数字，得到:", typeof __crypto_data__);
    ${target} = [];
    return;
  }
  
  const __crypto_total__ = __crypto_data__.length;
  const __crypto_n__ = parseInt(${count});
  
  if (__crypto_n__ <= 0) {
    console.warn("crypto_partition_to_array: 分块数必须大于0");
    ${target} = [];
    return;
  }
  
  const __crypto_chunk_size__ = Math.floor(__crypto_total__ / __crypto_n__);
  
  if (__crypto_chunk_size__ === 0) {
    console.warn("crypto_partition_to_array: 数据长度不足以分成", __crypto_n__, "块");
    ${target} = [];
    return;
  }
  
  ${target} = [];
  
  for (let __crypto_i__ = 0; __crypto_i__ < __crypto_n__; __crypto_i__++) {
    const __crypto_start__ = __crypto_i__ * __crypto_chunk_size__;
    const __crypto_end__ = (__crypto_i__ + 1) * __crypto_chunk_size__;
    const __crypto_chunk__ = __crypto_data__.slice(__crypto_start__, __crypto_end__);
    
    // 根据块大小决定输出格式
    if (__crypto_chunk_size__ === 4) {
      // 4字节块：转换为32位无符号整数（大端序）
      const __crypto_word__ = (
        (__crypto_chunk__[0] << 24) |
        (__crypto_chunk__[1] << 16) |
        (__crypto_chunk__[2] << 8) |
        __crypto_chunk__[3]
      ) >>> 0; // 确保无符号32位
      ${target}[__crypto_i__] = __crypto_word__;
    } else {
      // 其他大小：保持字节数组格式
      ${target}[__crypto_i__] = __crypto_chunk__;
    }
  }
})();
`;
  return code;
};

// 安全版均匀划分 2026-05-04
javascriptGenerator.forBlock['crypto_partition_to_array_safe'] = function(block) {
  const src = javascriptGenerator.valueToCode(block, 'SRC', javascriptGenerator.ORDER_ATOMIC) || '[]';
  const count = javascriptGenerator.valueToCode(block, 'COUNT', javascriptGenerator.ORDER_ATOMIC) || '0';
  const width = javascriptGenerator.valueToCode(block, 'WIDTH', javascriptGenerator.ORDER_ATOMIC) || '1';
  const target = javascriptGenerator.valueToCode(block, 'TARGET', javascriptGenerator.ORDER_ATOMIC) || 'W';

  const code = `
// 均匀划分
(function() {
  const __mc_partition_input__ = ${src};
  const __mc_partition_block_count__ = Number(${count});
  const __mc_partition_word_bytes__ = Number(${width});
  if (!Number.isInteger(__mc_partition_block_count__) || __mc_partition_block_count__ <= 0) {
    throw new Error('partition count must be a positive integer');
  }
  if (!Number.isInteger(__mc_partition_word_bytes__) || __mc_partition_word_bytes__ <= 0) {
    throw new Error('word width must be a positive integer');
  }
  const __mc_partition_target_len__ = __mc_partition_block_count__ * __mc_partition_word_bytes__;
  let __mc_partition_bytes__;

  if (typeof __mc_partition_input__ === 'number' || typeof __mc_partition_input__ === 'bigint') {
    let __mc_partition_numeric_value__ = BigInt(__mc_partition_input__);
    if (__mc_partition_numeric_value__ < 0n) {
      throw new Error('dataIn must be non-negative');
    }
    __mc_partition_bytes__ = new Uint8Array(__mc_partition_target_len__);
    for (let __mc_partition_fill_index__ = __mc_partition_target_len__ - 1; __mc_partition_fill_index__ >= 0; __mc_partition_fill_index__--) {
      __mc_partition_bytes__[__mc_partition_fill_index__] = Number(__mc_partition_numeric_value__ & 0xFFn);
      __mc_partition_numeric_value__ >>= 8n;
    }
    if (__mc_partition_numeric_value__ !== 0n) {
      throw new Error('numeric data exceeds target length');
    }
  } else if (__mc_partition_input__ instanceof Uint8Array) {
    __mc_partition_bytes__ = __mc_partition_input__;
  } else if (Array.isArray(__mc_partition_input__)) {
    __mc_partition_bytes__ = Uint8Array.from(__mc_partition_input__);
  } else if (typeof __mc_partition_input__ === 'string') {
    __mc_partition_bytes__ = new TextEncoder().encode(__mc_partition_input__);
  } else {
    throw new Error('unsupported dataIn type for safe partition');
  }

  if (__mc_partition_bytes__.length > __mc_partition_target_len__) {
    throw new Error('data length exceeds target length');
  }
  if (__mc_partition_bytes__.length < __mc_partition_target_len__) {
    const __mc_partition_padded_bytes__ = new Uint8Array(__mc_partition_target_len__);
    __mc_partition_padded_bytes__.set(__mc_partition_bytes__, __mc_partition_target_len__ - __mc_partition_bytes__.length);
    __mc_partition_bytes__ = __mc_partition_padded_bytes__;
  }

  for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < __mc_partition_block_count__; __mc_partition_block_index__++) {
    let __mc_partition_scalar_value__ = 0n;
    const __mc_partition_start_offset__ = __mc_partition_block_index__ * __mc_partition_word_bytes__;
    for (let __mc_partition_byte_index__ = 0; __mc_partition_byte_index__ < __mc_partition_word_bytes__; __mc_partition_byte_index__++) {
      __mc_partition_scalar_value__ = (__mc_partition_scalar_value__ << 8n) | BigInt(__mc_partition_bytes__[__mc_partition_start_offset__ + __mc_partition_byte_index__]);
    }
    ${target}[__mc_partition_block_index__] = (__mc_partition_word_bytes__ <= 4)
      ? (Number(__mc_partition_scalar_value__) >>> 0)
      : __mc_partition_scalar_value__;
  }
})();
`;
  return code;
};

// 加速均匀划分：小字宽装配 + 宽块零拷贝直通
javascriptGenerator.forBlock['crypto_partition_to_array_fast'] = function(block) {
  const src = javascriptGenerator.valueToCode(block, 'SRC', javascriptGenerator.ORDER_ATOMIC) || '[]';
  const count = javascriptGenerator.valueToCode(block, 'COUNT', javascriptGenerator.ORDER_ATOMIC) || '0';
  const width = javascriptGenerator.valueToCode(block, 'WIDTH', javascriptGenerator.ORDER_ATOMIC) || '1';
  const target = javascriptGenerator.valueToCode(block, 'TARGET', javascriptGenerator.ORDER_ATOMIC) || 'W';

  const code = `
// 加速均匀划分（小字宽装配 + 宽块零拷贝直通）
{
  const __mc_partition_input__ = ${src};
  const __mc_partition_block_count__ = Number(${count});
  const __mc_partition_word_bytes__ = Number(${width});
  if (!Number.isInteger(__mc_partition_block_count__) || __mc_partition_block_count__ <= 0) {
    throw new Error('partition count must be a positive integer');
  }
  if (!Number.isInteger(__mc_partition_word_bytes__) || __mc_partition_word_bytes__ <= 0) {
    throw new Error('word width must be a positive integer');
  }
  const __mc_partition_target_len__ = __mc_partition_block_count__ * __mc_partition_word_bytes__;
  let __mc_partition_bytes__;

  if (__mc_partition_input__ instanceof Uint8Array) {
    __mc_partition_bytes__ = __mc_partition_input__;
  } else if (Array.isArray(__mc_partition_input__)) {
    __mc_partition_bytes__ = Uint8Array.from(__mc_partition_input__);
  } else if (typeof __mc_partition_input__ === 'string') {
    __mc_partition_bytes__ = new TextEncoder().encode(__mc_partition_input__);
  } else if (typeof __mc_partition_input__ === 'number' || typeof __mc_partition_input__ === 'bigint') {
    let __mc_partition_numeric_value__ = BigInt(__mc_partition_input__ || 0);
    if (__mc_partition_numeric_value__ < 0n) {
      throw new Error('dataIn must be non-negative');
    }
    __mc_partition_bytes__ = new Uint8Array(__mc_partition_target_len__);
    for (let __mc_partition_fill_index__ = __mc_partition_target_len__ - 1; __mc_partition_fill_index__ >= 0; __mc_partition_fill_index__--) {
      __mc_partition_bytes__[__mc_partition_fill_index__] = Number(__mc_partition_numeric_value__ & 0xFFn);
      __mc_partition_numeric_value__ >>= 8n;
    }
    if (__mc_partition_numeric_value__ !== 0n) {
      throw new Error('numeric data exceeds target length');
    }
  } else {
    throw new Error('unsupported dataIn type for fast partition');
  }

  if (__mc_partition_bytes__.length > __mc_partition_target_len__) {
    throw new Error('data length exceeds target length');
  }
  if (__mc_partition_bytes__.length < __mc_partition_target_len__) {
    const __mc_partition_padded_bytes__ = new Uint8Array(__mc_partition_target_len__);
    __mc_partition_padded_bytes__.set(__mc_partition_bytes__, __mc_partition_target_len__ - __mc_partition_bytes__.length);
    __mc_partition_bytes__ = __mc_partition_padded_bytes__;
  }

  if (__mc_partition_word_bytes__ <= 4) {
    for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < __mc_partition_block_count__; __mc_partition_block_index__++) {
      let __mc_partition_scalar_value__ = 0;
      const __mc_partition_start_offset__ = __mc_partition_block_index__ * __mc_partition_word_bytes__;
      for (let __mc_partition_byte_index__ = 0; __mc_partition_byte_index__ < __mc_partition_word_bytes__; __mc_partition_byte_index__++) {
        __mc_partition_scalar_value__ = ((__mc_partition_scalar_value__ << 8) | __mc_partition_bytes__[__mc_partition_start_offset__ + __mc_partition_byte_index__]) >>> 0;
      }
      ${target}[__mc_partition_block_index__] = __mc_partition_scalar_value__;
    }
  } else {
    for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < __mc_partition_block_count__; __mc_partition_block_index__++) {
      const __mc_partition_start_offset__ = __mc_partition_block_index__ * __mc_partition_word_bytes__;
      ${target}[__mc_partition_block_index__] = __mc_partition_bytes__.subarray(
        __mc_partition_start_offset__,
        __mc_partition_start_offset__ + __mc_partition_word_bytes__
      );
    }
  }
}
`;
  return code;
};

// 加速均匀划分二：4 字节完全展开 + 宽块零拷贝直通
javascriptGenerator.forBlock['crypto_partition_to_array_fast2'] = function(block) {
  const src = javascriptGenerator.valueToCode(block, 'SRC', javascriptGenerator.ORDER_ATOMIC) || '[]';
  const count = javascriptGenerator.valueToCode(block, 'COUNT', javascriptGenerator.ORDER_ATOMIC) || '0';
  const width = javascriptGenerator.valueToCode(block, 'WIDTH', javascriptGenerator.ORDER_ATOMIC) || '1';
  const target = javascriptGenerator.valueToCode(block, 'TARGET', javascriptGenerator.ORDER_ATOMIC) || 'W';

  const code = `
// 加速均匀划分二（4 字节完全展开 + 宽块零拷贝直通）
{
  const __mc_partition_input__ = ${src};
  const __mc_partition_block_count__ = Number(${count});
  const __mc_partition_word_bytes__ = Number(${width});
  if (!Number.isInteger(__mc_partition_block_count__) || __mc_partition_block_count__ <= 0) {
    throw new Error('partition count must be a positive integer');
  }
  if (!Number.isInteger(__mc_partition_word_bytes__) || __mc_partition_word_bytes__ <= 0) {
    throw new Error('word width must be a positive integer');
  }
  const __mc_partition_target_len__ = __mc_partition_block_count__ * __mc_partition_word_bytes__;
  let __mc_partition_bytes__;

  if (__mc_partition_input__ instanceof Uint8Array) {
    __mc_partition_bytes__ = __mc_partition_input__;
  } else if (Array.isArray(__mc_partition_input__)) {
    __mc_partition_bytes__ = Uint8Array.from(__mc_partition_input__);
  } else if (typeof __mc_partition_input__ === 'string') {
    __mc_partition_bytes__ = new TextEncoder().encode(__mc_partition_input__);
  } else if (typeof __mc_partition_input__ === 'number' || typeof __mc_partition_input__ === 'bigint') {
    let __mc_partition_numeric_value__ = BigInt(__mc_partition_input__ || 0);
    if (__mc_partition_numeric_value__ < 0n) {
      throw new Error('dataIn must be non-negative');
    }
    __mc_partition_bytes__ = new Uint8Array(__mc_partition_target_len__);
    for (let __mc_partition_fill_index__ = __mc_partition_target_len__ - 1; __mc_partition_fill_index__ >= 0; __mc_partition_fill_index__--) {
      __mc_partition_bytes__[__mc_partition_fill_index__] = Number(__mc_partition_numeric_value__ & 0xFFn);
      __mc_partition_numeric_value__ >>= 8n;
    }
    if (__mc_partition_numeric_value__ !== 0n) {
      throw new Error('numeric data exceeds target length');
    }
  } else {
    throw new Error('unsupported dataIn type for fast partition');
  }

  if (__mc_partition_bytes__.length > __mc_partition_target_len__) {
    throw new Error('data length exceeds target length');
  }
  if (__mc_partition_bytes__.length < __mc_partition_target_len__) {
    const __mc_partition_padded_bytes__ = new Uint8Array(__mc_partition_target_len__);
    __mc_partition_padded_bytes__.set(__mc_partition_bytes__, __mc_partition_target_len__ - __mc_partition_bytes__.length);
    __mc_partition_bytes__ = __mc_partition_padded_bytes__;
  }

  if (__mc_partition_word_bytes__ === 4) {
    for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < __mc_partition_block_count__; __mc_partition_block_index__++) {
      const __mc_partition_start_offset__ = __mc_partition_block_index__ * 4;
      ${target}[__mc_partition_block_index__] = (
        (__mc_partition_bytes__[__mc_partition_start_offset__] << 24) |
        (__mc_partition_bytes__[__mc_partition_start_offset__ + 1] << 16) |
        (__mc_partition_bytes__[__mc_partition_start_offset__ + 2] << 8) |
        (__mc_partition_bytes__[__mc_partition_start_offset__ + 3])
      ) >>> 0;
    }
  } else if (__mc_partition_word_bytes__ <= 4) {
    for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < __mc_partition_block_count__; __mc_partition_block_index__++) {
      let __mc_partition_scalar_value__ = 0;
      const __mc_partition_start_offset__ = __mc_partition_block_index__ * __mc_partition_word_bytes__;
      for (let __mc_partition_byte_index__ = 0; __mc_partition_byte_index__ < __mc_partition_word_bytes__; __mc_partition_byte_index__++) {
        __mc_partition_scalar_value__ = ((__mc_partition_scalar_value__ << 8) | __mc_partition_bytes__[__mc_partition_start_offset__ + __mc_partition_byte_index__]) >>> 0;
      }
      ${target}[__mc_partition_block_index__] = __mc_partition_scalar_value__;
    }
  } else {
    for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < __mc_partition_block_count__; __mc_partition_block_index__++) {
      const __mc_partition_start_offset__ = __mc_partition_block_index__ * __mc_partition_word_bytes__;
      ${target}[__mc_partition_block_index__] = __mc_partition_bytes__.subarray(
        __mc_partition_start_offset__,
        __mc_partition_start_offset__ + __mc_partition_word_bytes__
      );
    }
  }
}
`;
  return code;
};

// 加速均匀划分三：SHA-256 条件快路 + 4 字节完全展开
javascriptGenerator.forBlock['crypto_partition_to_array_fast3'] = function(block) {
  const src = javascriptGenerator.valueToCode(block, 'SRC', javascriptGenerator.ORDER_ATOMIC) || '[]';
  const count = javascriptGenerator.valueToCode(block, 'COUNT', javascriptGenerator.ORDER_ATOMIC) || '0';
  const width = javascriptGenerator.valueToCode(block, 'WIDTH', javascriptGenerator.ORDER_ATOMIC) || '1';
  const target = javascriptGenerator.valueToCode(block, 'TARGET', javascriptGenerator.ORDER_ATOMIC) || 'W';

  const code = `
// 加速均匀划分三（SHA-256 条件快路 + 4 字节完全展开）
{
  const __mc_partition_input__ = ${src};
  const __mc_partition_block_count__ = Number(${count});
  const __mc_partition_word_bytes__ = Number(${width});
  if (!Number.isInteger(__mc_partition_block_count__) || __mc_partition_block_count__ <= 0) {
    throw new Error('partition count must be a positive integer');
  }
  if (!Number.isInteger(__mc_partition_word_bytes__) || __mc_partition_word_bytes__ <= 0) {
    throw new Error('word width must be a positive integer');
  }
  const __mc_partition_target_len__ = __mc_partition_block_count__ * __mc_partition_word_bytes__;

  if (__mc_partition_input__ instanceof Uint8Array && __mc_partition_input__.length === __mc_partition_target_len__) {
    if (__mc_partition_word_bytes__ === 4) {
      for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < __mc_partition_block_count__; __mc_partition_block_index__++) {
        const __mc_partition_start_offset__ = __mc_partition_block_index__ * 4;
        ${target}[__mc_partition_block_index__] = (
          (__mc_partition_input__[__mc_partition_start_offset__] << 24) |
          (__mc_partition_input__[__mc_partition_start_offset__ + 1] << 16) |
          (__mc_partition_input__[__mc_partition_start_offset__ + 2] << 8) |
          (__mc_partition_input__[__mc_partition_start_offset__ + 3])
        ) >>> 0;
      }
    } else if (__mc_partition_word_bytes__ === 64) {
      for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < __mc_partition_block_count__; __mc_partition_block_index__++) {
        const __mc_partition_start_offset__ = __mc_partition_block_index__ * 64;
        ${target}[__mc_partition_block_index__] = __mc_partition_input__.subarray(
          __mc_partition_start_offset__,
          __mc_partition_start_offset__ + 64
        );
      }
    } else if (__mc_partition_word_bytes__ <= 4) {
      for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < __mc_partition_block_count__; __mc_partition_block_index__++) {
        let __mc_partition_scalar_value__ = 0;
        const __mc_partition_start_offset__ = __mc_partition_block_index__ * __mc_partition_word_bytes__;
        for (let __mc_partition_byte_index__ = 0; __mc_partition_byte_index__ < __mc_partition_word_bytes__; __mc_partition_byte_index__++) {
          __mc_partition_scalar_value__ = ((__mc_partition_scalar_value__ << 8) | __mc_partition_input__[__mc_partition_start_offset__ + __mc_partition_byte_index__]) >>> 0;
        }
        ${target}[__mc_partition_block_index__] = __mc_partition_scalar_value__;
      }
    } else {
      for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < __mc_partition_block_count__; __mc_partition_block_index__++) {
        const __mc_partition_start_offset__ = __mc_partition_block_index__ * __mc_partition_word_bytes__;
        ${target}[__mc_partition_block_index__] = __mc_partition_input__.subarray(
          __mc_partition_start_offset__,
          __mc_partition_start_offset__ + __mc_partition_word_bytes__
        );
      }
    }
  } else {
    let __mc_partition_bytes__;

    if (__mc_partition_input__ instanceof Uint8Array) {
      __mc_partition_bytes__ = __mc_partition_input__;
    } else if (Array.isArray(__mc_partition_input__)) {
      __mc_partition_bytes__ = Uint8Array.from(__mc_partition_input__);
    } else if (typeof __mc_partition_input__ === 'string') {
      __mc_partition_bytes__ = new TextEncoder().encode(__mc_partition_input__);
    } else if (typeof __mc_partition_input__ === 'number' || typeof __mc_partition_input__ === 'bigint') {
      let __mc_partition_numeric_value__ = BigInt(__mc_partition_input__ || 0);
      if (__mc_partition_numeric_value__ < 0n) {
        throw new Error('dataIn must be non-negative');
      }
      __mc_partition_bytes__ = new Uint8Array(__mc_partition_target_len__);
      for (let __mc_partition_fill_index__ = __mc_partition_target_len__ - 1; __mc_partition_fill_index__ >= 0; __mc_partition_fill_index__--) {
        __mc_partition_bytes__[__mc_partition_fill_index__] = Number(__mc_partition_numeric_value__ & 0xFFn);
        __mc_partition_numeric_value__ >>= 8n;
      }
      if (__mc_partition_numeric_value__ !== 0n) {
        throw new Error('numeric data exceeds target length');
      }
    } else {
      throw new Error('unsupported dataIn type for fast partition');
    }

    if (__mc_partition_bytes__.length > __mc_partition_target_len__) {
      throw new Error('data length exceeds target length');
    }
    if (__mc_partition_bytes__.length < __mc_partition_target_len__) {
      const __mc_partition_padded_bytes__ = new Uint8Array(__mc_partition_target_len__);
      __mc_partition_padded_bytes__.set(__mc_partition_bytes__, __mc_partition_target_len__ - __mc_partition_bytes__.length);
      __mc_partition_bytes__ = __mc_partition_padded_bytes__;
    }

    if (__mc_partition_word_bytes__ === 4) {
      for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < __mc_partition_block_count__; __mc_partition_block_index__++) {
        const __mc_partition_start_offset__ = __mc_partition_block_index__ * 4;
        ${target}[__mc_partition_block_index__] = (
          (__mc_partition_bytes__[__mc_partition_start_offset__] << 24) |
          (__mc_partition_bytes__[__mc_partition_start_offset__ + 1] << 16) |
          (__mc_partition_bytes__[__mc_partition_start_offset__ + 2] << 8) |
          (__mc_partition_bytes__[__mc_partition_start_offset__ + 3])
        ) >>> 0;
      }
    } else if (__mc_partition_word_bytes__ <= 4) {
      for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < __mc_partition_block_count__; __mc_partition_block_index__++) {
        let __mc_partition_scalar_value__ = 0;
        const __mc_partition_start_offset__ = __mc_partition_block_index__ * __mc_partition_word_bytes__;
        for (let __mc_partition_byte_index__ = 0; __mc_partition_byte_index__ < __mc_partition_word_bytes__; __mc_partition_byte_index__++) {
          __mc_partition_scalar_value__ = ((__mc_partition_scalar_value__ << 8) | __mc_partition_bytes__[__mc_partition_start_offset__ + __mc_partition_byte_index__]) >>> 0;
        }
        ${target}[__mc_partition_block_index__] = __mc_partition_scalar_value__;
      }
    } else {
      for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < __mc_partition_block_count__; __mc_partition_block_index__++) {
        const __mc_partition_start_offset__ = __mc_partition_block_index__ * __mc_partition_word_bytes__;
        ${target}[__mc_partition_block_index__] = __mc_partition_bytes__.subarray(
          __mc_partition_start_offset__,
          __mc_partition_start_offset__ + __mc_partition_word_bytes__
        );
      }
    }
  }
}
`;
  return code;
};

// 加速均匀划分四：快路优先 + 校验外提 + 编译期特化
javascriptGenerator.forBlock['crypto_partition_to_array_fast4'] = function(block) {
  const src = javascriptGenerator.valueToCode(block, 'SRC', javascriptGenerator.ORDER_ATOMIC) || '[]';
  const count = javascriptGenerator.valueToCode(block, 'COUNT', javascriptGenerator.ORDER_ATOMIC) || '0';
  const width = javascriptGenerator.valueToCode(block, 'WIDTH', javascriptGenerator.ORDER_ATOMIC) || '1';
  const target = javascriptGenerator.valueToCode(block, 'TARGET', javascriptGenerator.ORDER_ATOMIC) || 'W';

  function parsePositiveIntLiteral(expr) {
    const text = String(expr || '').trim();
    if (!/^\d+$/.test(text)) return null;
    const n = Number(text);
    return Number.isInteger(n) && n > 0 ? n : null;
  }

  const widthConst = parsePositiveIntLiteral(width);

  let emitBody = '';
  if (widthConst === 4) {
    emitBody = `
  for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < __mc_partition_block_count__; __mc_partition_block_index__++) {
    const __mc_partition_start_offset__ = __mc_partition_block_index__ * 4;
    ${target}[__mc_partition_block_index__] = (
      (__mc_partition_bytes__[__mc_partition_start_offset__] << 24) |
      (__mc_partition_bytes__[__mc_partition_start_offset__ + 1] << 16) |
      (__mc_partition_bytes__[__mc_partition_start_offset__ + 2] << 8) |
      (__mc_partition_bytes__[__mc_partition_start_offset__ + 3])
    ) >>> 0;
  }`;
  } else if (widthConst !== null && widthConst <= 4) {
    emitBody = `
  for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < __mc_partition_block_count__; __mc_partition_block_index__++) {
    let __mc_partition_scalar_value__ = 0;
    const __mc_partition_start_offset__ = __mc_partition_block_index__ * ${widthConst};
    for (let __mc_partition_byte_index__ = 0; __mc_partition_byte_index__ < ${widthConst}; __mc_partition_byte_index__++) {
      __mc_partition_scalar_value__ = ((__mc_partition_scalar_value__ << 8) | __mc_partition_bytes__[__mc_partition_start_offset__ + __mc_partition_byte_index__]) >>> 0;
    }
    ${target}[__mc_partition_block_index__] = __mc_partition_scalar_value__;
  }`;
  } else if (widthConst === 64) {
    emitBody = `
  for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < __mc_partition_block_count__; __mc_partition_block_index__++) {
    const __mc_partition_start_offset__ = __mc_partition_block_index__ * 64;
    ${target}[__mc_partition_block_index__] = __mc_partition_bytes__.subarray(
      __mc_partition_start_offset__,
      __mc_partition_start_offset__ + 64
    );
  }`;
  } else if (widthConst !== null) {
    emitBody = `
  for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < __mc_partition_block_count__; __mc_partition_block_index__++) {
    const __mc_partition_start_offset__ = __mc_partition_block_index__ * ${widthConst};
    ${target}[__mc_partition_block_index__] = __mc_partition_bytes__.subarray(
      __mc_partition_start_offset__,
      __mc_partition_start_offset__ + ${widthConst}
    );
  }`;
  } else {
    emitBody = `
  if (__mc_partition_word_bytes__ === 4) {
    for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < __mc_partition_block_count__; __mc_partition_block_index__++) {
      const __mc_partition_start_offset__ = __mc_partition_block_index__ * 4;
      ${target}[__mc_partition_block_index__] = (
        (__mc_partition_bytes__[__mc_partition_start_offset__] << 24) |
        (__mc_partition_bytes__[__mc_partition_start_offset__ + 1] << 16) |
        (__mc_partition_bytes__[__mc_partition_start_offset__ + 2] << 8) |
        (__mc_partition_bytes__[__mc_partition_start_offset__ + 3])
      ) >>> 0;
    }
  } else if (__mc_partition_word_bytes__ <= 4) {
    for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < __mc_partition_block_count__; __mc_partition_block_index__++) {
      let __mc_partition_scalar_value__ = 0;
      const __mc_partition_start_offset__ = __mc_partition_block_index__ * __mc_partition_word_bytes__;
      for (let __mc_partition_byte_index__ = 0; __mc_partition_byte_index__ < __mc_partition_word_bytes__; __mc_partition_byte_index__++) {
        __mc_partition_scalar_value__ = ((__mc_partition_scalar_value__ << 8) | __mc_partition_bytes__[__mc_partition_start_offset__ + __mc_partition_byte_index__]) >>> 0;
      }
      ${target}[__mc_partition_block_index__] = __mc_partition_scalar_value__;
    }
  } else {
    for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < __mc_partition_block_count__; __mc_partition_block_index__++) {
      const __mc_partition_start_offset__ = __mc_partition_block_index__ * __mc_partition_word_bytes__;
      ${target}[__mc_partition_block_index__] = __mc_partition_bytes__.subarray(
        __mc_partition_start_offset__,
        __mc_partition_start_offset__ + __mc_partition_word_bytes__
      );
    }
  }`;
  }

  const code = `
// 加速均匀划分四（快路优先 + 校验外提 + 编译期特化）
{
  const __mc_partition_input__ = ${src};
  const __mc_partition_block_count__ = Number(${count});
  const __mc_partition_word_bytes__ = Number(${width});
  if (!Number.isInteger(__mc_partition_block_count__) || __mc_partition_block_count__ <= 0) {
    throw new Error('partition count must be a positive integer');
  }
  if (!Number.isInteger(__mc_partition_word_bytes__) || __mc_partition_word_bytes__ <= 0) {
    throw new Error('word width must be a positive integer');
  }
  const __mc_partition_target_len__ = __mc_partition_block_count__ * __mc_partition_word_bytes__;
  let __mc_partition_bytes__ = __mc_partition_input__;

  // 快路：先假设输入已经是可直接切分的 Uint8Array。
  if (!(__mc_partition_bytes__ instanceof Uint8Array && __mc_partition_bytes__.length === __mc_partition_target_len__)) {
    if (__mc_partition_input__ instanceof Uint8Array) {
      __mc_partition_bytes__ = __mc_partition_input__;
    } else if (Array.isArray(__mc_partition_input__)) {
      __mc_partition_bytes__ = Uint8Array.from(__mc_partition_input__);
    } else if (typeof __mc_partition_input__ === 'string') {
      __mc_partition_bytes__ = new TextEncoder().encode(__mc_partition_input__);
    } else if (typeof __mc_partition_input__ === 'number' || typeof __mc_partition_input__ === 'bigint') {
      let __mc_partition_numeric_value__ = BigInt(__mc_partition_input__ || 0);
      if (__mc_partition_numeric_value__ < 0n) {
        throw new Error('dataIn must be non-negative');
      }
      __mc_partition_bytes__ = new Uint8Array(__mc_partition_target_len__);
      for (let __mc_partition_fill_index__ = __mc_partition_target_len__ - 1; __mc_partition_fill_index__ >= 0; __mc_partition_fill_index__--) {
        __mc_partition_bytes__[__mc_partition_fill_index__] = Number(__mc_partition_numeric_value__ & 0xFFn);
        __mc_partition_numeric_value__ >>= 8n;
      }
      if (__mc_partition_numeric_value__ !== 0n) {
        throw new Error('numeric data exceeds target length');
      }
    } else {
      throw new Error('unsupported dataIn type for fast partition');
    }

    if (__mc_partition_bytes__.length > __mc_partition_target_len__) {
      throw new Error('data length exceeds target length');
    }
    if (__mc_partition_bytes__.length < __mc_partition_target_len__) {
      const __mc_partition_padded_bytes__ = new Uint8Array(__mc_partition_target_len__);
      __mc_partition_padded_bytes__.set(__mc_partition_bytes__, __mc_partition_target_len__ - __mc_partition_bytes__.length);
      __mc_partition_bytes__ = __mc_partition_padded_bytes__;
    }
  }
${emitBody}
}
`;
  return code;
};

// 加速均匀划分五：热路径早返回 + 编译期特化
javascriptGenerator.forBlock['crypto_partition_to_array_fast5'] = function(block) {
  const src = javascriptGenerator.valueToCode(block, 'SRC', javascriptGenerator.ORDER_ATOMIC) || '[]';
  const count = javascriptGenerator.valueToCode(block, 'COUNT', javascriptGenerator.ORDER_ATOMIC) || '0';
  const width = javascriptGenerator.valueToCode(block, 'WIDTH', javascriptGenerator.ORDER_ATOMIC) || '1';
  const target = javascriptGenerator.valueToCode(block, 'TARGET', javascriptGenerator.ORDER_ATOMIC) || 'W';

  function parsePositiveIntLiteral(expr) {
    const text = String(expr || '').trim();
    if (!/^\d+$/.test(text)) return null;
    const n = Number(text);
    return Number.isInteger(n) && n > 0 ? n : null;
  }

  function buildPartitionBody(bytesExpr, countExpr, widthExpr) {
    const widthConst = parsePositiveIntLiteral(width);
    const countConst = parsePositiveIntLiteral(count);
    const loopBound = countConst !== null ? String(countConst) : countExpr;

    if (widthConst === 4) {
      return `
    for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < ${loopBound}; __mc_partition_block_index__++) {
      const __mc_partition_start_offset__ = __mc_partition_block_index__ * 4;
      ${target}[__mc_partition_block_index__] = (
        (${bytesExpr}[__mc_partition_start_offset__] << 24) |
        (${bytesExpr}[__mc_partition_start_offset__ + 1] << 16) |
        (${bytesExpr}[__mc_partition_start_offset__ + 2] << 8) |
        (${bytesExpr}[__mc_partition_start_offset__ + 3])
      ) >>> 0;
    }`;
    }

    if (widthConst !== null && widthConst <= 4) {
      return `
    for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < ${loopBound}; __mc_partition_block_index__++) {
      let __mc_partition_scalar_value__ = 0;
      const __mc_partition_start_offset__ = __mc_partition_block_index__ * ${widthConst};
      for (let __mc_partition_byte_index__ = 0; __mc_partition_byte_index__ < ${widthConst}; __mc_partition_byte_index__++) {
        __mc_partition_scalar_value__ = ((__mc_partition_scalar_value__ << 8) | ${bytesExpr}[__mc_partition_start_offset__ + __mc_partition_byte_index__]) >>> 0;
      }
      ${target}[__mc_partition_block_index__] = __mc_partition_scalar_value__;
    }`;
    }

    if (widthConst === 64) {
      return `
    for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < ${loopBound}; __mc_partition_block_index__++) {
      const __mc_partition_start_offset__ = __mc_partition_block_index__ * 64;
      ${target}[__mc_partition_block_index__] = ${bytesExpr}.subarray(
        __mc_partition_start_offset__,
        __mc_partition_start_offset__ + 64
      );
    }`;
    }

    if (widthConst !== null) {
      return `
    for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < ${loopBound}; __mc_partition_block_index__++) {
      const __mc_partition_start_offset__ = __mc_partition_block_index__ * ${widthConst};
      ${target}[__mc_partition_block_index__] = ${bytesExpr}.subarray(
        __mc_partition_start_offset__,
        __mc_partition_start_offset__ + ${widthConst}
      );
    }`;
    }

    return `
    if (${widthExpr} === 4) {
      for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < ${countExpr}; __mc_partition_block_index__++) {
        const __mc_partition_start_offset__ = __mc_partition_block_index__ * 4;
        ${target}[__mc_partition_block_index__] = (
          (${bytesExpr}[__mc_partition_start_offset__] << 24) |
          (${bytesExpr}[__mc_partition_start_offset__ + 1] << 16) |
          (${bytesExpr}[__mc_partition_start_offset__ + 2] << 8) |
          (${bytesExpr}[__mc_partition_start_offset__ + 3])
        ) >>> 0;
      }
    } else if (${widthExpr} <= 4) {
      for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < ${countExpr}; __mc_partition_block_index__++) {
        let __mc_partition_scalar_value__ = 0;
        const __mc_partition_start_offset__ = __mc_partition_block_index__ * ${widthExpr};
        for (let __mc_partition_byte_index__ = 0; __mc_partition_byte_index__ < ${widthExpr}; __mc_partition_byte_index__++) {
          __mc_partition_scalar_value__ = ((__mc_partition_scalar_value__ << 8) | ${bytesExpr}[__mc_partition_start_offset__ + __mc_partition_byte_index__]) >>> 0;
        }
        ${target}[__mc_partition_block_index__] = __mc_partition_scalar_value__;
      }
    } else if (${widthExpr} === 64) {
      for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < ${countExpr}; __mc_partition_block_index__++) {
        const __mc_partition_start_offset__ = __mc_partition_block_index__ * 64;
        ${target}[__mc_partition_block_index__] = ${bytesExpr}.subarray(
          __mc_partition_start_offset__,
          __mc_partition_start_offset__ + 64
        );
      }
    } else {
      for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < ${countExpr}; __mc_partition_block_index__++) {
        const __mc_partition_start_offset__ = __mc_partition_block_index__ * ${widthExpr};
        ${target}[__mc_partition_block_index__] = ${bytesExpr}.subarray(
          __mc_partition_start_offset__,
          __mc_partition_start_offset__ + ${widthExpr}
        );
      }
    }`;
  }

  const hotPathBody = buildPartitionBody('__mc_partition_input__', '__mc_partition_block_count__', '__mc_partition_word_bytes__');
  const fallbackBody = buildPartitionBody('__mc_partition_bytes__', '__mc_partition_block_count__', '__mc_partition_word_bytes__');

  const code = `
// 加速均匀划分五（热路径早返回 + 编译期特化）
{
  const __mc_partition_input__ = ${src};
  const __mc_partition_block_count__ = Number(${count});
  const __mc_partition_word_bytes__ = Number(${width});
  if (!Number.isInteger(__mc_partition_block_count__) || __mc_partition_block_count__ <= 0) {
    throw new Error('partition count must be a positive integer');
  }
  if (!Number.isInteger(__mc_partition_word_bytes__) || __mc_partition_word_bytes__ <= 0) {
    throw new Error('word width must be a positive integer');
  }
  const __mc_partition_target_len__ = __mc_partition_block_count__ * __mc_partition_word_bytes__;

  // SHA-256 常用路径优先：输入本来就是目标长度的 Uint8Array 时，直接完成划分并跳过兼容处理。
  if (__mc_partition_input__ instanceof Uint8Array && __mc_partition_input__.length === __mc_partition_target_len__) {
${hotPathBody}
  } else {
    let __mc_partition_bytes__;

    if (__mc_partition_input__ instanceof Uint8Array) {
      __mc_partition_bytes__ = __mc_partition_input__;
    } else if (Array.isArray(__mc_partition_input__)) {
      __mc_partition_bytes__ = Uint8Array.from(__mc_partition_input__);
    } else if (typeof __mc_partition_input__ === 'string') {
      __mc_partition_bytes__ = new TextEncoder().encode(__mc_partition_input__);
    } else if (typeof __mc_partition_input__ === 'number' || typeof __mc_partition_input__ === 'bigint') {
      let __mc_partition_numeric_value__ = BigInt(__mc_partition_input__ || 0);
      if (__mc_partition_numeric_value__ < 0n) {
        throw new Error('dataIn must be non-negative');
      }
      __mc_partition_bytes__ = new Uint8Array(__mc_partition_target_len__);
      for (let __mc_partition_fill_index__ = __mc_partition_target_len__ - 1; __mc_partition_fill_index__ >= 0; __mc_partition_fill_index__--) {
        __mc_partition_bytes__[__mc_partition_fill_index__] = Number(__mc_partition_numeric_value__ & 0xFFn);
        __mc_partition_numeric_value__ >>= 8n;
      }
      if (__mc_partition_numeric_value__ !== 0n) {
        throw new Error('numeric data exceeds target length');
      }
    } else {
      throw new Error('unsupported dataIn type for fast partition');
    }

    if (__mc_partition_bytes__.length > __mc_partition_target_len__) {
      throw new Error('data length exceeds target length');
    }
    if (__mc_partition_bytes__.length < __mc_partition_target_len__) {
      const __mc_partition_padded_bytes__ = new Uint8Array(__mc_partition_target_len__);
      __mc_partition_padded_bytes__.set(__mc_partition_bytes__, __mc_partition_target_len__ - __mc_partition_bytes__.length);
      __mc_partition_bytes__ = __mc_partition_padded_bytes__;
    }
${fallbackBody}
  }
}
`;
  return code;
};

// 加速均匀划分六：Uint32Array 直读 + 字节序翻转
javascriptGenerator.forBlock['crypto_partition_to_array_fast6'] = function(block) {
  const src = javascriptGenerator.valueToCode(block, 'SRC', javascriptGenerator.ORDER_ATOMIC) || '[]';
  const count = javascriptGenerator.valueToCode(block, 'COUNT', javascriptGenerator.ORDER_ATOMIC) || '0';
  const width = javascriptGenerator.valueToCode(block, 'WIDTH', javascriptGenerator.ORDER_ATOMIC) || '1';
  const target = javascriptGenerator.valueToCode(block, 'TARGET', javascriptGenerator.ORDER_ATOMIC) || 'W';

  function parsePositiveIntLiteral(expr) {
    const text = String(expr || '').trim();
    if (!/^\d+$/.test(text)) return null;
    const n = Number(text);
    return Number.isInteger(n) && n > 0 ? n : null;
  }

  function buildByteAssembleBody(bytesExpr, loopBoundExpr) {
    return `
      for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < ${loopBoundExpr}; __mc_partition_block_index__++) {
        const __mc_partition_start_offset__ = __mc_partition_block_index__ * 4;
        ${target}[__mc_partition_block_index__] = (
          (${bytesExpr}[__mc_partition_start_offset__] << 24) |
          (${bytesExpr}[__mc_partition_start_offset__ + 1] << 16) |
          (${bytesExpr}[__mc_partition_start_offset__ + 2] << 8) |
          (${bytesExpr}[__mc_partition_start_offset__ + 3])
        ) >>> 0;
      }`;
  }

  function buildUint32FastBody(bytesExpr, loopBoundExpr) {
    return `
      if (((${bytesExpr}.byteOffset & 3) === 0)) {
        const __mc_partition_words__ = new Uint32Array(${bytesExpr}.buffer, ${bytesExpr}.byteOffset, ${loopBoundExpr});
        for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < ${loopBoundExpr}; __mc_partition_block_index__++) {
          const __mc_partition_word__ = __mc_partition_words__[__mc_partition_block_index__] >>> 0;
          ${target}[__mc_partition_block_index__] = (
            ((__mc_partition_word__ & 0x000000FF) << 24) |
            ((__mc_partition_word__ & 0x0000FF00) << 8) |
            ((__mc_partition_word__ >>> 8) & 0x0000FF00) |
            (__mc_partition_word__ >>> 24)
          ) >>> 0;
        }
      } else {
${buildByteAssembleBody(bytesExpr, loopBoundExpr)}
      }`;
  }

  function buildPartitionBody(bytesExpr, countExpr, widthExpr) {
    const widthConst = parsePositiveIntLiteral(width);
    const countConst = parsePositiveIntLiteral(count);
    const loopBound = countConst !== null ? String(countConst) : countExpr;

    if (widthConst === 4) {
      return buildUint32FastBody(bytesExpr, loopBound);
    }

    if (widthConst !== null && widthConst <= 4) {
      return `
      for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < ${loopBound}; __mc_partition_block_index__++) {
        let __mc_partition_scalar_value__ = 0;
        const __mc_partition_start_offset__ = __mc_partition_block_index__ * ${widthConst};
        for (let __mc_partition_byte_index__ = 0; __mc_partition_byte_index__ < ${widthConst}; __mc_partition_byte_index__++) {
          __mc_partition_scalar_value__ = ((__mc_partition_scalar_value__ << 8) | ${bytesExpr}[__mc_partition_start_offset__ + __mc_partition_byte_index__]) >>> 0;
        }
        ${target}[__mc_partition_block_index__] = __mc_partition_scalar_value__;
      }`;
    }

    if (widthConst === 64) {
      return `
      for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < ${loopBound}; __mc_partition_block_index__++) {
        const __mc_partition_start_offset__ = __mc_partition_block_index__ * 64;
        ${target}[__mc_partition_block_index__] = ${bytesExpr}.subarray(
          __mc_partition_start_offset__,
          __mc_partition_start_offset__ + 64
        );
      }`;
    }

    if (widthConst !== null) {
      return `
      for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < ${loopBound}; __mc_partition_block_index__++) {
        const __mc_partition_start_offset__ = __mc_partition_block_index__ * ${widthConst};
        ${target}[__mc_partition_block_index__] = ${bytesExpr}.subarray(
          __mc_partition_start_offset__,
          __mc_partition_start_offset__ + ${widthConst}
        );
      }`;
    }

    return `
    if (${widthExpr} === 4) {
${buildUint32FastBody(bytesExpr, countExpr)}
    } else if (${widthExpr} <= 4) {
      for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < ${countExpr}; __mc_partition_block_index__++) {
        let __mc_partition_scalar_value__ = 0;
        const __mc_partition_start_offset__ = __mc_partition_block_index__ * ${widthExpr};
        for (let __mc_partition_byte_index__ = 0; __mc_partition_byte_index__ < ${widthExpr}; __mc_partition_byte_index__++) {
          __mc_partition_scalar_value__ = ((__mc_partition_scalar_value__ << 8) | ${bytesExpr}[__mc_partition_start_offset__ + __mc_partition_byte_index__]) >>> 0;
        }
        ${target}[__mc_partition_block_index__] = __mc_partition_scalar_value__;
      }
    } else if (${widthExpr} === 64) {
      for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < ${countExpr}; __mc_partition_block_index__++) {
        const __mc_partition_start_offset__ = __mc_partition_block_index__ * 64;
        ${target}[__mc_partition_block_index__] = ${bytesExpr}.subarray(
          __mc_partition_start_offset__,
          __mc_partition_start_offset__ + 64
        );
      }
    } else {
      for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < ${countExpr}; __mc_partition_block_index__++) {
        const __mc_partition_start_offset__ = __mc_partition_block_index__ * ${widthExpr};
        ${target}[__mc_partition_block_index__] = ${bytesExpr}.subarray(
          __mc_partition_start_offset__,
          __mc_partition_start_offset__ + ${widthExpr}
        );
      }
    }`;
  }

  const hotPathBody = buildPartitionBody('__mc_partition_input__', '__mc_partition_block_count__', '__mc_partition_word_bytes__');
  const fallbackBody = buildPartitionBody('__mc_partition_bytes__', '__mc_partition_block_count__', '__mc_partition_word_bytes__');

  const code = `
// 加速均匀划分六（Uint32Array 直读 + 字节序翻转）
{
  const __mc_partition_input__ = ${src};
  const __mc_partition_block_count__ = Number(${count});
  const __mc_partition_word_bytes__ = Number(${width});
  if (!Number.isInteger(__mc_partition_block_count__) || __mc_partition_block_count__ <= 0) {
    throw new Error('partition count must be a positive integer');
  }
  if (!Number.isInteger(__mc_partition_word_bytes__) || __mc_partition_word_bytes__ <= 0) {
    throw new Error('word width must be a positive integer');
  }
  const __mc_partition_target_len__ = __mc_partition_block_count__ * __mc_partition_word_bytes__;

  // 保持通用语义，但优先为 SHA-256 的 4 字节分组启用对齐快路。
  if (__mc_partition_input__ instanceof Uint8Array && __mc_partition_input__.length === __mc_partition_target_len__) {
${hotPathBody}
  } else {
    let __mc_partition_bytes__;

    if (__mc_partition_input__ instanceof Uint8Array) {
      __mc_partition_bytes__ = __mc_partition_input__;
    } else if (Array.isArray(__mc_partition_input__)) {
      __mc_partition_bytes__ = Uint8Array.from(__mc_partition_input__);
    } else if (typeof __mc_partition_input__ === 'string') {
      __mc_partition_bytes__ = new TextEncoder().encode(__mc_partition_input__);
    } else if (typeof __mc_partition_input__ === 'number' || typeof __mc_partition_input__ === 'bigint') {
      let __mc_partition_numeric_value__ = BigInt(__mc_partition_input__ || 0);
      if (__mc_partition_numeric_value__ < 0n) {
        throw new Error('dataIn must be non-negative');
      }
      __mc_partition_bytes__ = new Uint8Array(__mc_partition_target_len__);
      for (let __mc_partition_fill_index__ = __mc_partition_target_len__ - 1; __mc_partition_fill_index__ >= 0; __mc_partition_fill_index__--) {
        __mc_partition_bytes__[__mc_partition_fill_index__] = Number(__mc_partition_numeric_value__ & 0xFFn);
        __mc_partition_numeric_value__ >>= 8n;
      }
      if (__mc_partition_numeric_value__ !== 0n) {
        throw new Error('numeric data exceeds target length');
      }
    } else {
      throw new Error('unsupported dataIn type for fast partition');
    }

    if (__mc_partition_bytes__.length > __mc_partition_target_len__) {
      throw new Error('data length exceeds target length');
    }
    if (__mc_partition_bytes__.length < __mc_partition_target_len__) {
      const __mc_partition_padded_bytes__ = new Uint8Array(__mc_partition_target_len__);
      __mc_partition_padded_bytes__.set(__mc_partition_bytes__, __mc_partition_target_len__ - __mc_partition_bytes__.length);
      __mc_partition_bytes__ = __mc_partition_padded_bytes__;
    }
${fallbackBody}
  }
}
`;
  return code;
};

javascriptGenerator.forBlock['crypto_sha256_pad'] = function(block) {
  const left = javascriptGenerator.valueToCode(block, 'LEFT', javascriptGenerator.ORDER_ATOMIC) || 'm_padded';
  const right = javascriptGenerator.valueToCode(block, 'RIGHT', javascriptGenerator.ORDER_ATOMIC) || 'm';
  if (!javascriptGenerator.definitions_) javascriptGenerator.definitions_ = {};
  if (!javascriptGenerator.definitions_['sha256_pad_helper_js']) {
    javascriptGenerator.definitions_['sha256_pad_helper_js'] = `
function sha256Pad(m){
  var src;
  if (m instanceof Uint8Array) {
    src = m;
  } else if (typeof m === 'string') {
    src = new TextEncoder().encode(m);
  } else if (Array.isArray(m)) {
    src = Uint8Array.from(m);
  } else {
    src = Uint8Array.from([]);
  }
  var byteLen = src.length;
  var l = BigInt(byteLen) * 8n;
  var hi = Number(l >> 32n) >>> 0;
  var lo = Number(l & 0xFFFFFFFFn) >>> 0;
  var bytes = Array.from(src);
  bytes.push(0x80);
  var currBits = (bytes.length * 8) % 512;
  var zeroBits = (currBits <= 448) ? (448 - currBits) : (512 - (currBits - 448));
  var zeroBytes = (zeroBits / 8) | 0;
  for (var i = 0; i < zeroBytes; i++) bytes.push(0);
  bytes.push((hi >>> 24) & 0xFF, (hi >>> 16) & 0xFF, (hi >>> 8) & 0xFF, hi & 0xFF);
  bytes.push((lo >>> 24) & 0xFF, (lo >>> 16) & 0xFF, (lo >>> 8) & 0xFF, lo & 0xFF);
  return Uint8Array.from(bytes);
}
`;
  }
  const code = `${left} = sha256Pad(${right});\n`;
  return code;
};

javascriptGenerator.forBlock['crypto_sha256_pad_hex'] = function(block) {
  const left = javascriptGenerator.valueToCode(block, 'LEFT', javascriptGenerator.ORDER_ATOMIC) || 'm_padded';
  const right = javascriptGenerator.valueToCode(block, 'RIGHT', javascriptGenerator.ORDER_ATOMIC) || 'hexstr';
  if (!javascriptGenerator.definitions_) javascriptGenerator.definitions_ = {};
  if (!javascriptGenerator.definitions_['sha256_pad_helper_js']) {
    javascriptGenerator.definitions_['sha256_pad_helper_js'] = `
function sha256Pad(m){
  var src;
  if (m instanceof Uint8Array) {
    src = m;
  } else if (typeof m === 'string') {
    src = new TextEncoder().encode(m);
  } else if (Array.isArray(m)) {
    src = Uint8Array.from(m);
  } else {
    src = Uint8Array.from([]);
  }
  var byteLen = src.length;
  var l = BigInt(byteLen) * 8n;
  var hi = Number(l >> 32n) >>> 0;
  var lo = Number(l & 0xFFFFFFFFn) >>> 0;
  var bytes = Array.from(src);
  bytes.push(0x80);
  var currBits = (bytes.length * 8) % 512;
  var zeroBits = (currBits <= 448) ? (448 - currBits) : (512 - (currBits - 448));
  var zeroBytes = (zeroBits / 8) | 0;
  for (var i = 0; i < zeroBytes; i++) bytes.push(0);
  bytes.push((hi >>> 24) & 0xFF, (hi >>> 16) & 0xFF, (hi >>> 8) & 0xFF, hi & 0xFF);
  bytes.push((lo >>> 24) & 0xFF, (lo >>> 16) & 0xFF, (lo >>> 8) & 0xFF, lo & 0xFF);
  return Uint8Array.from(bytes);
}
`;
  }
  if (!javascriptGenerator.definitions_['hex_to_bytes_helper']) {
    javascriptGenerator.definitions_['hex_to_bytes_helper'] = `
function hexToBytes(hex){
  hex = String(hex).replace(/\\\s+/g,'');
  if (hex.length % 2 !== 0) throw new Error('hex length must be even');
  var out = new Uint8Array(hex.length/2);
  for (var i=0;i<out.length;i++) {
    var b = parseInt(hex.substr(i*2,2),16);
    if (Number.isNaN(b)) throw new Error('invalid hex at position '+(i*2));
    out[i] = b;
  }
  return out;
}
`;
  }
  const code = `${left} = sha256Pad(hexToBytes(${right}));\n`;
  return code;
};
// SM3 压缩：OUT = 压缩(V, W, W')
javascriptGenerator.forBlock['crypto_sm3_compress'] = function(block) {
  const out = javascriptGenerator.valueToCode(block, 'OUT', javascriptGenerator.ORDER_ATOMIC) || 'y';
  const v = javascriptGenerator.valueToCode(block, 'V', javascriptGenerator.ORDER_ATOMIC) || 'V';
  const w = javascriptGenerator.valueToCode(block, 'W', javascriptGenerator.ORDER_ATOMIC) || 'W';
  const wp = javascriptGenerator.valueToCode(block, 'WP', javascriptGenerator.ORDER_ATOMIC) || 'WP';
  
  if (!javascriptGenerator.definitions_) javascriptGenerator.definitions_ = {};
  if (!javascriptGenerator.definitions_['hex_to_bytes_helper']) {
    javascriptGenerator.definitions_['hex_to_bytes_helper'] = `
function hexToBytes(hex){
  hex = String(hex).replace(/\\\s+/g,'');
  if (hex.length % 2 !== 0) throw new Error('hex length must be even');
  var out = new Uint8Array(hex.length/2);
  for (var i=0;i<out.length;i++) {
    var b = parseInt(hex.substr(i*2,2),16);
    if (Number.isNaN(b)) throw new Error('invalid hex at position '+(i*2));
    out[i] = b;
  }
  return out;
}
`;
  }
  if (!javascriptGenerator.definitions_['bytes_to_hex_helper']) {
    javascriptGenerator.definitions_['bytes_to_hex_helper'] = `
function bytesToHex(u8){
  var hex = '';
  for (var i=0;i<u8.length;i++) {
    var s = u8[i].toString(16).padStart(2,'0');
    hex += s;
  }
  return hex;
}
`;
  }
  const code = `
// SM3 压缩（单块，V 为64个十六进制字符）
(function(){
  var _v_hex = String(${v});
  var _v_bytes = hexToBytes(_v_hex);
  if (_v_bytes.length !== 32) throw new Error('V must be 64 hex chars (32 bytes)');
  var _vw = new Uint32Array(8);
  for (var _i=0; _i<8; _i++) {
    var o = _i*4;
    _vw[_i] = (((_v_bytes[o]<<24) | (_v_bytes[o+1]<<16) | (_v_bytes[o+2]<<8) | (_v_bytes[o+3]))>>>0);
  }
  var A=_vw[0]>>>0,B=_vw[1]>>>0,C=_vw[2]>>>0,D=_vw[3]>>>0,E=_vw[4]>>>0,F=_vw[5]>>>0,G=_vw[6]>>>0,H=_vw[7]>>>0;
  for (var j=0;j<64;j++){
    var T = (j<=15)?0x79cc4519:0x7a879d8a;
    var A12 = ((A<<12)|(A>>>20))>>>0;
    var Tj = ((T << (j & 31)) | (T >>> (32 - (j & 31))))>>>0;
    var SS1 = (A12 + E + Tj)>>>0; SS1 = ((SS1<<7)|(SS1>>>25))>>>0;
    var SS2 = (SS1 ^ A12)>>>0;
    var FF = (j<=15) ? (A^B^C) : ((A&B)|(A&C)|(B&C));
    var GG = (j<=15) ? (E^F^G) : ((E&F)|((~E)&G));
    var TT1 = (FF + D + SS2 + (${wp}[j]>>>0))>>>0;
    var TT2 = (GG + H + SS1 + (${w}[j]>>>0))>>>0;
    D = C; C = ((B<<9)|(B>>>23))>>>0; B = A; A = TT1;
    H = G; G = ((F<<19)|(F>>>13))>>>0; F = E; E = (TT2^((TT2<<9)|(TT2>>>23))^((TT2<<17)|(TT2>>>15)))>>>0;
  }
  var _out_bytes = new Uint8Array(32);
  var _final = [A^_vw[0],B^_vw[1],C^_vw[2],D^_vw[3],E^_vw[4],F^_vw[5],G^_vw[6],H^_vw[7]];
  for (var _k=0;_k<8;_k++){
    var _val = _final[_k]>>>0;
    _out_bytes[_k*4] = (_val>>>24)&0xFF;
    _out_bytes[_k*4+1] = (_val>>>16)&0xFF;
    _out_bytes[_k*4+2] = (_val>>>8)&0xFF;
    _out_bytes[_k*4+3] = _val&0xFF;
  }
  ${out} = bytesToHex(_out_bytes);
})();
`;
  return code;
};

// 类型转换为整数：n = int(n)
javascriptGenerator.forBlock['crypto_convert_to_int'] = function(block) {
  const variable = javascriptGenerator.valueToCode(block, 'VAR', javascriptGenerator.ORDER_ATOMIC) || 'n';
  
  const code = `${variable} = parseInt(${variable});\n`;
  return code;
};
