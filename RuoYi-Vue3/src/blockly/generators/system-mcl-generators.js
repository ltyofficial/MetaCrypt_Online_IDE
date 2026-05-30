/**
 * 系统自带模块的MCL伪代码生成器
 * MCL (Meta Crypto Language) - 专门为Blockly开发的伪代码语言
 */

import MCL from '../blockly-mcl.js';
import * as BlocklyCore from 'blockly/core';

const Names = BlocklyCore.Names;

// ===== 逻辑模块 =====

// 逻辑比较
MCL.forBlock['logic_compare'] = function(block) {
  const operator = block.getFieldValue('OP');
  const a = MCL.valueToCode(block, 'A', MCL.ORDER_ATOMIC) || 'VALUE_A';
  const b = MCL.valueToCode(block, 'B', MCL.ORDER_ATOMIC) || 'VALUE_B';
  
  var code = 'COMPARE ' + a + ' ' + operator + ' ' + b;
  return [code, MCL.ORDER_RELATIONAL];
};

// 逻辑运算
MCL.forBlock['logic_operation'] = function(block) {
  const operator = block.getFieldValue('OP');
  const a = MCL.valueToCode(block, 'A', MCL.ORDER_ATOMIC) || 'CONDITION_A';
  const b = MCL.valueToCode(block, 'B', MCL.ORDER_ATOMIC) || 'CONDITION_B';
  
  var code = 'LOGIC_' + operator + ' (' + a + ', ' + b + ')';
  return [code, MCL.ORDER_LOGICAL_AND];
};

// 逻辑非
MCL.forBlock['logic_negate'] = function(block) {
  const value = MCL.valueToCode(block, 'BOOL', MCL.ORDER_ATOMIC) || 'CONDITION';
  
  var code = 'NOT (' + value + ')';
  return [code, MCL.ORDER_LOGICAL_NOT];
};

// 布尔值
MCL.forBlock['logic_boolean'] = function(block) {
  const value = block.getFieldValue('BOOL');
  return [value, MCL.ORDER_ATOMIC];
};

// 空值
MCL.forBlock['logic_null'] = function(block) {
  return ['NULL', MCL.ORDER_ATOMIC];
};

// 三元运算符
MCL.forBlock['logic_ternary'] = function(block) {
  const condition = MCL.valueToCode(block, 'IF', MCL.ORDER_ATOMIC) || 'CONDITION';
  const trueValue = MCL.valueToCode(block, 'THEN', MCL.ORDER_ATOMIC) || 'TRUE_VALUE';
  const falseValue = MCL.valueToCode(block, 'ELSE', MCL.ORDER_ATOMIC) || 'FALSE_VALUE';
  
  var code = 'IF (' + condition + ') THEN ' + trueValue + ' ELSE ' + falseValue;
  return [code, MCL.ORDER_CONDITIONAL];
};

// ===== 循环模块 =====

// 计数循环
MCL.forBlock['controls_repeat_ext'] = function(block) {
  const times = MCL.valueToCode(block, 'TIMES', MCL.ORDER_ATOMIC) || '10';
  const statements = MCL.statementToCode(block, 'DO');
  
  var code = 'REPEAT ' + times + ' TIMES:\n' + statements + 'END REPEAT\n';
  return code;
};

// while循环
MCL.forBlock['controls_whileUntil'] = function(block) {
  const mode = block.getFieldValue('MODE');
  const condition = MCL.valueToCode(block, 'BOOL', MCL.ORDER_ATOMIC) || 'CONDITION';
  const statements = MCL.statementToCode(block, 'DO');
  
  var code = mode + ' (' + condition + '):\n' + statements + 'END ' + mode + '\n';
  return code;
};

// for循环
MCL.forBlock['controls_for'] = function(block) {
  // 使用getText()获取变量的显示名称，而不是getFieldValue()获取ID
  const varField = block.getField('VAR');
  const variableName = varField ? varField.getText() : 'i';
  const variable = MCL.variableDB_.getName(variableName, Names.NameType.VARIABLE);
  const from = MCL.valueToCode(block, 'FROM', MCL.ORDER_ATOMIC) || '1';
  const to = MCL.valueToCode(block, 'TO', MCL.ORDER_ATOMIC) || '10';
  const by = MCL.valueToCode(block, 'BY', MCL.ORDER_ATOMIC) || '1';
  const statements = MCL.statementToCode(block, 'DO');
  
  var code = 'FOR ' + variable + ' FROM ' + from + ' TO ' + to + ' BY ' + by + ':\n' + statements + 'END FOR\n';
  return code;
};

