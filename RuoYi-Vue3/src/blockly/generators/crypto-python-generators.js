/**
 * 密码学相关的Python代码生成器
 */

import { pythonGenerator } from 'blockly/python';
// 不对 ES Module 命名空间对象写入属性；在本文件中直接使用 pythonGenerator 作为生成器

// S-box替换代码生成器
pythonGenerator.forBlock['crypto_sbox'] = function(block) {
  const input = block.getFieldValue('Input') || '00';
  const output = block.getFieldValue('Output') || 'B';
  
  return `${output} = sbox[int("${input}", 16)]\n`;
};

// S-box定义代码生成器
pythonGenerator.forBlock['crypto_sbox_def'] = function(block) {
  const box = pythonGenerator.valueToCode(block, 'new_box', pythonGenerator.ORDER_ATOMIC) || '[]';
  
  return `sbox = ${box}\n`;
};

// 4x4 S-box表格代码生成器
pythonGenerator.forBlock['crypto_sbox_4x4'] = function(block) {
  const s_box = [];
  
  // 读取所有表格单元格的值
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const value = block.getFieldValue('S' + col + row) || '0';
      s_box.push(value);
    }
  }
  
  return [`[${s_box.join(', ')}]`, pythonGenerator.ORDER_ATOMIC];
};

// 数学数字输入块的Python代码生成器，直接输出原始内容
pythonGenerator.forBlock['math_number'] = function(block) {
  const code = block.getFieldValue('NUM') || '';
  return [code, pythonGenerator.ORDER_ATOMIC];
};

// 兼容：自定义数字块（避免与内置 math_number 冲突）
pythonGenerator.forBlock['crypto_number'] = pythonGenerator.forBlock['math_number'];

// 新增：8x8 S-box表格代码生成器 (输出一维数组)
pythonGenerator.forBlock['crypto_sbox_8x8'] = function(block) {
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
  return [`[${s_box.join(', ')}]`, pythonGenerator.ORDER_ATOMIC];
};

// 新增：16x16 S-box表格代码生成器 (输出一维数组)
pythonGenerator.forBlock['crypto_sbox_16x16'] = function(block) {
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
  return [`[${s_box.join(', ')}]`, pythonGenerator.ORDER_ATOMIC];
};

// 可配置S-box块代码生成器
pythonGenerator.forBlock['crypto_sbox_configurable'] = function(block) {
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
    return [`[${s_box.join(', ')}]`, pythonGenerator.ORDER_ATOMIC];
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
    return [`[${s_box.join(', ')}]`, pythonGenerator.ORDER_ATOMIC];
  }
};

// 循环左移代码生成器
pythonGenerator.forBlock['crypto_rotate_left'] = function(block) {
  const input = pythonGenerator.valueToCode(block, 'Input', pythonGenerator.ORDER_ATOMIC) || '0';
  const bits = block.getFieldValue('bit') || '0';
  const output = pythonGenerator.valueToCode(block, 'Output', pythonGenerator.ORDER_ATOMIC) || 'result';
  
  return `${output} = ((${input} << ${bits}) | (${input} >> (32 - ${bits}))) & 0xFFFFFFFF\n`;
};

