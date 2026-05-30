/**
 * 密码学相关的Python代码生成器
 */

import * as Blockly from 'blockly';
import { pythonGenerator } from 'blockly/python';

// 确保Python生成器存在
if (!Blockly.Python) {
  Blockly.Python = pythonGenerator;
}

// S-box替换代码生成器
Blockly.Python['crypto_sbox'] = function(block) {
  const input = block.getFieldValue('Input') || '00';
  const output = block.getFieldValue('Output') || 'B';
  
  return `${output} = sbox[int("${input}", 16)]\n`;
};

// S-box定义代码生成器
Blockly.Python['crypto_sbox_def'] = function(block) {
  const box = Blockly.Python.valueToCode(block, 'new_box', Blockly.Python.ORDER_ATOMIC) || '[]';
  
  return `sbox = ${box}\n`;
};

// 4x4 S-box表格代码生成器
Blockly.Python['crypto_sbox_4x4'] = function(block) {
  const s_box = [];
  
  // 读取所有表格单元格的值
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const value = block.getFieldValue('S' + col + row) || '0';
      s_box.push(value);
    }
  }
  
  return [`[${s_box.join(', ')}]`, Blockly.Python.ORDER_ATOMIC];
};

// 数学数字输入块的Python代码生成器，直接输出原始内容
Blockly.Python['math_number'] = function(block) {
  const code = block.getFieldValue('NUM') || '';
  return [code, Blockly.Python.ORDER_ATOMIC];
};

// 新增：8x8 S-box表格代码生成器 (输出一维数组)
Blockly.Python['crypto_sbox_8x8'] = function(block) {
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
  // 返回一个包含64个十六进制字符串的Python列表
  return [`[${s_box.join(', ')}]`, Blockly.Python.ORDER_ATOMIC];
};

// 新增：16x16 S-box表格代码生成器 (输出一维数组)
Blockly.Python['crypto_sbox_16x16'] = function(block) {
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
  // 返回一个包含256个十六进制字符串的Python列表
  return [`[${s_box.join(', ')}]`, Blockly.Python.ORDER_ATOMIC];
};

// 可配置S-box块代码生成器
Blockly.Python['crypto_sbox_configurable'] = function(block) {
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
    return [`[${s_box.join(', ')}]`, Blockly.Python.ORDER_ATOMIC];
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
    return [`[${s_box.join(', ')}]`, Blockly.Python.ORDER_ATOMIC];
  }
};

// 循环左移代码生成器
Blockly.Python['crypto_rotate_left'] = function(block) {
  const input = Blockly.Python.valueToCode(block, 'Input', Blockly.Python.ORDER_ATOMIC) || '0';
  const bits = block.getFieldValue('bit') || '0';
  const output = Blockly.Python.valueToCode(block, 'Output', Blockly.Python.ORDER_ATOMIC) || 'result';
  
  return `${output} = ((${input} << ${bits}) | (${input} >> (32 - ${bits}))) & 0xFFFFFFFF\n`;
};

// 带组合操作的循环左移代码生成器
Blockly.Python['crypto_rotate_left_op'] = function(block) {
  const input = Blockly.Python.valueToCode(block, 'Input', Blockly.Python.ORDER_ATOMIC) || '0';
  const option = block.getFieldValue('option') || 'ROL32_XOR';
  const bits = block.getFieldValue('bit') || '0';
  const output = Blockly.Python.valueToCode(block, 'Output', Blockly.Python.ORDER_ATOMIC) || 'result';
  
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
  
  return `${output} = (${input} ${operation} ((${input} << ${bits}) | (${input} >> (32 - ${bits})))) & 0xFFFFFFFF\n`;
};

// 异或运算代码生成器
Blockly.Python['crypto_xor'] = function(block) {
  const instr = block.getFieldValue('instr') || 'XOR';
  const a = Blockly.Python.valueToCode(block, 'A', Blockly.Python.ORDER_ATOMIC) || '0';
  const b = Blockly.Python.valueToCode(block, 'B', Blockly.Python.ORDER_ATOMIC) || '0';
  const c = Blockly.Python.valueToCode(block, 'C', Blockly.Python.ORDER_ATOMIC) || 'result';
  
  let operation = '';
  if (instr === 'XOR') {
    operation = '^';
  } else if (instr === 'OR') {
    operation = '|';
  } else if (instr === 'AND') {
    operation = '&';
  }
  
  return `${c} = (${a} ${operation} ${b}) & 0xFFFFFFFF\n`;
};