// forEach循环
MCL.forBlock['controls_forEach'] = function(block) {
  // 使用getText()获取变量的显示名称，而不是getFieldValue()获取ID
  const varField = block.getField('VAR');
  const variableName = varField ? varField.getText() : 'item';
  const variable = MCL.variableDB_.getName(variableName, Names.NameType.VARIABLE);
  const list = MCL.valueToCode(block, 'LIST', MCL.ORDER_ATOMIC) || 'LIST';
  const statements = MCL.statementToCode(block, 'DO');
  
  var code = 'FOR EACH ' + variable + ' IN ' + list + ':\n' + statements + 'END FOR EACH\n';
  return code;
};

// 跳出循环
MCL.forBlock['controls_flow_statements'] = function(block) {
  const flow = block.getFieldValue('FLOW');
  return flow.toUpperCase() + '\n';
};

// ===== 数学模块 =====

// 数字
MCL.forBlock['math_number'] = function(block) {
  const value = parseFloat(block.getFieldValue('NUM'));
  return [value.toString(), MCL.ORDER_ATOMIC];
};

// 兼容：自定义数字块，避免与内置 math_number 冲突
MCL.forBlock['crypto_number'] = MCL.forBlock['math_number'];

// 算术运算
MCL.forBlock['math_arithmetic'] = function(block) {
  const operator = block.getFieldValue('OP');
  const a = MCL.valueToCode(block, 'A', MCL.ORDER_ATOMIC) || '0';
  const b = MCL.valueToCode(block, 'B', MCL.ORDER_ATOMIC) || '0';
  
  var code = 'MATH_' + operator + ' (' + a + ', ' + b + ')';
  return [code, MCL.ORDER_ADDITION];
};

// 单一数学函数
MCL.forBlock['math_single'] = function(block) {
  const operator = block.getFieldValue('OP');
  const value = MCL.valueToCode(block, 'NUM', MCL.ORDER_ATOMIC) || '0';
  
  var code = 'MATH_' + operator + ' (' + value + ')';
  return [code, MCL.ORDER_FUNCTION_CALL];
};

// 三角函数
MCL.forBlock['math_trig'] = function(block) {
  const operator = block.getFieldValue('OP');
  const value = MCL.valueToCode(block, 'NUM', MCL.ORDER_ATOMIC) || '0';
  
  var code = 'TRIG_' + operator + ' (' + value + ')';
  return [code, MCL.ORDER_FUNCTION_CALL];
};

// 常数
MCL.forBlock['math_constant'] = function(block) {
  const constant = block.getFieldValue('CONSTANT');
  return [constant, MCL.ORDER_ATOMIC];
};

// 数字属性检查
MCL.forBlock['math_number_property'] = function(block) {
  const property = block.getFieldValue('PROPERTY');
  const value = MCL.valueToCode(block, 'NUMBER_TO_CHECK', MCL.ORDER_ATOMIC) || '0';
  
  var code = 'CHECK_' + property + ' (' + value + ')';
  return [code, MCL.ORDER_FUNCTION_CALL];
};

// 取整
MCL.forBlock['math_round'] = function(block) {
  const operator = block.getFieldValue('OP');
  const value = MCL.valueToCode(block, 'NUM', MCL.ORDER_ATOMIC) || '0';
  
  var code = 'ROUND_' + operator + ' (' + value + ')';
  return [code, MCL.ORDER_FUNCTION_CALL];
};

// 数学运算列表
MCL.forBlock['math_on_list'] = function(block) {
  const operator = block.getFieldValue('OP');
  const list = MCL.valueToCode(block, 'LIST', MCL.ORDER_ATOMIC) || 'LIST';
  
  var code = 'MATH_' + operator + '_ON_LIST (' + list + ')';
  return [code, MCL.ORDER_FUNCTION_CALL];
};

// 取模运算
MCL.forBlock['math_modulo'] = function(block) {
  const dividend = MCL.valueToCode(block, 'DIVIDEND', MCL.ORDER_ATOMIC) || '0';
  const divisor = MCL.valueToCode(block, 'DIVISOR', MCL.ORDER_ATOMIC) || '1';
  
  var code = 'MODULO (' + dividend + ', ' + divisor + ')';
  return [code, MCL.ORDER_MODULUS];
};

