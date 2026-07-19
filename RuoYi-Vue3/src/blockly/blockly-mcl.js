/**
 * 自定义Blockly MCL伪代码生成器配置
 * MCL (Meta Crypto Language) - 专门为Blockly开发的伪代码语言
 */

// 导入Blockly核心
import * as Blockly from 'blockly';
import * as BlocklyCore from 'blockly/core';

const Names = BlocklyCore.Names;

// 创建MCL生成器
const MCLGenerator = new Blockly.Generator("MCL");

// 不再向 ES Module 命名空间对象（Blockly）写入属性，避免不可变导入赋值错误
// 若需要全局访问，请直接通过模块默认导出 `MCL` 使用

// 使用局部变量引用生成器
const MCL = MCLGenerator;
MCL.addReservedWords("Blockly,break,case,catch,continue,debugger,default,delete,do,else,finally,for,function,if,in,instanceof,new,return,switch,this,throw,try,typeof,var,void,while,with,class,enum,export,extends,import,super,implements,interface,let,package,private,protected,public,static,yield,const,null,true,false,Array,ArrayBuffer,Boolean,Date,decodeURI,decodeURIComponent,encodeURI,encodeURIComponent,Error,eval,EvalError,Float32Array,Float64Array,Function,Infinity,Int16Array,Int32Array,Int8Array,isFinite,isNaN,Iterator,JSON,Math,NaN,Number,Object,parseFloat,parseInt,RangeError,ReferenceError,RegExp,StopIteration,String,SyntaxError,TypeError,Uint16Array,Uint32Array,Uint8Array,Uint8ClampedArray,undefined,uneval,URIError");

// 设置操作符优先级
MCL.ORDER_ATOMIC = 0;
MCL.ORDER_NEW = 1.1;
MCL.ORDER_MEMBER = 1.2;
MCL.ORDER_FUNCTION_CALL = 2;
MCL.ORDER_INCREMENT = 3;
MCL.ORDER_DECREMENT = 3;
MCL.ORDER_BITWISE_NOT = 4.1;
MCL.ORDER_UNARY_PLUS = 4.2;
MCL.ORDER_UNARY_NEGATION = 4.3;
MCL.ORDER_LOGICAL_NOT = 4.4;
MCL.ORDER_TYPEOF = 4.5;
MCL.ORDER_VOID = 4.6;
MCL.ORDER_DELETE = 4.7;
MCL.ORDER_DIVISION = 5.1;
MCL.ORDER_MULTIPLICATION = 5.2;
MCL.ORDER_MODULUS = 5.3;
MCL.ORDER_SUBTRACTION = 6.1;
MCL.ORDER_ADDITION = 6.2;
MCL.ORDER_BITWISE_SHIFT = 7;
MCL.ORDER_RELATIONAL = 8;
MCL.ORDER_IN = 8;
MCL.ORDER_INSTANCEOF = 8;
MCL.ORDER_EQUALITY = 9;
MCL.ORDER_BITWISE_AND = 10;
MCL.ORDER_BITWISE_XOR = 11;
MCL.ORDER_BITWISE_OR = 12;
MCL.ORDER_LOGICAL_AND = 13;
MCL.ORDER_LOGICAL_OR = 14;
MCL.ORDER_CONDITIONAL = 15;
MCL.ORDER_ASSIGNMENT = 16;
MCL.ORDER_COMMA = 17;
MCL.ORDER_NONE = 99;

// 操作符优先级覆盖
MCL.ORDER_OVERRIDES = [
  [MCL.ORDER_FUNCTION_CALL, MCL.ORDER_MEMBER],
  [MCL.ORDER_FUNCTION_CALL, MCL.ORDER_FUNCTION_CALL],
  [MCL.ORDER_MEMBER, MCL.ORDER_MEMBER],
  [MCL.ORDER_MEMBER, MCL.ORDER_FUNCTION_CALL],
  [MCL.ORDER_LOGICAL_NOT, MCL.ORDER_LOGICAL_NOT],
  [MCL.ORDER_MULTIPLICATION, MCL.ORDER_MULTIPLICATION],
  [MCL.ORDER_ADDITION, MCL.ORDER_ADDITION],
  [MCL.ORDER_LOGICAL_AND, MCL.ORDER_LOGICAL_AND],
  [MCL.ORDER_LOGICAL_OR, MCL.ORDER_LOGICAL_OR]
];