// 复合逻辑运算代码生成器
Blockly.Python['crypto_logic_compound'] = function(block) {
  const instr = block.getFieldValue('instr') || 'XOR_XOR';
  const a = Blockly.Python.valueToCode(block, 'A', Blockly.Python.ORDER_ATOMIC) || '0';
  const b = Blockly.Python.valueToCode(block, 'B', Blockly.Python.ORDER_ATOMIC) || '0';
  const c = Blockly.Python.valueToCode(block, 'C', Blockly.Python.ORDER_ATOMIC) || 'result';
  
  const [op1, op2] = instr.split('_');
  
  let operation1 = '';
  let operation2 = '';
  
  if (op1 === 'XOR') operation1 = '^';
  else if (op1 === 'OR') operation1 = '|';
  else if (op1 === 'AND') operation1 = '&';
  
  if (op2 === 'XOR') operation2 = '^';
  else if (op2 === 'OR') operation2 = '|';
  else if (op2 === 'AND') operation2 = '&';
  
  return `${c} = ((${a} ${operation1} ${b}) ${operation2} ${b}) & 0xFFFFFFFF\n`;
};

// 非运算代码生成器
Blockly.Python['crypto_not'] = function(block) {
  const value1 = Blockly.Python.valueToCode(block, 'VALUE1', Blockly.Python.ORDER_ATOMIC) || '0';
  const value2 = Blockly.Python.valueToCode(block, 'VALUE2', Blockly.Python.ORDER_ATOMIC) || 'result';
  
  return `${value2} = (~${value1}) & 0xFFFFFFFF\n`;
};

//对模块进行修改。2025.12
// 新增：可插入的按位逻辑运算表达式块生成器
Blockly.Python['crypto_bitwise_expr'] = function(block) {
  const a = Blockly.Python.valueToCode(block, 'A', Blockly.Python.ORDER_ATOMIC) || '0';
  const b = Blockly.Python.valueToCode(block, 'B', Blockly.Python.ORDER_ATOMIC) || '0';
  const op = block.getFieldValue('OP') || 'AND';
  let code = '';
  if (op === 'AND') code = `(${a} & ${b}) & 0xFFFFFFFF`;
  else if (op === 'OR') code = `(${a} | ${b}) & 0xFFFFFFFF`;
  else if (op === 'XOR') code = `(${a} ^ ${b}) & 0xFFFFFFFF`;
  else if (op === 'ROL32') code = `(((${a} << ${b}) | (${a} >> (32 - ${b}))) & 0xFFFFFFFF)`;
  else if (op === 'ROR32') code = `(((${a} >> ${b}) | (${a} << (32 - ${b}))) & 0xFFFFFFFF)`;
  else if (op === 'SHL32') code = `(((${a} << ${b})) & 0xFFFFFFFF)`;
  else if (op === 'SHR32') code = `((((${a}) & 0xFFFFFFFF) >> ${b}) & 0xFFFFFFFF)`;
  return [code, Blockly.Python.ORDER_ATOMIC];
};

// 32位按位取反块
Blockly.Python['crypto_bitwise_not32'] = function(block) {
  var a = Blockly.Python.valueToCode(block, 'A', Blockly.Python.ORDER_ATOMIC) || '0';
  var code = `(~${a}) & 0xFFFFFFFF`;
  return [code, Blockly.Python.ORDER_ATOMIC];
};

// ECC曲线参数加载代码生成器
Blockly.Python['crypto_load_curve_params'] = function(block) {
  const a = block.getFieldValue('a') || '0';
  const b = block.getFieldValue('b') || '0';
  const p = block.getFieldValue('p') || '0';
  
  return `curve = {"a": ${a}, "b": ${b}, "p": ${p}}\n`;
};

// ECC点加载代码生成器
Blockly.Python['crypto_load_point'] = function(block) {
  const point = Blockly.Python.valueToCode(block, 'point', Blockly.Python.ORDER_ATOMIC) || 'P';
  const x = block.getFieldValue('x') || '0';
  const y = block.getFieldValue('y') || '0';
  
  return `${point} = {"x": ${x}, "y": ${y}}\n`;
};