// 限制数值范围
MCL.forBlock['math_constrain'] = function(block) {
  const value = MCL.valueToCode(block, 'VALUE', MCL.ORDER_ATOMIC) || '0';
  const low = MCL.valueToCode(block, 'LOW', MCL.ORDER_ATOMIC) || '0';
  const high = MCL.valueToCode(block, 'HIGH', MCL.ORDER_ATOMIC) || '100';
  
  var code = 'CONSTRAIN (' + value + ', ' + low + ', ' + high + ')';
  return [code, MCL.ORDER_FUNCTION_CALL];
};

// 随机整数
MCL.forBlock['math_random_int'] = function(block) {
  const from = MCL.valueToCode(block, 'FROM', MCL.ORDER_ATOMIC) || '1';
  const to = MCL.valueToCode(block, 'TO', MCL.ORDER_ATOMIC) || '100';
  
  var code = 'RANDOM_INT (' + from + ', ' + to + ')';
  return [code, MCL.ORDER_FUNCTION_CALL];
};

// 随机小数
MCL.forBlock['math_random_float'] = function(block) {
  return ['RANDOM_FLOAT ()', MCL.ORDER_FUNCTION_CALL];
};

// ===== 变量模块 =====

// 获取变量
MCL.forBlock['variables_get'] = function(block) {
  // 使用getText()获取变量的显示名称，而不是getFieldValue()获取ID
  const varField = block.getField('VAR');
  const variableName = varField ? varField.getText() : 'unnamed_var';
  const variable = MCL.variableDB_.getName(variableName, Names.NameType.VARIABLE);
  return [variable, MCL.ORDER_ATOMIC];
};

// 设置变量
MCL.forBlock['variables_set'] = function(block) {
  // 使用getText()获取变量的显示名称，而不是getFieldValue()获取ID
  const varField = block.getField('VAR');
  const variableName = varField ? varField.getText() : 'unnamed_var';
  const variable = MCL.variableDB_.getName(variableName, Names.NameType.VARIABLE);
  const value = MCL.valueToCode(block, 'VALUE', MCL.ORDER_ATOMIC) || '0';
  
  return 'SET ' + variable + ' = ' + value + '\n';
};

// 变量增减
MCL.forBlock['math_change'] = function(block) {
  // 使用getText()获取变量的显示名称，而不是getFieldValue()获取ID
  const varField = block.getField('VAR');
  const variableName = varField ? varField.getText() : 'unnamed_var';
  const variable = MCL.variableDB_.getName(variableName, Names.NameType.VARIABLE);
  const delta = MCL.valueToCode(block, 'DELTA', MCL.ORDER_ATOMIC) || '1';
  
  return 'CHANGE ' + variable + ' BY ' + delta + '\n';
};

// ===== 文本模块 =====

// 文本
MCL.forBlock['text'] = function(block) {
  const text = block.getFieldValue('TEXT');
  return [MCL.quote_(text), MCL.ORDER_ATOMIC];
};

// 文本连接
MCL.forBlock['text_join'] = function(block) {
  var code = 'JOIN_TEXT (';
  for (var i = 0; i < block.itemCount_; i++) {
    if (i > 0) {
      code += ', ';
    }
    code += MCL.valueToCode(block, 'ADD' + i, MCL.ORDER_ATOMIC) || '""';
  }
  code += ')';
  return [code, MCL.ORDER_FUNCTION_CALL];
};

// 文本长度
MCL.forBlock['text_length'] = function(block) {
  const text = MCL.valueToCode(block, 'VALUE', MCL.ORDER_ATOMIC) || '""';
  return ['TEXT_LENGTH (' + text + ')', MCL.ORDER_FUNCTION_CALL];
};

// 文本为空
MCL.forBlock['text_isEmpty'] = function(block) {
  const text = MCL.valueToCode(block, 'VALUE', MCL.ORDER_ATOMIC) || '""';
  return ['TEXT_IS_EMPTY (' + text + ')', MCL.ORDER_FUNCTION_CALL];
};

