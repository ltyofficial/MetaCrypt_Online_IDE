/**
 * 密码学相关的MCL伪代码生成器
 * MCL (Meta Crypto Language) - 专门为Blockly开发的伪代码语言
 */

import MCL from '../blockly-mcl.js';

// S盒操作
MCL.forBlock['crypto_sbox'] = function(block) {
  var code = 'APPLY SBOX TRANSFORMATION\n';
  return code;
};

// S盒定义
MCL.forBlock['crypto_sbox_def'] = function(block) {
  const box = MCL.valueToCode(block, 'new_box', MCL.ORDER_ATOMIC) || 'DEFAULT_SBOX';
  var code = 'DEFINE SBOX: ' + box + '\n';
  return code;
};

// 4x4 S盒
MCL.forBlock['crypto_sbox_4x4'] = function(block) {
  var s_box = 'SBOX_4x4 = [\n';
  for (var i = 0; i < 4; i++) {
    s_box += '  [';
    for (var j = 0; j < 4; j++) {
      var value = block.getFieldValue('CELL_' + i + '_' + j);
      s_box += value;
      if (j < 3) s_box += ', ';
    }
    s_box += ']';
    if (i < 3) s_box += ',';
    s_box += '\n';
  }
  s_box += ']';
  
  return [s_box, MCL.ORDER_ATOMIC];
};

// 左旋转操作
MCL.forBlock['crypto_rotate_left'] = function(block) {
  const input = MCL.valueToCode(block, 'Input', MCL.ORDER_ATOMIC) || 'INPUT_VAR';
  const bits = block.getFieldValue('BITS');
  const output = MCL.valueToCode(block, 'Output', MCL.ORDER_ATOMIC) || 'OUTPUT_VAR';
  
  var code = 'ROTATE_LEFT ' + input + ' BY ' + bits + ' BITS -> ' + output + '\n';
  
  return code;
};

// 左旋转操作（操作数版本）
MCL.forBlock['crypto_rotate_left_op'] = function(block) {
  const input = MCL.valueToCode(block, 'Input', MCL.ORDER_ATOMIC) || 'INPUT_VAR';
  const bits = block.getFieldValue('BITS');
  const output = MCL.valueToCode(block, 'Output', MCL.ORDER_ATOMIC) || 'OUTPUT_VAR';
  
  var code = 'ROTATE_LEFT_OP ' + input + ' BY ' + bits + ' BITS -> ' + output + '\n';
  
  return code;
};

// 异或操作
MCL.forBlock['crypto_xor'] = function(block) {
  const a = MCL.valueToCode(block, 'A', MCL.ORDER_ATOMIC) || 'VAR_A';
  const b = MCL.valueToCode(block, 'B', MCL.ORDER_ATOMIC) || 'VAR_B';
  const c = MCL.valueToCode(block, 'C', MCL.ORDER_ATOMIC) || 'VAR_C';
  
  var code = 'XOR ' + a + ' WITH ' + b + ' -> ' + c + '\n';
  
  return code;
};

// 复合逻辑操作
MCL.forBlock['crypto_logic_compound'] = function(block) {
  const operation = block.getFieldValue('OP');
  const a = MCL.valueToCode(block, 'A', MCL.ORDER_ATOMIC) || 'VAR_A';
  const b = MCL.valueToCode(block, 'B', MCL.ORDER_ATOMIC) || 'VAR_B';
  const c = MCL.valueToCode(block, 'C', MCL.ORDER_ATOMIC) || 'VAR_C';
  
  var code = 'LOGIC_' + operation + ' ' + a + ' WITH ' + b + ' -> ' + c + '\n';
  
  return code;
};

// 非操作
MCL.forBlock['crypto_not'] = function(block) {
  const value1 = MCL.valueToCode(block, 'VALUE1', MCL.ORDER_ATOMIC) || 'INPUT_VAR';
  const value2 = MCL.valueToCode(block, 'VALUE2', MCL.ORDER_ATOMIC) || 'OUTPUT_VAR';
  
  var code = 'NOT ' + value1 + ' -> ' + value2 + '\n';
  return code;
};