// ECC点倍点代码生成器
Blockly.Python['crypto_point_double'] = function(block) {
  const value1 = Blockly.Python.valueToCode(block, 'value1', Blockly.Python.ORDER_ATOMIC) || 'P';
  const value2 = Blockly.Python.valueToCode(block, 'value2', Blockly.Python.ORDER_ATOMIC) || 'R';
  
  return `
# 点倍点运算
lambda_val = (3 * ${value1}["x"] * ${value1}["x"] + curve["a"]) * pow(2 * ${value1}["y"], -1, curve["p"]) % curve["p"]
${value2} = {
    "x": (lambda_val * lambda_val - 2 * ${value1}["x"]) % curve["p"],
    "y": (lambda_val * (${value1}["x"] - ((lambda_val * lambda_val - 2 * ${value1}["x"]) % curve["p"])) - ${value1}["y"]) % curve["p"]
}
if ${value2}["x"] < 0:
    ${value2}["x"] += curve["p"]
if ${value2}["y"] < 0:
    ${value2}["y"] += curve["p"]
`;
};

Blockly.Python['crypto_mod_inverse'] = function(block) {
  const d = Blockly.Python.valueToCode(block, 'D', Blockly.Python.ORDER_ATOMIC) || 'd';
  const e = Blockly.Python.valueToCode(block, 'E', Blockly.Python.ORDER_ATOMIC) || 'e';
  const phi = Blockly.Python.valueToCode(block, 'PHI', Blockly.Python.ORDER_ATOMIC) || 'phi_n';
  
  const code = `
# 扩展欧几里得算法求模逆元
def extended_gcd(a, b):
    if a == 0:
        return b, 0, 1
    else:
        g, y, x = extended_gcd(b % a, a)
        return g, x - (b // a) * y, y

def mod_inverse(a, m):
    g, x, y = extended_gcd(a, m)
    if g != 1:
        raise Exception('modular inverse does not exist')
    else:
        return (x % m + m) % m

${d} = mod_inverse(${e}, ${phi})
`;
  return code;
};

// ECC点加法代码生成器 
Blockly.Python['crypto_ecc_add'] = function(block) {
  const value1 = Blockly.Python.valueToCode(block, 'value1', Blockly.Python.ORDER_ATOMIC) || 'P';
  const value2 = Blockly.Python.valueToCode(block, 'value2', Blockly.Python.ORDER_ATOMIC) || 'Q';
  const value3 = Blockly.Python.valueToCode(block, 'value3', Blockly.Python.ORDER_ATOMIC) || 'R';
  
  return `
# 点加法运算
if ${value1}["x"] == ${value2}["x"] and ${value1}["y"] == ${value2}["y"]:
    # 点相同，调用倍点公式
    lambda_val = (3 * ${value1}["x"] * ${value1}["x"] + curve["a"]) * pow(2 * ${value1}["y"], -1, curve["p"]) % curve["p"]
    ${value3} = {
        "x": (lambda_val * lambda_val - 2 * ${value1}["x"]) % curve["p"],
        "y": (lambda_val * (${value1}["x"] - ((lambda_val * lambda_val - 2 * ${value1}["x"]) % curve["p"])) - ${value1}["y"]) % curve["p"]
    }
else:
    # 点不同，使用加法公式
    lambda_val = (${value2}["y"] - ${value1}["y"]) * pow(${value2}["x"] - ${value1}["x"], -1, curve["p"]) % curve["p"]
    ${value3} = {
        "x": (lambda_val * lambda_val - ${value1}["x"] - ${value2}["x"]) % curve["p"],
        "y": (lambda_val * (${value1}["x"] - ((lambda_val * lambda_val - ${value1}["x"] - ${value2}["x"]) % curve["p"])) - ${value1}["y"]) % curve["p"]
    }
if ${value3}["x"] < 0:
    ${value3}["x"] += curve["p"]
if ${value3}["y"] < 0:
    ${value3}["y"] += curve["p"]
`;
};