// 初始化函数
MCL.init = function(workspace) {
  MCL.definitions_ = Object.create(null);
  MCL.functionNames_ = Object.create(null);
  
  if (!MCL.variableDB_) {
    MCL.variableDB_ = new Names('BEGIN,END,DEFINE,SET,GET,LOAD,STORE,MOVE,COPY,CLEAR,INIT,PROCESS,TRANSFORM,ENCRYPT,DECRYPT,HASH,VERIFY,SIGN,VALIDATE,COMPUTE,CALCULATE,GENERATE,CREATE,DELETE,UPDATE,INSERT,SELECT,FILTER,SORT,SEARCH,FIND,REPLACE,CONVERT,PARSE,FORMAT,ENCODE,DECODE,COMPRESS,DECOMPRESS,SEND,RECEIVE,TRANSMIT,BROADCAST,LISTEN,CONNECT,DISCONNECT,OPEN,CLOSE,READ,WRITE,APPEND,TRUNCATE,BACKUP,RESTORE,SYNC,ASYNC,WAIT,NOTIFY,SIGNAL,LOCK,UNLOCK,ACQUIRE,RELEASE');
  } else {
    MCL.variableDB_.reset();
  }
  
  // 定义变量
  var defvars = [];
  var variables = workspace.getAllVariables();
  for (var i = 0; i < variables.length; i++) {
    defvars[i] = MCL.variableDB_.getName(variables[i].name, Names.NameType.VARIABLE);
  }
  MCL.definitions_['variables'] = 'DEFINE VARIABLES: ' + defvars.join(', ');
};

// 完成函数
MCL.finish = function(code) {
  var definitions = [];
  for (var name in MCL.definitions_) {
    definitions.push(MCL.definitions_[name]);
  }
  delete MCL.definitions_;
  delete MCL.functionNames_;
  MCL.variableDB_.reset();
  return 'BEGIN MCL PROGRAM\n' + definitions.join('\n') + '\n\n' + code + '\nEND MCL PROGRAM';
};

// 清理裸值
MCL.scrubNakedValue = function(code) {
  return code + '\n';
};

// 引用字符串
MCL.quote_ = function(string) {
  string = string.replace(/\\/g, '\\\\')
                 .replace(/\n/g, '\\n')
                 .replace(/'/g, '\\\'');
  return '"' + string + '"';
};

// 清理代码
MCL.scrub_ = function(block, code) {
  var commentCode = '';
  if (!block.outputConnection || !block.outputConnection.targetConnection) {
    var comment = block.getCommentText();
    if (comment) {
      commentCode += MCL.prefixLines(comment + '\n', '# ');
    }
    for (var i = 0; i < block.inputList.length; i++) {
      if (block.inputList[i].type == Blockly.INPUT_VALUE) {
        var childBlock = block.inputList[i].connection.targetBlock();
        if (childBlock) {
          var comment = MCL.allNestedComments(childBlock);
          if (comment) {
            commentCode += MCL.prefixLines(comment, '# ');
          }
        }
      }
    }
  }
  var nextBlock = block.nextConnection && block.nextConnection.targetBlock();
  var nextCode = MCL.blockToCode(nextBlock);
  return commentCode + code + nextCode;
};

// 获取调整后的值
MCL.getAdjusted = function(block, atName, opt_delta, opt_negate, opt_order) {
  var delta = opt_delta || 0;
  var order = opt_order || MCL.ORDER_NONE;
  var defaultAtIndex = '1';
  
  if (block.workspace.options.oneBasedIndex) {
    defaultAtIndex = '1';
  } else {
    defaultAtIndex = '0';
  }
  
  if (delta > 0) {
    var at = MCL.valueToCode(block, atName, MCL.ORDER_ADDITION) || defaultAtIndex;
  } else if (delta < 0) {
    var at = MCL.valueToCode(block, atName, MCL.ORDER_SUBTRACTION) || defaultAtIndex;
  } else if (opt_negate) {
    var at = MCL.valueToCode(block, atName, MCL.ORDER_UNARY_NEGATION) || defaultAtIndex;
  } else {
    var at = MCL.valueToCode(block, atName, order) || defaultAtIndex;
  }
  
  if (Blockly.isNumber(at)) {
    at = parseFloat(at) + delta;
    if (opt_negate) {
      at = -at;
    }
  } else {
    if (delta > 0) {
      at = at + ' + ' + delta;
      var innerOrder = MCL.ORDER_ADDITION;
    } else if (delta < 0) {
      at = at + ' - ' + (-delta);
      var innerOrder = MCL.ORDER_SUBTRACTION;
    }
    if (opt_negate) {
      if (delta) {
        at = '-(' + at + ')';
      } else {
        at = '-' + at;
      }
      var innerOrder = MCL.ORDER_UNARY_NEGATION;
    }
    if (Math.floor(innerOrder) <= Math.floor(order)) {
      at = '(' + at + ')';
    }
  }
  return at;
};

// 调试日志
console.log('MCL生成器状态:', !!MCL);

// 导出生成器
export default MCL;