// 按位逻辑运算表达式
MCL.forBlock['crypto_bitwise_expr'] = function(block) {
  const a = MCL.valueToCode(block, 'A', MCL.ORDER_ATOMIC) || 'VAR_A';
  const b = MCL.valueToCode(block, 'B', MCL.ORDER_ATOMIC) || 'VAR_B';
  const op = block.getFieldValue('OP') || 'AND';
  
  let operation = '';
  if (op === 'AND') operation = 'BITWISE_AND';
  else if (op === 'OR') operation = 'BITWISE_OR';
  else if (op === 'XOR') operation = 'BITWISE_XOR';
  else if (op === 'ROL32') operation = 'ROTATE_LEFT_32';
  else if (op === 'ROR32') operation = 'ROTATE_RIGHT_32';
  else if (op === 'SHL32') operation = 'SHIFT_LEFT_32';
  else if (op === 'SHR32') operation = 'SHIFT_RIGHT_32';
  
  var code = operation + '(' + a + ', ' + b + ')';
  return [code, MCL.ORDER_ATOMIC];
};

// 求逆元模块
MCL.forBlock['crypto_mod_inverse'] = function(block) {
  const d = MCL.valueToCode(block, 'D', MCL.ORDER_ATOMIC) || 'D';
  const e = MCL.valueToCode(block, 'E', MCL.ORDER_ATOMIC) || 'E';
  const phi = MCL.valueToCode(block, 'PHI', MCL.ORDER_ATOMIC) || 'PHI_N';
  var code = 'MOD_INV ' + e + ' MOD ' + phi + ' -> ' + d + '\n';
  return code;
};

// SHA-256 填充模块
MCL.forBlock['crypto_sha256_pad'] = function(block) {
  const left = MCL.valueToCode(block, 'LEFT', MCL.ORDER_ATOMIC) || 'PAD_OUT';
  const right = MCL.valueToCode(block, 'RIGHT', MCL.ORDER_ATOMIC) || 'MESSAGE';
  var code = left + ' = SHA256_PAD(' + right + ')\n';
  return code;
};

MCL.forBlock['crypto_sha256_pad_hex'] = function(block) {
  const left = MCL.valueToCode(block, 'LEFT', MCL.ORDER_ATOMIC) || 'PAD_OUT';
  const right = MCL.valueToCode(block, 'RIGHT', MCL.ORDER_ATOMIC) || 'HEX_MESSAGE';
  var code = left + ' = SHA256_PAD_HEX(' + right + ')\n';
  return code;
};

// 加载椭圆曲线参数
MCL.forBlock['crypto_load_curve_params'] = function(block) {
  var code = 'LOAD ELLIPTIC_CURVE_PARAMETERS\n';
  return code;
};

// 加载点
MCL.forBlock['crypto_load_point'] = function(block) {
  const point = MCL.valueToCode(block, 'point', MCL.ORDER_ATOMIC) || 'POINT_P';
  
  var code = 'LOAD POINT ' + point + '\n';
  return code;
};

// 点倍乘
MCL.forBlock['crypto_point_double'] = function(block) {
  const value1 = MCL.valueToCode(block, 'value1', MCL.ORDER_ATOMIC) || 'POINT_P';
  const value2 = MCL.valueToCode(block, 'value2', MCL.ORDER_ATOMIC) || 'RESULT_POINT';
  
  var code = 'POINT_DOUBLE ' + value1 + ' -> ' + value2 + '\n';
  return code;
};