// ECC点乘法代码生成器
Blockly.Python['crypto_ecc_multiply'] = function(block) {
  const value1 = Blockly.Python.valueToCode(block, 'value1', Blockly.Python.ORDER_ATOMIC) || 'P';
  const value2 = Blockly.Python.valueToCode(block, 'value2', Blockly.Python.ORDER_ATOMIC) || 'R';
  const times = block.getFieldValue('times') || '0';
  
  return `
# 点乘法运算 - 使用倍加算法
k = ${times}
P_temp = ${value1}.copy()
result = {"x": 0, "y": 0, "infinity": True}

while k > 0:
    if k & 1:
        # 如果结果点为无穷远点，则直接赋值为当前点
        if result["infinity"]:
            result = {"x": P_temp["x"], "y": P_temp["y"], "infinity": False}
        else:
            # 点加运算
            lambda_val = (result["y"] - P_temp["y"]) * pow(result["x"] - P_temp["x"], -1, curve["p"]) % curve["p"]
            x = (lambda_val * lambda_val - result["x"] - P_temp["x"]) % curve["p"]
            y = (lambda_val * (result["x"] - x) - result["y"]) % curve["p"]
            result = {"x": x, "y": y, "infinity": False}
    
    # 倍点运算
    lambda_val = (3 * P_temp["x"] * P_temp["x"] + curve["a"]) * pow(2 * P_temp["y"], -1, curve["p"]) % curve["p"]
    x = (lambda_val * lambda_val - 2 * P_temp["x"]) % curve["p"]
    y = (lambda_val * (P_temp["x"] - x) - P_temp["y"]) % curve["p"]
    P_temp = {"x": x, "y": y}
    
    k = k >> 1
    
    if result["x"] < 0:
        result["x"] += curve["p"]
    if result["y"] < 0:
        result["y"] += curve["p"]
    if P_temp["x"] < 0:
        P_temp["x"] += curve["p"]
    if P_temp["y"] < 0:
        P_temp["y"] += curve["p"]

${value2} = {"x": result["x"], "y": result["y"]}

# Python中使用内置的pow(a, -1, m)来计算模逆
`;
}; 

// 自定义迭代循环块生成器
Blockly.Python['crypto_iterate'] = function(block) {
  const varName = block.getFieldValue('VAR') || 'i';
  const times = block.getFieldValue('TIMES') || 32;
  let branch = Blockly.Python.statementToCode(block, 'DO');
  if (!branch || branch.trim() === "") {
    branch = 'pass\n';
  }
  const code = `for ${varName} in range(${times}):\n` + Blockly.Python.prefixLines(branch, '    ');
  return code;
};

// SM4 S-box 替换块代码生成器
Blockly.Python['crypto_sm4_sbox_sub'] = function(block) {
  const inputVar = Blockly.Python.valueToCode(block, 'INPUT_VAR', Blockly.Python.ORDER_ATOMIC) || '0';
  const outputVar = Blockly.Python.valueToCode(block, 'OUTPUT_VAR', Blockly.Python.ORDER_ATOMIC) || 'result';

  // Note: S-box substitution now uses the user-defined 'sbox' variable.
  // Ensure 'sbox' is defined (e.g., via 'crypto_sbox_def') before using this block.

  // The helper definition is removed as we generate the code directly now.

  // 生成直接使用用户定义 sbox 的 Python 代码
  const code = `
# Apply S-box substitution byte-wise using the user-defined 'sbox'
if 'sbox' not in globals():
    raise NameError("Global variable 'sbox' is not defined. Please define it first using an S-box definition block.")
if not isinstance(sbox, list) or len(sbox) < 256:
     raise ValueError("Global variable 'sbox' must be a list containing at least 256 elements.")

_input_val = ${inputVar}
_b0 = (_input_val >> 24) & 0xFF
_b1 = (_input_val >> 16) & 0xFF
_b2 = (_input_val >> 8) & 0xFF
_b3 = _input_val & 0xFF

_s_b0 = sbox[_b0]
_s_b1 = sbox[_b1]
_s_b2 = sbox[_b2]
_s_b3 = sbox[_b3]

${outputVar} = (_s_b0 << 24) | (_s_b1 << 16) | (_s_b2 << 8) | _s_b3
`;
  return code;
};