// 查找文本
MCL.forBlock['text_indexOf'] = function(block) {
  const operator = block.getFieldValue('END');
  const text = MCL.valueToCode(block, 'VALUE', MCL.ORDER_ATOMIC) || '""';
  const searchText = MCL.valueToCode(block, 'FIND', MCL.ORDER_ATOMIC) || '""';
  
  var code = 'TEXT_INDEX_' + operator + ' (' + text + ', ' + searchText + ')';
  return [code, MCL.ORDER_FUNCTION_CALL];
};

// 获取字符
MCL.forBlock['text_charAt'] = function(block) {
  const where = block.getFieldValue('WHERE');
  const text = MCL.valueToCode(block, 'VALUE', MCL.ORDER_ATOMIC) || '""';
  
  var code = 'TEXT_CHAR_AT_' + where + ' (' + text;
  if (where === 'FROM_START' || where === 'FROM_END') {
    const at = MCL.valueToCode(block, 'AT', MCL.ORDER_ATOMIC) || '1';
    code += ', ' + at;
  }
  code += ')';
  return [code, MCL.ORDER_FUNCTION_CALL];
};

// 打印文本
MCL.forBlock['text_print'] = function(block) {
  const text = MCL.valueToCode(block, 'TEXT', MCL.ORDER_ATOMIC) || '""';
  return 'PRINT (' + text + ')\n';
};

// ===== 控制流模块 =====

// if语句
MCL.forBlock['controls_if'] = function(block) {
  var code = '';
  var elseifCount = block.elseifCount_ || 0;
  var elseCount = block.elseCount_ || 0;
  
  // IF部分
  var condition = MCL.valueToCode(block, 'IF0', MCL.ORDER_ATOMIC) || 'FALSE';
  var statements = MCL.statementToCode(block, 'DO0');
  code += 'IF (' + condition + '):\n' + statements;
  
  // ELSEIF部分
  for (var i = 1; i <= elseifCount; i++) {
    condition = MCL.valueToCode(block, 'IF' + i, MCL.ORDER_ATOMIC) || 'FALSE';
    statements = MCL.statementToCode(block, 'DO' + i);
    code += 'ELSE IF (' + condition + '):\n' + statements;
  }
  
  // ELSE部分
  if (elseCount) {
    statements = MCL.statementToCode(block, 'ELSE');
    code += 'ELSE:\n' + statements;
  }
  
  code += 'END IF\n';
  return code;
};

// ===== 列表模块 =====

// 创建列表
MCL.forBlock['lists_create_with'] = function(block) {
  var code = 'CREATE_LIST [';
  for (var i = 0; i < block.itemCount_; i++) {
    if (i > 0) {
      code += ', ';
    }
    code += MCL.valueToCode(block, 'ADD' + i, MCL.ORDER_ATOMIC) || 'NULL';
  }
  code += ']';
  return [code, MCL.ORDER_ATOMIC];
};

// 创建空列表
MCL.forBlock['lists_create_empty'] = function(block) {
  return ['CREATE_EMPTY_LIST []', MCL.ORDER_ATOMIC];
};

// 列表长度
MCL.forBlock['lists_length'] = function(block) {
  const list = MCL.valueToCode(block, 'VALUE', MCL.ORDER_ATOMIC) || 'LIST';
  return ['LIST_LENGTH (' + list + ')', MCL.ORDER_FUNCTION_CALL];
};

// 列表为空
MCL.forBlock['lists_isEmpty'] = function(block) {
  const list = MCL.valueToCode(block, 'VALUE', MCL.ORDER_ATOMIC) || 'LIST';
  return ['LIST_IS_EMPTY (' + list + ')', MCL.ORDER_FUNCTION_CALL];
};

// 获取列表项
MCL.forBlock['lists_getIndex'] = function(block) {
  const mode = block.getFieldValue('MODE');
  const where = block.getFieldValue('WHERE');
  const list = MCL.valueToCode(block, 'VALUE', MCL.ORDER_ATOMIC) || 'LIST';
  
  var code = 'LIST_' + mode + '_' + where + ' (' + list;
  if (where === 'FROM_START' || where === 'FROM_END') {
    const at = MCL.valueToCode(block, 'AT', MCL.ORDER_ATOMIC) || '1';
    code += ', ' + at;
  }
  code += ')';
  return [code, MCL.ORDER_FUNCTION_CALL];
};