// 椭圆曲线点加法
MCL.forBlock['crypto_ecc_add'] = function(block) {
  const value1 = MCL.valueToCode(block, 'value1', MCL.ORDER_ATOMIC) || 'POINT_P1';
  const value2 = MCL.valueToCode(block, 'value2', MCL.ORDER_ATOMIC) || 'POINT_P2';
  const value3 = MCL.valueToCode(block, 'value3', MCL.ORDER_ATOMIC) || 'POINT_P3';
  
  var code = 'ECC_ADD ' + value1 + ' + ' + value2 + ' -> ' + value3 + '\n';
  return code;
};

// 椭圆曲线标量乘法
MCL.forBlock['crypto_ecc_multiply'] = function(block) {
  const value1 = MCL.valueToCode(block, 'value1', MCL.ORDER_ATOMIC) || 'POINT_P';
  const value2 = MCL.valueToCode(block, 'value2', MCL.ORDER_ATOMIC) || 'SCALAR_K';
  
  var code = 'ECC_MULTIPLY ' + value1 + ' * ' + value2 + '\n';
  return code;
};

// SM3压缩函数
MCL.forBlock['crypto_sm3_compress'] = function(block) {
  var code = 'SM3_COMPRESS_FUNCTION\n';
  return code;
};

// 类型转换为整数
MCL.forBlock['crypto_convert_to_int'] = function(block) {
  const variable = MCL.valueToCode(block, 'VAR', MCL.ORDER_ATOMIC) || 'variable';
  var code = 'CONVERT_TO_INT ' + variable + '\n';
  return code;
};

// 可配置S盒
MCL.forBlock['crypto_sbox_configurable'] = function(block) {
  // 获取用户设置的行数和列数
  const rows = parseInt(block.getFieldValue('ROWS_COUNT')) || 4;
  const cols = parseInt(block.getFieldValue('COLS_COUNT')) || 4;
  
  // 获取用户选择的输出格式
  const outputFormat = block.getFieldValue('OUTPUT_FORMAT') || block.outputFormat_ || '2d';
  
  // 收集所有输入值
  let values = [];
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const value = block.getFieldValue('S' + i + j) || '0';
      values.push(value);
    }
  }
  
  // 根据输出格式生成不同的MCL代码
  let arrayStr;
  if (outputFormat === '1d') {
    // 一维数组格式：SBOX_行数x列数[值1, 值2, 值3, ...]
    arrayStr = '[' + values.join(', ') + ']';
  } else {
    // 二维数组格式：SBOX_行数x列数[[行1], [行2], ...]
    let rows2d = [];
    for (let i = 0; i < rows; i++) {
      let rowValues = [];
      for (let j = 0; j < cols; j++) {
        rowValues.push(values[i * cols + j]);
      }
      rows2d.push('[' + rowValues.join(', ') + ']');
    }
    arrayStr = '[' + rows2d.join(', ') + ']';
  }
  
  var code = 'SBOX_' + rows + 'x' + cols + arrayStr;
  
  return [code, MCL.ORDER_ATOMIC];
};

// 8x8 S盒
MCL.forBlock['crypto_sbox_8x8'] = function(block) {
  var code = 'APPLY SBOX_8x8\n';
  return code;
};

// 16x16 S盒
MCL.forBlock['crypto_sbox_16x16'] = function(block) {
  var code = 'APPLY SBOX_16x16\n';
  return code;
};

// SM4 S盒替换
MCL.forBlock['crypto_sm4_sbox_sub'] = function(block) {
  const input = MCL.valueToCode(block, 'INPUT', MCL.ORDER_ATOMIC) || 'INPUT_VAR';
  const output = MCL.valueToCode(block, 'OUTPUT', MCL.ORDER_ATOMIC) || 'OUTPUT_VAR';
  var code = 'SM4_SBOX_SUBSTITUTE ' + input + ' -> ' + output + '\n';
  return code;
};

// 赋值操作
MCL.forBlock['crypto_assign'] = function(block) {
  const left = MCL.valueToCode(block, 'LEFT', MCL.ORDER_ATOMIC) || 'VAR_LEFT';
  const right = MCL.valueToCode(block, 'RIGHT', MCL.ORDER_ATOMIC) || 'VAR_RIGHT';
  var code = 'ASSIGN ' + left + ' = ' + right + '\n';
  return code;
};