// 可插入表达式块
Blockly.Python['crypto_expr_infix'] = function(block) {
  var value_a = Blockly.Python.valueToCode(block, 'A', Blockly.Python.ORDER_ATOMIC) || '0';
  var value_b = Blockly.Python.valueToCode(block, 'B', Blockly.Python.ORDER_ATOMIC) || '0';
  var op = block.getFieldValue('OP');
  let code = '';
  if(op === 'XOR') {
    code = `(${value_a} ^ ${value_b})`;
  } else if(op === 'AND') {
    code = `(${value_a} & ${value_b})`;
  } else if(op === 'OR') {
    code = `(${value_a} | ${value_b})`;
  } else if(op === 'EQ') {
    code = `(${value_a} == ${value_b})`;
  }
  return [code, Blockly.Python.ORDER_ATOMIC];
};

// 赋值模块
Blockly.Python['crypto_assign'] = function(block) {
  var left = Blockly.Python.valueToCode(block, 'LEFT', Blockly.Python.ORDER_ATOMIC) || '';
  var right = Blockly.Python.valueToCode(block, 'RIGHT', Blockly.Python.ORDER_ATOMIC) || '';
  var code = left + ' = ' + right + '\n';
  return code;
};

// 获取文本块2025.5.22
Blockly.Python['crypto_get_text'] = function(block) {
  var text = block.getFieldValue('TEXT') || '';
  return [text, Blockly.Python.ORDER_ATOMIC];
};

// SM3 消息填充：b = 填充(a)2025.9.7
Blockly.Python['crypto_sm3_pad'] = function(block) {
  const left = Blockly.Python.valueToCode(block, 'LEFT', Blockly.Python.ORDER_ATOMIC) || 'm_padded';
  const right = Blockly.Python.valueToCode(block, 'RIGHT', Blockly.Python.ORDER_ATOMIC) || 'm';
  const code = `
# SM3 padding
_${right}_tmp = bytearray(${right}.encode('utf-8'))
_l_bits = len(_${right}_tmp) * 8
_${right}_tmp.append(0x80)
_curr_bits = (len(_${right}_tmp) * 8) % 512
if _curr_bits <= 448:
    _zero_bits = 448 - _curr_bits
else:
    _zero_bits = 512 - (_curr_bits - 448)
_${right}_tmp.extend(b"\\x00" * (_zero_bits // 8))
_${right}_tmp.extend((_l_bits).to_bytes(8, 'big'))
${left} = bytes(_${right}_tmp)
`;
  return code;
};

// SM3 十六进制字符串填充：b = 十六进制字符串填充(a)
Blockly.Python['crypto_sm3_pad_hex'] = function(block) {
  const left = Blockly.Python.valueToCode(block, 'LEFT', Blockly.Python.ORDER_ATOMIC) || 'm_padded';
  const right = Blockly.Python.valueToCode(block, 'RIGHT', Blockly.Python.ORDER_ATOMIC) || 'hexstr';
  const code = `
# SM3 hex 字符串填充
_${right}_tmp = bytearray(bytes.fromhex(${right}))
_l_bits = len(_${right}_tmp) * 8
_${right}_tmp.append(0x80)
_curr_bits = (len(_${right}_tmp) * 8) % 512
if _curr_bits <= 448:
    _zero_bits = 448 - _curr_bits
else:
    _zero_bits = 512 - (_curr_bits - 448)
_${right}_tmp.extend(b"\\x00" * (_zero_bits // 8))
_${right}_tmp.extend((_l_bits).to_bytes(8, 'big'))
${left} = bytes(_${right}_tmp)
`;
  return code;
};

Blockly.Python['crypto_sha256_pad'] = function(block) {
  const left = Blockly.Python.valueToCode(block, 'LEFT', Blockly.Python.ORDER_ATOMIC) || 'm_padded';
  const right = Blockly.Python.valueToCode(block, 'RIGHT', Blockly.Python.ORDER_ATOMIC) || 'm';
  const code = `
_sha256_pad_src = ${right}
if isinstance(_sha256_pad_src, (bytes, bytearray)):
    _pad_tmp = bytearray(_sha256_pad_src)
elif isinstance(_sha256_pad_src, str):
    _pad_tmp = bytearray(_sha256_pad_src.encode('utf-8'))
elif isinstance(_sha256_pad_src, list):
    _pad_tmp = bytearray(_sha256_pad_src)
else:
    _pad_tmp = bytearray()
_l_bits = len(_pad_tmp) * 8
_pad_tmp.append(0x80)
_curr_bits = (len(_pad_tmp) * 8) % 512
if _curr_bits <= 448:
    _zero_bits = 448 - _curr_bits
else:
    _zero_bits = 512 - (_curr_bits - 448)
_pad_tmp.extend(b"\x00" * (_zero_bits // 8))
_pad_tmp.extend((_l_bits).to_bytes(8, 'big'))
${left} = bytes(_pad_tmp)
`;
  return code;
};