// 带组合操作的循环左移代码生成器
pythonGenerator.forBlock['crypto_rotate_left_op'] = function(block) {
  const input = pythonGenerator.valueToCode(block, 'Input', pythonGenerator.ORDER_ATOMIC) || '0';
  const option = block.getFieldValue('option') || 'ROL32_XOR';
  const bits = block.getFieldValue('bit') || '0';
  const output = pythonGenerator.valueToCode(block, 'Output', pythonGenerator.ORDER_ATOMIC) || 'result';
  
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
pythonGenerator.forBlock['crypto_xor'] = function(block) {
  const instr = block.getFieldValue('instr') || 'XOR';
  const a = pythonGenerator.valueToCode(block, 'A', pythonGenerator.ORDER_ATOMIC) || '0';
  const b = pythonGenerator.valueToCode(block, 'B', pythonGenerator.ORDER_ATOMIC) || '0';
  const c = pythonGenerator.valueToCode(block, 'C', pythonGenerator.ORDER_ATOMIC) || 'result';
  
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
pythonGenerator.forBlock['crypto_logic_compound'] = function(block) {
  const instr = block.getFieldValue('instr') || 'XOR_XOR';
  const a = pythonGenerator.valueToCode(block, 'A', pythonGenerator.ORDER_ATOMIC) || '0';
  const b = pythonGenerator.valueToCode(block, 'B', pythonGenerator.ORDER_ATOMIC) || '0';
  const c = pythonGenerator.valueToCode(block, 'C', pythonGenerator.ORDER_ATOMIC) || 'result';
  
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
pythonGenerator.forBlock['crypto_not'] = function(block) {
  const value1 = pythonGenerator.valueToCode(block, 'VALUE1', pythonGenerator.ORDER_ATOMIC) || '0';
  const value2 = pythonGenerator.valueToCode(block, 'VALUE2', pythonGenerator.ORDER_ATOMIC) || 'result';
  
  return `${value2} = (~${value1}) & 0xFFFFFFFF\n`;
};

// 新增：可插入的按位逻辑运算表达式块生成器
pythonGenerator.forBlock['crypto_bitwise_expr'] = function(block) {
  const a = pythonGenerator.valueToCode(block, 'A', pythonGenerator.ORDER_ATOMIC) || '0';
  const b = pythonGenerator.valueToCode(block, 'B', pythonGenerator.ORDER_ATOMIC) || '0';
  const op = block.getFieldValue('OP') || 'AND';
  let code = '';
  if (op === 'AND') code = `(${a} & ${b}) & 0xFFFFFFFF`;
  else if (op === 'OR') code = `(${a} | ${b}) & 0xFFFFFFFF`;
  else if (op === 'XOR') code = `(${a} ^ ${b}) & 0xFFFFFFFF`;
  else if (op === 'ROL32') code = `(((${a} << ${b}) | (${a} >> (32 - ${b}))) & 0xFFFFFFFF)`;
  else if (op === 'ROR32') code = `(((${a} >> ${b}) | (${a} << (32 - ${b}))) & 0xFFFFFFFF)`;
  else if (op === 'SHL32') code = `(((${a} << ${b})) & 0xFFFFFFFF)`;
  else if (op === 'SHR32') code = `((((${a}) & 0xFFFFFFFF) >> ${b}) & 0xFFFFFFFF)`;
  return [code, pythonGenerator.ORDER_ATOMIC];
};

// 32位按位取反块
pythonGenerator.forBlock['crypto_bitwise_not32'] = function(block) {
  var a = pythonGenerator.valueToCode(block, 'A', pythonGenerator.ORDER_ATOMIC) || '0';
  var code = `(~${a}) & 0xFFFFFFFF`;
  return [code, pythonGenerator.ORDER_ATOMIC];
};

// ECC曲线参数加载代码生成器
pythonGenerator.forBlock['crypto_load_curve_params'] = function(block) {
  const a = block.getFieldValue('a') || '0';
  const b = block.getFieldValue('b') || '0';
  const p = block.getFieldValue('p') || '0';
  
  return `curve = {"a": ${a}, "b": ${b}, "p": ${p}}\n`;
};

// ECC点加载代码生成器
pythonGenerator.forBlock['crypto_load_point'] = function(block) {
  const point = pythonGenerator.valueToCode(block, 'point', pythonGenerator.ORDER_ATOMIC) || 'P';
  const x = block.getFieldValue('x') || '0';
  const y = block.getFieldValue('y') || '0';
  
  return `${point} = {"x": ${x}, "y": ${y}}\n`;
};

// ECC点倍点代码生成器
pythonGenerator.forBlock['crypto_point_double'] = function(block) {
  const value1 = pythonGenerator.valueToCode(block, 'value1', pythonGenerator.ORDER_ATOMIC) || 'P';
  const value2 = pythonGenerator.valueToCode(block, 'value2', pythonGenerator.ORDER_ATOMIC) || 'R';
  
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

// ECC点加法代码生成器 
pythonGenerator.forBlock['crypto_ecc_add'] = function(block) {
  const value1 = pythonGenerator.valueToCode(block, 'value1', pythonGenerator.ORDER_ATOMIC) || 'P';
  const value2 = pythonGenerator.valueToCode(block, 'value2', pythonGenerator.ORDER_ATOMIC) || 'Q';
  const value3 = pythonGenerator.valueToCode(block, 'value3', pythonGenerator.ORDER_ATOMIC) || 'R';
  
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
pythonGenerator.forBlock['crypto_ecc_multiply'] = function(block) {
  const value1 = pythonGenerator.valueToCode(block, 'value1', pythonGenerator.ORDER_ATOMIC) || 'P';
  const value2 = pythonGenerator.valueToCode(block, 'value2', pythonGenerator.ORDER_ATOMIC) || 'R';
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
pythonGenerator.forBlock['crypto_iterate'] = function(block) {
  const varName = block.getFieldValue('VAR') || 'i';
  const times = block.getFieldValue('TIMES') || 32;
  let branch = pythonGenerator.statementToCode(block, 'DO');
  if (!branch || branch.trim() === "") {
    branch = 'pass\n';
  }
  const code = `for ${varName} in range(${times}):\n` + pythonGenerator.prefixLines(branch, '    ');
  return code;
};

// SM4 S-box 替换块代码生成器
pythonGenerator.forBlock['crypto_sm4_sbox_sub'] = function(block) {
  const inputVar = pythonGenerator.valueToCode(block, 'INPUT_VAR', pythonGenerator.ORDER_ATOMIC) || '0';
  const outputVar = pythonGenerator.valueToCode(block, 'OUTPUT_VAR', pythonGenerator.ORDER_ATOMIC) || 'result';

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
pythonGenerator.forBlock['crypto_expr_infix'] = function(block) {
  var value_a = pythonGenerator.valueToCode(block, 'A', pythonGenerator.ORDER_ATOMIC) || '0';
  var value_b = pythonGenerator.valueToCode(block, 'B', pythonGenerator.ORDER_ATOMIC) || '0';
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
  return [code, pythonGenerator.ORDER_ATOMIC];
};

// 赋值模块
pythonGenerator.forBlock['crypto_assign'] = function(block) {
  var left = pythonGenerator.valueToCode(block, 'LEFT', pythonGenerator.ORDER_ATOMIC) || '';
  var right = pythonGenerator.valueToCode(block, 'RIGHT', pythonGenerator.ORDER_ATOMIC) || '';
  var code = left + ' = ' + right + '\n';
  return code;
};

// 求逆元模块
pythonGenerator.forBlock['crypto_mod_inverse'] = function(block) {
  const d = pythonGenerator.valueToCode(block, 'D', pythonGenerator.ORDER_ATOMIC) || 'd';
  const e = pythonGenerator.valueToCode(block, 'E', pythonGenerator.ORDER_ATOMIC) || 'e';
  const phi = pythonGenerator.valueToCode(block, 'PHI', pythonGenerator.ORDER_ATOMIC) || 'phi_n';
  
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

// SHA-256 填充模块
pythonGenerator.forBlock['crypto_sha256_pad'] = function(block) {
  const left = pythonGenerator.valueToCode(block, 'LEFT', pythonGenerator.ORDER_ATOMIC) || 'm_padded';
  const right = pythonGenerator.valueToCode(block, 'RIGHT', pythonGenerator.ORDER_ATOMIC) || 'm';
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
_pad_tmp.extend(b"\\x00" * (_zero_bits // 8))
_pad_tmp.extend((_l_bits).to_bytes(8, 'big'))
${left} = bytes(_pad_tmp)
`;
  return code;
};

pythonGenerator.forBlock['crypto_sha256_pad_hex'] = function(block) {
  const left = pythonGenerator.valueToCode(block, 'LEFT', pythonGenerator.ORDER_ATOMIC) || 'm_padded';
  const right = pythonGenerator.valueToCode(block, 'RIGHT', pythonGenerator.ORDER_ATOMIC) || 'hexstr';
  const code = `
_pad_hex_tmp = bytearray(bytes.fromhex(${right}))
_l_bits = len(_pad_hex_tmp) * 8
_pad_hex_tmp.append(0x80)
_curr_bits = (len(_pad_hex_tmp) * 8) % 512
if _curr_bits <= 448:
    _zero_bits = 448 - _curr_bits
else:
    _zero_bits = 512 - (_curr_bits - 448)
_pad_hex_tmp.extend(b"\\x00" * (_zero_bits // 8))
_pad_hex_tmp.extend((_l_bits).to_bytes(8, 'big'))
${left} = bytes(_pad_hex_tmp)
`;
  return code;
};

// 获取文本块2025.5.22
pythonGenerator.forBlock['crypto_get_text'] = function(block) {
  var text = block.getFieldValue('TEXT') || '';
  return [text, pythonGenerator.ORDER_ATOMIC];
};

// SM3 消息填充：b = 填充(a)2025.9.7
pythonGenerator.forBlock['crypto_sm3_pad'] = function(block) {
  const left = pythonGenerator.valueToCode(block, 'LEFT', pythonGenerator.ORDER_ATOMIC) || 'm_padded';
  const right = pythonGenerator.valueToCode(block, 'RIGHT', pythonGenerator.ORDER_ATOMIC) || 'm';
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

// 兼容：文本字符串填充与通用填充生成逻辑一致
pythonGenerator.forBlock['crypto_sm3_pad_text'] = pythonGenerator.forBlock['crypto_sm3_pad'];

// SM3 十六进制字符串填充：b = 十六进制字符串填充(a)
pythonGenerator.forBlock['crypto_sm3_pad_hex'] = function(block) {
  const left = pythonGenerator.valueToCode(block, 'LEFT', pythonGenerator.ORDER_ATOMIC) || 'm_padded';
  const right = pythonGenerator.valueToCode(block, 'RIGHT', pythonGenerator.ORDER_ATOMIC) || 'hexstr';
  const code = `
_src = ${right}
if isinstance(_src, (bytes, bytearray)):
    _tmp = bytearray(_src)
elif isinstance(_src, str):
    _tmp = bytearray(bytes.fromhex(_src))
elif isinstance(_src, int):
    _bl = (_src.bit_length() + 7) // 8
    _tmp = bytearray(_src.to_bytes(_bl, 'big'))
else:
    _tmp = bytearray(bytes(_src))
_l_bits = len(_tmp) * 8
_tmp.append(0x80)
_curr_bits = (len(_tmp) * 8) % 512
if _curr_bits <= 448:
    _zero_bits = 448 - _curr_bits
else:
    _zero_bits = 512 - (_curr_bits - 448)
_tmp.extend(b"\\x00" * (_zero_bits // 8))
_tmp.extend((_l_bits).to_bytes(8, 'big'))
${left} = bytes(_tmp)
`;
  return code;
};

// 变量长度（比特）2025.9.9
pythonGenerator.forBlock['crypto_bit_length'] = function(block) {
  const x = pythonGenerator.valueToCode(block, 'X', pythonGenerator.ORDER_ATOMIC) || '0';
  // 尽量兼容：优先bytes/bytearray；整数用bit_length；其他尝试len()*8
  const code = `len(${x}) * 8`;
  return [code, pythonGenerator.ORDER_ATOMIC];
};

// 划分 A 为 N 块 至 T[]
pythonGenerator.forBlock['crypto_partition_to_array'] = function(block) {
  const src = pythonGenerator.valueToCode(block, 'SRC', pythonGenerator.ORDER_ATOMIC) || '[]';
  const count = pythonGenerator.valueToCode(block, 'COUNT', pythonGenerator.ORDER_ATOMIC) || '0';
  const target = pythonGenerator.valueToCode(block, 'TARGET', pythonGenerator.ORDER_ATOMIC) || 'W';
  if (String(target).trim() === 'B') {
    const code = `
_blk = ${src}
if isinstance(_blk, int):
    _bl = (_blk.bit_length() + 7) // 8
    _blk = _blk.to_bytes(_bl, 'big')
_total = len(_blk)
_n = int(${count})
if _n <= 0:
    raise ValueError("partition count must be positive")
if _total % _n != 0:
    raise ValueError("data length %d not divisible by count %d" % (_total, _n))
_sz = _total // _n
for _i in range(_n):
    ${target}[_i] = _blk[_i*_sz:(_i+1)*_sz]
`;
    return code;
  } else {
    const code = `
_blk = ${src}
if isinstance(_blk, int):
    _bl = (_blk.bit_length() + 7) // 8
    _blk = _blk.to_bytes(_bl, 'big')
_total = len(_blk)
_n = int(${count})
if _n <= 0:
    raise ValueError("partition count must be positive")
if _total % _n != 0:
    raise ValueError("data length %d not divisible by count %d" % (_total, _n))
_sz = _total // _n
for _i in range(_n):
    ${target}[_i] = int.from_bytes(_blk[_i*_sz:(_i+1)*_sz], 'big')
`;
    return code;
  }
};

// SM3 压缩：OUT = 压缩(V, W, W')
pythonGenerator.forBlock['crypto_sm3_compress'] = function(block) {
  const out = pythonGenerator.valueToCode(block, 'OUT', pythonGenerator.ORDER_ATOMIC) || 'y';
  const v = pythonGenerator.valueToCode(block, 'V', pythonGenerator.ORDER_ATOMIC) || 'V';
  const w = pythonGenerator.valueToCode(block, 'W', pythonGenerator.ORDER_ATOMIC) || 'W';
  const wp = pythonGenerator.valueToCode(block, 'WP', pythonGenerator.ORDER_ATOMIC) || 'WP';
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
pythonGenerator.forBlock['crypto_convert_to_int'] = function(block) {
  const variable = pythonGenerator.valueToCode(block, 'VAR', pythonGenerator.ORDER_ATOMIC) || 'n';
  
  const code = `${variable} = int(${variable})\n`;
  return code;
};

// 保持生成代码原样输出，不再自动包装 primitive_hash
const _origFinish = pythonGenerator.finish;
pythonGenerator.finish = function(code) {
  // 取消强制删除 print 语句的逻辑，恢复标准输出
  return _origFinish ? _origFinish.call(this, code) : code;
};

// 补齐原生 text 模块的生成逻辑（防止某些情况未挂载标准库）
pythonGenerator.forBlock['text'] = function(block) {
  const textValue = block.getFieldValue('TEXT') || '';
  // Python 字符串转义
  const code = JSON.stringify(textValue);
  return [code, pythonGenerator.ORDER_ATOMIC];
};