// 设置列表项
MCL.forBlock['lists_setIndex'] = function(block) {
  const mode = block.getFieldValue('MODE');
  const where = block.getFieldValue('WHERE');
  const list = MCL.valueToCode(block, 'LIST', MCL.ORDER_ATOMIC) || 'LIST';
  const value = MCL.valueToCode(block, 'TO', MCL.ORDER_ATOMIC) || 'NULL';
  
  var code = 'LIST_' + mode + '_' + where + ' (' + list + ', ' + value;
  if (where === 'FROM_START' || where === 'FROM_END') {
    const at = MCL.valueToCode(block, 'AT', MCL.ORDER_ATOMIC) || '1';
    code += ', ' + at;
  }
  code += ')\n';
  return code;
};

// 重复创建列表
MCL.forBlock['lists_repeat'] = function(block) {
  const item = MCL.valueToCode(block, 'ITEM', MCL.ORDER_ATOMIC) || 'NULL';
  const times = MCL.valueToCode(block, 'NUM', MCL.ORDER_ATOMIC) || '0';
  return ['REPEAT_LIST (' + item + ', ' + times + ')', MCL.ORDER_FUNCTION_CALL];
};

// ===== 函数模块 =====

// 函数定义
MCL.forBlock['procedures_defnoreturn'] = function(block) {
  const funcName = block.getFieldValue('NAME');
  const statements = MCL.statementToCode(block, 'STACK');

  let args = [];
  if (Array.isArray(block.arguments_) && block.arguments_.length > 0) {
    args = block.arguments_;
  } else if (typeof block.getVars === 'function') {
    const variables = block.getVars();
    for (let i = 0; i < variables.length; i++) {
      const v = block.workspace?.getVariableById?.(variables[i]);
      args.push(v ? v.name : 'var' + i);
    }
  }
  const argsString = args.join(', ');

  var code = 'DEFINE FUNCTION ' + funcName + '(' + argsString + '):\n' + statements + 'END FUNCTION\n';
  return code;
};

// 带返回值的函数定义
MCL.forBlock['procedures_defreturn'] = function(block) {
  const funcName = block.getFieldValue('NAME');
  const statements = MCL.statementToCode(block, 'STACK');
  const returnValue = MCL.valueToCode(block, 'RETURN', MCL.ORDER_ATOMIC) || 'NULL';

  let args = [];
  if (Array.isArray(block.arguments_) && block.arguments_.length > 0) {
    args = block.arguments_;
  } else if (typeof block.getVars === 'function') {
    const variables = block.getVars();
    for (let i = 0; i < variables.length; i++) {
      const v = block.workspace?.getVariableById?.(variables[i]);
      args.push(v ? v.name : 'var' + i);
    }
  }
  const argsString = args.join(', ');

  var code = 'DEFINE FUNCTION ' + funcName + '(' + argsString + '):\n' + statements + 'RETURN ' + returnValue + '\nEND FUNCTION\n';
  return code;
};

// 函数调用
MCL.forBlock['procedures_callnoreturn'] = function(block) {
  const funcName = block.getFieldValue('NAME');
  const args = [];
  let i = 0;
  while (block.getInput('ARG' + i)) {
    args.push(MCL.valueToCode(block, 'ARG' + i, MCL.ORDER_NONE) || 'NULL');
    i++;
  }
  return 'CALL FUNCTION ' + funcName + '(' + args.join(', ') + ')\n';
};

// 带返回值的函数调用
MCL.forBlock['procedures_callreturn'] = function(block) {
  const funcName = block.getFieldValue('NAME');
  const args = [];
  let i = 0;
  while (block.getInput('ARG' + i)) {
    args.push(MCL.valueToCode(block, 'ARG' + i, MCL.ORDER_NONE) || 'NULL');
    i++;
  }
  return ['CALL FUNCTION ' + funcName + '(' + args.join(', ') + ')', MCL.ORDER_FUNCTION_CALL];
};

// 返回语句
MCL.forBlock['procedures_ifreturn'] = function(block) {
  const condition = MCL.valueToCode(block, 'CONDITION', MCL.ORDER_ATOMIC) || 'FALSE';
  const value = MCL.valueToCode(block, 'VALUE', MCL.ORDER_ATOMIC) || 'NULL';
  
  return 'IF (' + condition + ') RETURN ' + value + '\n';
};