Blockly.Python['crypto_sha256_pad_hex'] = function(block) {
  const left = Blockly.Python.valueToCode(block, 'LEFT', Blockly.Python.ORDER_ATOMIC) || 'm_padded';
  const right = Blockly.Python.valueToCode(block, 'RIGHT', Blockly.Python.ORDER_ATOMIC) || 'hexstr';
  const code = `
_pad_hex_tmp = bytearray(bytes.fromhex(${right}))
_l_bits = len(_pad_hex_tmp) * 8
_pad_hex_tmp.append(0x80)
_curr_bits = (len(_pad_hex_tmp) * 8) % 512
if _curr_bits <= 448:
    _zero_bits = 448 - _curr_bits
else:
    _zero_bits = 512 - (_curr_bits - 448)
_pad_hex_tmp.extend(b"\x00" * (_zero_bits // 8))
_pad_hex_tmp.extend((_l_bits).to_bytes(8, 'big'))
${left} = bytes(_pad_hex_tmp)
`;
  return code;
};

// 变量长度（比特）2025.9.9
Blockly.Python['crypto_bit_length'] = function(block) {
  const x = Blockly.Python.valueToCode(block, 'X', Blockly.Python.ORDER_ATOMIC) || '0';
  // 尽量兼容：优先bytes/bytearray；整数用bit_length；其他尝试len()*8
  const code = `len(${x}) * 8`;
  return [code, Blockly.Python.ORDER_ATOMIC];
};

// 划分 A 为 N 块 至 T[]
// 旧版模块保留，仅用于兼容；存在安全隐患/BUG，2026-05-04
Blockly.Python['crypto_partition_to_array'] = function(block) {
  const src = Blockly.Python.valueToCode(block, 'SRC', Blockly.Python.ORDER_ATOMIC) || '[]';
  const count = Blockly.Python.valueToCode(block, 'COUNT', Blockly.Python.ORDER_ATOMIC) || '0';
  const target = Blockly.Python.valueToCode(block, 'TARGET', Blockly.Python.ORDER_ATOMIC) || 'W';
  const code = `
# 均匀划分（严格整除，写入预分配数组）
_mc_legacy_partition_input_bytes_20260504 = ${src}
if isinstance(_mc_legacy_partition_input_bytes_20260504, int):
    _mc_legacy_partition_byte_len_20260504 = (_mc_legacy_partition_input_bytes_20260504.bit_length() + 7) // 8   # 用 bit_length 算
    _mc_legacy_partition_input_bytes_20260504 = _mc_legacy_partition_input_bytes_20260504.to_bytes(_mc_legacy_partition_byte_len_20260504, 'big')
_mc_legacy_partition_total_len_20260504 = len(_mc_legacy_partition_input_bytes_20260504)
_mc_legacy_partition_block_count_20260504 = int(${count})
if _mc_legacy_partition_block_count_20260504 <= 0:
    raise ValueError("partition count must be positive")
if _mc_legacy_partition_total_len_20260504 % _mc_legacy_partition_block_count_20260504 != 0:
    raise ValueError("data length %d not divisible by count %d" % (_mc_legacy_partition_total_len_20260504, _mc_legacy_partition_block_count_20260504))
_mc_legacy_partition_chunk_size_20260504 = _mc_legacy_partition_total_len_20260504 // _mc_legacy_partition_block_count_20260504
for _mc_legacy_partition_index_20260504 in range(_mc_legacy_partition_block_count_20260504):
    ${target}[_mc_legacy_partition_index_20260504] = int.from_bytes(_mc_legacy_partition_input_bytes_20260504[_mc_legacy_partition_index_20260504*_mc_legacy_partition_chunk_size_20260504:(_mc_legacy_partition_index_20260504+1)*_mc_legacy_partition_chunk_size_20260504], 'big')
`;
  return code;
};

