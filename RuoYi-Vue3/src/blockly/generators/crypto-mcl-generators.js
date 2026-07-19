/**
 * 密码学相关的MCL伪代码生成器
 * MCL (Meta Crypto Language) - 专门为Blockly开发的伪代码语言
 */

import MCL from '../blockly-mcl.js';

// S盒操作
MCL['crypto_sbox'] = function(block) {
  var code = 'APPLY SBOX TRANSFORMATION\n';
  return code;
};

// S盒定义
MCL['crypto_sbox_def'] = function(block) {
  const box = MCL.valueToCode(block, 'new_box', MCL.ORDER_ATOMIC) || 'DEFAULT_SBOX';
  var code = 'DEFINE SBOX: ' + box + '\n';
  return code;
};

// 4x4 S盒
MCL['crypto_sbox_4x4'] = function(block) {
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
MCL['crypto_rotate_left'] = function(block) {
  const input = MCL.valueToCode(block, 'Input', MCL.ORDER_ATOMIC) || 'INPUT_VAR';
  const bits = block.getFieldValue('BITS');
  const output = MCL.valueToCode(block, 'Output', MCL.ORDER_ATOMIC) || 'OUTPUT_VAR';
  
  var code = 'ROTATE_LEFT ' + input + ' BY ' + bits + ' BITS -> ' + output + '\n';
  
  return code;
};

// 左旋转操作（操作数版本）
MCL['crypto_rotate_left_op'] = function(block) {
  const input = MCL.valueToCode(block, 'Input', MCL.ORDER_ATOMIC) || 'INPUT_VAR';
  const bits = block.getFieldValue('BITS');
  const output = MCL.valueToCode(block, 'Output', MCL.ORDER_ATOMIC) || 'OUTPUT_VAR';
  
  var code = 'ROTATE_LEFT_OP ' + input + ' BY ' + bits + ' BITS -> ' + output + '\n';
  
  return code;
};

// 异或操作
MCL['crypto_xor'] = function(block) {
  const a = MCL.valueToCode(block, 'A', MCL.ORDER_ATOMIC) || 'VAR_A';
  const b = MCL.valueToCode(block, 'B', MCL.ORDER_ATOMIC) || 'VAR_B';
  const c = MCL.valueToCode(block, 'C', MCL.ORDER_ATOMIC) || 'VAR_C';
  
  var code = 'XOR ' + a + ' WITH ' + b + ' -> ' + c + '\n';
  
  return code;
};

// 复合逻辑操作
MCL['crypto_logic_compound'] = function(block) {
  const operation = block.getFieldValue('OP');
  const a = MCL.valueToCode(block, 'A', MCL.ORDER_ATOMIC) || 'VAR_A';
  const b = MCL.valueToCode(block, 'B', MCL.ORDER_ATOMIC) || 'VAR_B';
  const c = MCL.valueToCode(block, 'C', MCL.ORDER_ATOMIC) || 'VAR_C';
  
  var code = 'LOGIC_' + operation + ' ' + a + ' WITH ' + b + ' -> ' + c + '\n';
  
  return code;
};

// 非操作
MCL['crypto_not'] = function(block) {
  const value1 = MCL.valueToCode(block, 'VALUE1', MCL.ORDER_ATOMIC) || 'INPUT_VAR';
  const value2 = MCL.valueToCode(block, 'VALUE2', MCL.ORDER_ATOMIC) || 'OUTPUT_VAR';
  
  var code = 'NOT ' + value1 + ' -> ' + value2 + '\n';
  return code;
};

// 按位逻辑运算表达式
MCL['crypto_bitwise_expr'] = function(block) {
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

// 2026-06-20: 扩展曲线参数块的 MCL 占位映射，补充 n/Gx/Gy 字段。
// 加载椭圆曲线参数
MCL['crypto_load_curve_params'] = function(block) {
  const a = block.getFieldValue('a') || '0';
  const b = block.getFieldValue('b') || '0';
  const p = block.getFieldValue('p') || '0';
  const n = block.getFieldValue('n') || '0';
  const gx = block.getFieldValue('gx') || '0';
  const gy = block.getFieldValue('gy') || '0';
  var code = 'LOAD ELLIPTIC_CURVE_PARAMETERS a=' + a + ' b=' + b + ' p=' + p + ' n=' + n + ' gx=' + gx + ' gy=' + gy + '\n';
  return code;
};

// 加载点
MCL['crypto_load_point'] = function(block) {
  const point = MCL.valueToCode(block, 'point', MCL.ORDER_ATOMIC) || 'POINT_P';
  
  var code = 'LOAD POINT ' + point + '\n';
  return code;
};

MCL['crypto_mod_inverse'] = function(block) {
  const d = MCL.valueToCode(block, 'D', MCL.ORDER_ATOMIC) || 'D';
  const e = MCL.valueToCode(block, 'E', MCL.ORDER_ATOMIC) || 'E';
  const phi = MCL.valueToCode(block, 'PHI', MCL.ORDER_ATOMIC) || 'PHI_N';
  var code = 'MOD_INV ' + e + ' MOD ' + phi + ' -> ' + d + '\n';
  return code;
};

// 点倍乘
MCL['crypto_point_double'] = function(block) {
  const value1 = MCL.valueToCode(block, 'value1', MCL.ORDER_ATOMIC) || 'POINT_P';
  const value2 = MCL.valueToCode(block, 'value2', MCL.ORDER_ATOMIC) || 'RESULT_POINT';
  
  var code = 'POINT_DOUBLE ' + value1 + ' -> ' + value2 + '\n';
  return code;
};

// 椭圆曲线点加法
MCL['crypto_ecc_add'] = function(block) {
  const value1 = MCL.valueToCode(block, 'value1', MCL.ORDER_ATOMIC) || 'POINT_P1';
  const value2 = MCL.valueToCode(block, 'value2', MCL.ORDER_ATOMIC) || 'POINT_P2';
  const value3 = MCL.valueToCode(block, 'value3', MCL.ORDER_ATOMIC) || 'POINT_P3';
  
  var code = 'ECC_ADD ' + value1 + ' + ' + value2 + ' -> ' + value3 + '\n';
  return code;
};

// 2026-06-20: 点乘块兼容新的 scalar 输入口，旧 field 标量仍可回退。
// 椭圆曲线标量乘法
MCL['crypto_ecc_multiply'] = function(block) {
  const value1 = MCL.valueToCode(block, 'value1', MCL.ORDER_ATOMIC) || 'POINT_P';
  const value2 = MCL.valueToCode(block, 'value2', MCL.ORDER_ATOMIC) || 'RESULT_POINT';
  const scalar = MCL.valueToCode(block, 'scalar', MCL.ORDER_ATOMIC) || (block.getFieldValue('times') || '0');
  
  var code = 'ECC_MULTIPLY ' + value1 + ' * ' + scalar + ' -> ' + value2 + '\n';
  return code;
};

// SM3压缩函数
MCL['crypto_sm3_compress'] = function(block) {
  var code = 'SM3_COMPRESS_FUNCTION\n';
  return code;
};

// 类型转换为整数
MCL['crypto_convert_to_int'] = function(block) {
  const variable = MCL.valueToCode(block, 'VAR', MCL.ORDER_ATOMIC) || 'variable';
  var code = 'CONVERT_TO_INT ' + variable + '\n';
  return code;
};

// 2026-06-20: 为新桥接块补 MCL 占位映射，保持工具箱跨语言可用。
MCL['crypto_words_to_hex_8x32'] = function(block) {
  const words = MCL.valueToCode(block, 'WORDS', MCL.ORDER_ATOMIC) || 'WORDS';
  return ['WORDS_TO_HEX_8x32(' + words + ')', MCL.ORDER_ATOMIC];
};

MCL['crypto_int_to_hex_fixed'] = function(block) {
  const value = MCL.valueToCode(block, 'VALUE', MCL.ORDER_ATOMIC) || '0';
  const width = MCL.valueToCode(block, 'WIDTH', MCL.ORDER_ATOMIC) || '0';
  return ['INT_TO_HEX_FIXED(' + value + ', ' + width + ')', MCL.ORDER_ATOMIC];
};

MCL['crypto_hex_to_int'] = function(block) {
  const hex = MCL.valueToCode(block, 'HEX', MCL.ORDER_ATOMIC) || 'HEX';
  return ['HEX_TO_INT(' + hex + ')', MCL.ORDER_ATOMIC];
};

// 2026-06-20: 为点辅助与 SM2 桥接块补 MCL 占位映射，保持工作区可切换。
MCL['crypto_point_get_x'] = function(block) {
  const point = MCL.valueToCode(block, 'POINT', MCL.ORDER_ATOMIC) || 'POINT_P';
  return ['POINT_GET_X(' + point + ')', MCL.ORDER_ATOMIC];
};

MCL['crypto_point_get_y'] = function(block) {
  const point = MCL.valueToCode(block, 'POINT', MCL.ORDER_ATOMIC) || 'POINT_P';
  return ['POINT_GET_Y(' + point + ')', MCL.ORDER_ATOMIC];
};

MCL['crypto_point_is_on_curve'] = function(block) {
  const point = MCL.valueToCode(block, 'POINT', MCL.ORDER_ATOMIC) || 'POINT_P';
  const curve = MCL.valueToCode(block, 'CURVE', MCL.ORDER_ATOMIC) || 'CURVE';
  return ['POINT_IS_ON_CURVE(' + point + ', ' + curve + ')', MCL.ORDER_ATOMIC];
};

MCL['crypto_point_is_infinity'] = function(block) {
  const point = MCL.valueToCode(block, 'POINT', MCL.ORDER_ATOMIC) || 'POINT_P';
  return ['POINT_IS_INFINITY(' + point + ')', MCL.ORDER_ATOMIC];
};

MCL['crypto_mod_n_normalize'] = function(block) {
  const value = MCL.valueToCode(block, 'VALUE', MCL.ORDER_ATOMIC) || 'VALUE';
  const mod = MCL.valueToCode(block, 'MOD', MCL.ORDER_ATOMIC) || 'N';
  return ['MOD_N_NORMALIZE(' + value + ', ' + mod + ')', MCL.ORDER_ATOMIC];
};

MCL['crypto_hash_hex_to_int_mod_n'] = function(block) {
  const hash = MCL.valueToCode(block, 'HASH', MCL.ORDER_ATOMIC) || 'HASH_HEX';
  const mod = MCL.valueToCode(block, 'MOD', MCL.ORDER_ATOMIC) || 'N';
  return ['HASH_HEX_TO_INT_MOD_N(' + hash + ', ' + mod + ')', MCL.ORDER_ATOMIC];
};

MCL['crypto_sm2_za_build'] = function(block) {
  const id = MCL.valueToCode(block, 'ID', MCL.ORDER_ATOMIC) || 'ID';
  const curve = MCL.valueToCode(block, 'CURVE', MCL.ORDER_ATOMIC) || 'CURVE';
  const pubkey = MCL.valueToCode(block, 'PUBKEY', MCL.ORDER_ATOMIC) || 'PUBKEY';
  return ['SM2_ZA_BUILD(' + id + ', ' + curve + ', ' + pubkey + ')', MCL.ORDER_ATOMIC];
};

// 2026-06-21: 统一协议级块的 MCL 伪代码风格，使其更贴近论文表达且保持参数名透传。
// 功能：二元 HEX 拼接算子，按左右顺序拼接两个十六进制片段。
MCL['crypto_hex_concat'] = function(block) {
  const left = MCL.valueToCode(block, 'LEFT', MCL.ORDER_ATOMIC) || 'HEX_A';
  const right = MCL.valueToCode(block, 'RIGHT', MCL.ORDER_ATOMIC) || 'HEX_B';
  return ['HexConcat(' + left + ', ' + right + ')', MCL.ORDER_ATOMIC];
};

// 2026-06-21: 为多输入 HEX 拼接算子补 MCL 映射，支持论文工程中按用户顺序拼接任意数量字段。
// 功能：可变输入 HEX 拼接算子，适用于 ZA 预映像、协议字段串接和自定义哈希输入构造。
MCL['crypto_hex_concat_many'] = function(block) {
  const parts = [];
  const itemCount = Math.max(2, Number(block.itemCount_) || 2);
  for (let i = 0; i < itemCount; i++) {
    parts.push(MCL.valueToCode(block, 'ADD' + i, MCL.ORDER_ATOMIC) || ('HEX_PART_' + (i + 1)));
  }
  return ['HexConcat(' + parts.join(', ') + ')', MCL.ORDER_ATOMIC];
};

// 2026-06-21: 调整随机标量块的 MCL 伪代码表述，显式体现取值区间并保留模量参数名称。
// 功能：生成模 n 范围内的随机非零标量。
MCL['crypto_random_scalar_mod_n'] = function(block) {
  const mod = MCL.valueToCode(block, 'MOD', MCL.ORDER_ATOMIC) || 'N';
  return ['RandomScalar(1, ' + mod + ' - 1)', MCL.ORDER_ATOMIC];
};

// 2026-06-21: 调整 ECDH 公钥生成块的 MCL 伪代码表述，使其更贴近椭圆曲线论文写法并显式保留曲线参数名。
// 功能：根据私钥与曲线基点生成公钥点，输出形式保留接入变量名称。
MCL['crypto_ecdh_public_key'] = function(block) {
  const privateKey = MCL.valueToCode(block, 'PRIVATE', MCL.ORDER_ATOMIC) || 'D';
  const curve = MCL.valueToCode(block, 'CURVE', MCL.ORDER_ATOMIC) || 'CURVE';
  return ['[' + privateKey + '](' + curve + '.G)', MCL.ORDER_ATOMIC];
};

// 2026-06-21: 调整 ECDH 共享密钥块的 MCL 伪代码表述，使其更接近论文中的共享点生成描述并保留参数名。
// 功能：根据本方私钥、对方公钥和曲线生成共享点/共享秘密表示。
MCL['crypto_ecdh_shared_key'] = function(block) {
  const privateKey = MCL.valueToCode(block, 'PRIVATE', MCL.ORDER_ATOMIC) || 'D';
  const peer = MCL.valueToCode(block, 'PEER', MCL.ORDER_ATOMIC) || 'PEER_PUB';
  const curve = MCL.valueToCode(block, 'CURVE', MCL.ORDER_ATOMIC) || 'CURVE';
  return ['[' + privateKey + '](' + peer + ') on ' + curve, MCL.ORDER_ATOMIC];
};

// 2026-06-21: 调整 SM2 签名块的 MCL 伪代码表述，使其更贴近论文中的算法调用形式并保留全部参数。
// 功能：根据消息、标识、私钥、曲线和随机数生成 SM2 签名结果。
MCL['crypto_sm2_sign'] = function(block) {
  const msg = MCL.valueToCode(block, 'MSG', MCL.ORDER_ATOMIC) || 'MSG_HEX';
  const id = MCL.valueToCode(block, 'ID', MCL.ORDER_ATOMIC) || 'ID';
  const privateKey = MCL.valueToCode(block, 'PRIVATE', MCL.ORDER_ATOMIC) || 'D';
  const curve = MCL.valueToCode(block, 'CURVE', MCL.ORDER_ATOMIC) || 'CURVE';
  const k = MCL.valueToCode(block, 'K', MCL.ORDER_ATOMIC) || 'K';
  return ['SM2Sign(' + msg + ', ' + id + ', ' + privateKey + ', ' + curve + ', ' + k + ')', MCL.ORDER_ATOMIC];
};

// 2026-06-21: 调整 SM2 验签块的 MCL 伪代码表述，使其更贴近论文中的算法调用形式并保留全部参数。
// 功能：根据消息、标识、公钥、曲线和签名判断验签是否成立。
MCL['crypto_sm2_verify'] = function(block) {
  const msg = MCL.valueToCode(block, 'MSG', MCL.ORDER_ATOMIC) || 'MSG_HEX';
  const id = MCL.valueToCode(block, 'ID', MCL.ORDER_ATOMIC) || 'ID';
  const pubkey = MCL.valueToCode(block, 'PUBKEY', MCL.ORDER_ATOMIC) || 'PUBKEY';
  const curve = MCL.valueToCode(block, 'CURVE', MCL.ORDER_ATOMIC) || 'CURVE';
  const signature = MCL.valueToCode(block, 'SIGNATURE', MCL.ORDER_ATOMIC) || 'SIG';
  return ['SM2Verify(' + msg + ', ' + id + ', ' + pubkey + ', ' + curve + ', ' + signature + ')', MCL.ORDER_ATOMIC];
};

// 可配置S盒
MCL['crypto_sbox_configurable'] = function(block) {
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
MCL['crypto_sbox_8x8'] = function(block) {
  var code = 'APPLY SBOX_8x8\n';
  return code;
};

// 16x16 S盒
MCL['crypto_sbox_16x16'] = function(block) {
  var code = 'APPLY SBOX_16x16\n';
  return code;
};

// SM4 S盒替换
MCL['crypto_sm4_sbox_sub'] = function(block) {
  const input = MCL.valueToCode(block, 'INPUT', MCL.ORDER_ATOMIC) || 'INPUT_VAR';
  const output = MCL.valueToCode(block, 'OUTPUT', MCL.ORDER_ATOMIC) || 'OUTPUT_VAR';
  var code = 'SM4_SBOX_SUBSTITUTE ' + input + ' -> ' + output + '\n';
  return code;
};

// 赋值操作
MCL['crypto_assign'] = function(block) {
  const left = MCL.valueToCode(block, 'LEFT', MCL.ORDER_ATOMIC) || 'VAR_LEFT';
  const right = MCL.valueToCode(block, 'RIGHT', MCL.ORDER_ATOMIC) || 'VAR_RIGHT';
  var code = 'SET ' + left + ' = ' + right + '\n';
  return code;
};

// 中缀表达式
MCL['crypto_expr_infix'] = function(block) {
  const a = MCL.valueToCode(block, 'A', MCL.ORDER_ATOMIC) || 'VAR_A';
  const b = MCL.valueToCode(block, 'B', MCL.ORDER_ATOMIC) || 'VAR_B';
  const op = block.getFieldValue('OP') || 'XOR';
  
  var code = 'EXPR_' + op + '(' + a + ', ' + b + ')';
  return [code, MCL.ORDER_ATOMIC];
};

// 迭代操作
const cryptoIterateGenerator = function(block) {
  const varName = block.getFieldValue('VAR') || 'i';
  const timesRaw = block.getFieldValue('TIMES') || '1';
  const timesNum = Number.parseInt(timesRaw, 10);
  const endValue = Number.isFinite(timesNum) && timesNum > 0 ? String(timesNum - 1) : '0';
  let branch = MCL.statementToCode(block, 'DO');
  if (!branch || branch.trim() === '') {
    branch = '  PASS\n';
  }
  var code = 'FOR ' + varName + ' FROM 0 TO ' + endValue + ' BY 1:\n' + branch + 'END FOR\n';
  return code;
};
MCL.forBlock['crypto_iterate'] = cryptoIterateGenerator;
MCL['crypto_iterate'] = cryptoIterateGenerator;

// 获取文本
MCL['crypto_get_text'] = function(block) {
  const text = block.getFieldValue('TEXT') || 'TEXT_VALUE';
  // return ['"' + text + '"', MCL.ORDER_ATOMIC];
  return [text, MCL.ORDER_ATOMIC];
};

// 32位按位取反
MCL['crypto_bitwise_not32'] = function(block) {
  const a = MCL.valueToCode(block, 'A', MCL.ORDER_ATOMIC) || 'VAR_A';
  var code = 'BITWISE_NOT_32(' + a + ')';
  return [code, MCL.ORDER_ATOMIC];
};

// SM3消息填充
MCL['crypto_sm3_pad'] = function(block) {
  const input = MCL.valueToCode(block, 'INPUT', MCL.ORDER_ATOMIC) || 'MESSAGE';
  const output = MCL.valueToCode(block, 'OUTPUT', MCL.ORDER_ATOMIC) || 'PADDED_MESSAGE';
  var code = 'SM3_PAD ' + input + ' -> ' + output + '\n';
  return code;
};

// SM3十六进制填充
MCL['crypto_sm3_pad_hex'] = function(block) {
  const input = MCL.valueToCode(block, 'INPUT', MCL.ORDER_ATOMIC) || 'HEX_MESSAGE';
  const output = MCL.valueToCode(block, 'OUTPUT', MCL.ORDER_ATOMIC) || 'PADDED_HEX';
  var code = 'SM3_PAD_HEX ' + input + ' -> ' + output + '\n';
  return code;
};

MCL['crypto_sha256_pad'] = function(block) {
  const left = MCL.valueToCode(block, 'LEFT', MCL.ORDER_ATOMIC) || 'PAD_OUT';
  const right = MCL.valueToCode(block, 'RIGHT', MCL.ORDER_ATOMIC) || 'MESSAGE';
  var code = left + ' = SHA256_PAD(' + right + ')\n';
  return code;
};

MCL['crypto_sha256_pad_hex'] = function(block) {
  const left = MCL.valueToCode(block, 'LEFT', MCL.ORDER_ATOMIC) || 'PAD_OUT';
  const right = MCL.valueToCode(block, 'RIGHT', MCL.ORDER_ATOMIC) || 'HEX_MESSAGE';
  var code = left + ' = SHA256_PAD_HEX(' + right + ')\n';
  return code;
};

// 变量长度（比特）
MCL['crypto_bit_length'] = function(block) {
  const x = MCL.valueToCode(block, 'X', MCL.ORDER_ATOMIC) || 'VAR_X';
  var code = 'BIT_LENGTH(' + x + ')';
  return [code, MCL.ORDER_ATOMIC];
};

// 划分为块至数组
// 旧版模块保留，仅用于兼容；存在安全隐患/BUG，2026-05-04
MCL['crypto_partition_to_array'] = function(block) {
  const src = MCL.valueToCode(block, 'SRC', MCL.ORDER_ATOMIC) || 'SOURCE_DATA';
  const count = MCL.valueToCode(block, 'COUNT', MCL.ORDER_ATOMIC) || 'BLOCK_COUNT';
  const target = MCL.valueToCode(block, 'TARGET', MCL.ORDER_ATOMIC) || 'TARGET_ARRAY';
  var code = 'PARTITION ' + src + ' INTO ' + count + ' BLOCKS -> ' + target + '\n';
  return code;
};

// 安全版均匀划分 2026-05-04
MCL['crypto_partition_to_array_safe'] = function(block) {
  const src = MCL.valueToCode(block, 'SRC', MCL.ORDER_ATOMIC) || 'SOURCE_DATA';
  const count = MCL.valueToCode(block, 'COUNT', MCL.ORDER_ATOMIC) || 'BLOCK_COUNT';
  const width = MCL.valueToCode(block, 'WIDTH', MCL.ORDER_ATOMIC) || 'WORD_BYTES';
  const target = MCL.valueToCode(block, 'TARGET', MCL.ORDER_ATOMIC) || 'TARGET_ARRAY';
  var code = 'SAFE_PARTITION ' + src + ' INTO ' + count + ' BLOCKS OF ' + width + ' BYTES -> ' + target + '\n';
  return code;
};

// ======== 保守适配 fast 系列模块 (MCL) ========
MCL['crypto_sm3_pad_hex_fast'] = MCL['crypto_sm3_pad_hex'];
MCL['crypto_sm3_pad_hex_fast2'] = MCL['crypto_sm3_pad_hex'];

MCL['crypto_partition_to_array_fast'] = MCL['crypto_partition_to_array_safe'];
MCL['crypto_partition_to_array_fast2'] = MCL['crypto_partition_to_array_safe'];
MCL['crypto_partition_to_array_fast3'] = MCL['crypto_partition_to_array_safe'];
MCL['crypto_partition_to_array_fast4'] = MCL['crypto_partition_to_array_safe'];
MCL['crypto_partition_to_array_fast5'] = MCL['crypto_partition_to_array_safe'];
MCL['crypto_partition_to_array_fast6'] = MCL['crypto_partition_to_array_safe'];

MCL['crypto_group_count_fast'] = function(block) {
  const left = MCL.valueToCode(block, 'LEFT', MCL.ORDER_ATOMIC) || 'COUNT_OUT';
  const data = MCL.valueToCode(block, 'DATA', MCL.ORDER_ATOMIC) || 'SOURCE_DATA';
  const unit = MCL.valueToCode(block, 'UNIT', MCL.ORDER_ATOMIC) || 'UNIT_BITS';
  var code = left + ' = GROUP_COUNT_FAST(' + data + ', ' + unit + ')\n';
  return code;
};