// 中缀表达式
MCL.forBlock['crypto_expr_infix'] = function(block) {
  const a = MCL.valueToCode(block, 'A', MCL.ORDER_ATOMIC) || 'VAR_A';
  const b = MCL.valueToCode(block, 'B', MCL.ORDER_ATOMIC) || 'VAR_B';
  const op = block.getFieldValue('OP') || 'XOR';
  
  var code = 'EXPR_' + op + '(' + a + ', ' + b + ')';
  return [code, MCL.ORDER_ATOMIC];
};

// 迭代操作
MCL.forBlock['crypto_iterate'] = function(block) {
  const times = block.getFieldValue('TIMES') || '1';
  var code = 'ITERATE ' + times + ' TIMES\n';
  return code;
};

// 获取文本
MCL.forBlock['crypto_get_text'] = function(block) {
  const text = block.getFieldValue('TEXT') || 'TEXT_VALUE';
  return ['"' + text + '"', MCL.ORDER_ATOMIC];
};

// 32位按位取反
MCL.forBlock['crypto_bitwise_not32'] = function(block) {
  const a = MCL.valueToCode(block, 'A', MCL.ORDER_ATOMIC) || 'VAR_A';
  var code = 'BITWISE_NOT_32(' + a + ')';
  return [code, MCL.ORDER_ATOMIC];
};

// SM3消息填充
MCL.forBlock['crypto_sm3_pad'] = function(block) {
  const input = MCL.valueToCode(block, 'INPUT', MCL.ORDER_ATOMIC) || 'MESSAGE';
  const output = MCL.valueToCode(block, 'OUTPUT', MCL.ORDER_ATOMIC) || 'PADDED_MESSAGE';
  var code = 'SM3_PAD ' + input + ' -> ' + output + '\n';
  return code;
};

// 文本字符串填充（与通用填充一致，但字段名为 LEFT/RIGHT）
MCL.forBlock['crypto_sm3_pad_text'] = function(block) {
  const left = MCL.valueToCode(block, 'LEFT', MCL.ORDER_ATOMIC) || 'PADDED_MESSAGE';
  const right = MCL.valueToCode(block, 'RIGHT', MCL.ORDER_ATOMIC) || 'MESSAGE';
  var code = 'SM3_PAD ' + right + ' -> ' + left + '\n';
  return code;
};

// SM3十六进制填充
MCL.forBlock['crypto_sm3_pad_hex'] = function(block) {
  const input = MCL.valueToCode(block, 'INPUT', MCL.ORDER_ATOMIC) || 'HEX_MESSAGE';
  const output = MCL.valueToCode(block, 'OUTPUT', MCL.ORDER_ATOMIC) || 'PADDED_HEX';
  var code = 'SM3_PAD_HEX ' + input + ' -> ' + output + '\n';
  return code;
};

// 变量长度（比特）
MCL.forBlock['crypto_bit_length'] = function(block) {
  const x = MCL.valueToCode(block, 'X', MCL.ORDER_ATOMIC) || 'VAR_X';
  var code = 'BIT_LENGTH(' + x + ')';
  return [code, MCL.ORDER_ATOMIC];
};

// 划分为块至数组
MCL.forBlock['crypto_partition_to_array'] = function(block) {
  const src = MCL.valueToCode(block, 'SRC', MCL.ORDER_ATOMIC) || 'SOURCE_DATA';
  const count = MCL.valueToCode(block, 'COUNT', MCL.ORDER_ATOMIC) || 'BLOCK_COUNT';
  const target = MCL.valueToCode(block, 'TARGET', MCL.ORDER_ATOMIC) || 'TARGET_ARRAY';
  var code = 'PARTITION ' + src + ' INTO ' + count + ' BLOCKS -> ' + target + '\n';
  return code;
};