// 安全版均匀划分 2026-05-04
Blockly.Python['crypto_partition_to_array_safe'] = function(block) {
  const src = Blockly.Python.valueToCode(block, 'SRC', Blockly.Python.ORDER_ATOMIC) || '[]';
  const count = Blockly.Python.valueToCode(block, 'COUNT', Blockly.Python.ORDER_ATOMIC) || '0';
  const width = Blockly.Python.valueToCode(block, 'WIDTH', Blockly.Python.ORDER_ATOMIC) || '1';
  const target = Blockly.Python.valueToCode(block, 'TARGET', Blockly.Python.ORDER_ATOMIC) || 'W';
  const code = `
# 均匀划分 
_mc_partition_input = ${src}
_mc_partition_block_count = int(${count})
_mc_partition_word_bytes = int(${width})
if _mc_partition_block_count <= 0:
    raise ValueError("partition count must be positive")
if _mc_partition_word_bytes <= 0:
    raise ValueError("word width must be positive")
_mc_partition_target_len = _mc_partition_block_count * _mc_partition_word_bytes

if isinstance(_mc_partition_input, int):
    if _mc_partition_input < 0:
        raise ValueError("dataIn must be non-negative")
    _mc_partition_bytes = _mc_partition_input.to_bytes(_mc_partition_target_len, 'big')
elif isinstance(_mc_partition_input, bytes):
    _mc_partition_bytes = _mc_partition_input
elif isinstance(_mc_partition_input, bytearray):
    _mc_partition_bytes = bytes(_mc_partition_input)
elif isinstance(_mc_partition_input, str):
    _mc_partition_bytes = _mc_partition_input.encode('utf-8')
else:
    _mc_partition_bytes = bytes(_mc_partition_input)

if len(_mc_partition_bytes) > _mc_partition_target_len:
    raise ValueError("data length %d exceeds target length %d" % (len(_mc_partition_bytes), _mc_partition_target_len))
if len(_mc_partition_bytes) < _mc_partition_target_len:
    _mc_partition_bytes = (b"\\x00" * (_mc_partition_target_len - len(_mc_partition_bytes))) + _mc_partition_bytes

for _mc_partition_index in range(_mc_partition_block_count):
    _mc_partition_start = _mc_partition_index * _mc_partition_word_bytes
    _mc_partition_chunk = _mc_partition_bytes[_mc_partition_start:_mc_partition_start + _mc_partition_word_bytes]
    ${target}[_mc_partition_index] = int.from_bytes(_mc_partition_chunk, 'big')
`;
  return code;
};

// SM3 压缩：OUT = 压缩(V, W, W')
Blockly.Python['crypto_sm3_compress'] = function(block) {
  const out = Blockly.Python.valueToCode(block, 'OUT', Blockly.Python.ORDER_ATOMIC) || 'y';
  const v = Blockly.Python.valueToCode(block, 'V', Blockly.Python.ORDER_ATOMIC) || 'V';
  const w = Blockly.Python.valueToCode(block, 'W', Blockly.Python.ORDER_ATOMIC) || 'W';
  const wp = Blockly.Python.valueToCode(block, 'WP', Blockly.Python.ORDER_ATOMIC) || 'WP';
  const code = `
# SM3 压缩（单块，V 为64个十六进制字符）
_v_hex = str(${v})
_v_bytes = bytes.fromhex(_v_hex)
if len(_v_bytes) != 32:
    raise ValueError("V must be 64 hex chars (32 bytes)")
_vw = [int.from_bytes(_v_bytes[i:i+4], 'big') for i in range(0, 32, 4)]
_A,_B,_C,_D,_E,_F,_G,_H = _vw[0],_vw[1],_vw[2],_vw[3],_vw[4],_vw[5],_vw[6],_vw[7]
for _j in range(64):
    _T = 0x79cc4519 if _j <= 15 else 0x7a879d8a
    _A12 = ((_A << 12) | (_A >> (32 - 12))) & 0xFFFFFFFF
    _SS1 = ((_A12 + _E + (((_T << (_j % 32)) | (_T >> (32 - (_j % 32)))) & 0xFFFFFFFF)) & 0xFFFFFFFF)
    _SS1 = ((_SS1 << 7) | (_SS1 >> (32 - 7))) & 0xFFFFFFFF
    _SS2 = _SS1 ^ _A12
    if _j <= 15:
        _FF = (_A ^ _B ^ _C) & 0xFFFFFFFF
        _GG = (_E ^ _F ^ _G) & 0xFFFFFFFF
    else:
        _FF = ((_A & _B) | (_A & _C) | (_B & _C)) & 0xFFFFFFFF
        _GG = ((_E & _F) | ((~_E) & _G)) & 0xFFFFFFFF
    _TT1 = (_FF + _D + _SS2 + ${wp}[_j]) & 0xFFFFFFFF
    _TT2 = (_GG + _H + _SS1 + ${w}[_j]) & 0xFFFFFFFF
    _D = _C
    _C = ((_B << 9) | (_B >> (32 - 9))) & 0xFFFFFFFF
    _B = _A
    _A = _TT1
    _H = _G
    _G = ((_F << 19) | (_F >> (32 - 19))) & 0xFFFFFFFF
    _F = _E
    _X = _TT2
    _E = (_X ^ ((_X << 9) | (_X >> (32 - 9))) ^ ((_X << 17) | (_X >> (32 - 17)))) & 0xFFFFFFFF
_y_words = [(_A ^ _vw[0]) & 0xFFFFFFFF, (_B ^ _vw[1]) & 0xFFFFFFFF, (_C ^ _vw[2]) & 0xFFFFFFFF, (_D ^ _vw[3]) & 0xFFFFFFFF,
            (_E ^ _vw[4]) & 0xFFFFFFFF, (_F ^ _vw[5]) & 0xFFFFFFFF, (_G ^ _vw[6]) & 0xFFFFFFFF, (_H ^ _vw[7]) & 0xFFFFFFFF]
_y_bytes = b''.join((x.to_bytes(4, 'big') for x in _y_words))
${out} = _y_bytes.hex()
`;
  return code;
};

// 类型转换为整数：n = int(n)
Blockly.Python['crypto_convert_to_int'] = function(block) {
  const variable = Blockly.Python.valueToCode(block, 'VAR', Blockly.Python.ORDER_ATOMIC) || 'n';
  
  const code = `${variable} = int(${variable})\n`;
  return code;
};

// ======== 保守适配 fast 系列模块 (Python) ========
Blockly.Python['crypto_sm3_pad_hex_fast'] = Blockly.Python['crypto_sm3_pad_hex'];
Blockly.Python['crypto_sm3_pad_hex_fast2'] = Blockly.Python['crypto_sm3_pad_hex'];

Blockly.Python['crypto_partition_to_array_fast'] = Blockly.Python['crypto_partition_to_array_safe'];
Blockly.Python['crypto_partition_to_array_fast2'] = Blockly.Python['crypto_partition_to_array_safe'];
Blockly.Python['crypto_partition_to_array_fast3'] = Blockly.Python['crypto_partition_to_array_safe'];
Blockly.Python['crypto_partition_to_array_fast4'] = Blockly.Python['crypto_partition_to_array_safe'];
Blockly.Python['crypto_partition_to_array_fast5'] = Blockly.Python['crypto_partition_to_array_safe'];
Blockly.Python['crypto_partition_to_array_fast6'] = Blockly.Python['crypto_partition_to_array_safe'];

Blockly.Python['crypto_group_count_fast'] = function(block) {
  const left = Blockly.Python.valueToCode(block, 'LEFT', Blockly.Python.ORDER_ATOMIC) || 'n';
  const data = Blockly.Python.valueToCode(block, 'DATA', Blockly.Python.ORDER_ATOMIC) || 'data';
  const unit = Blockly.Python.valueToCode(block, 'UNIT', Blockly.Python.ORDER_ATOMIC) || '512';

  const code = `
_mc_group_data = ${data}
if isinstance(_mc_group_data, int):
    _mc_group_bits = max(0, _mc_group_data).bit_length()
elif hasattr(_mc_group_data, '__len__'):
    _mc_group_bits = len(_mc_group_data) * 8
else:
    _mc_group_bits = 0
${left} = (_mc_group_bits + int(${unit}) - 1) // int(${unit})
`;
  return code;
};

