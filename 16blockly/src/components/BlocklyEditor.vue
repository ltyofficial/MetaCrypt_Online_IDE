<template>
  <div class="blockly-editor-container">
    <div ref="blocklyDiv" class="blockly-workspace"></div>
  </div>
</template>

<script>
import { onMounted, onUnmounted, ref, watch, markRaw, shallowRef } from 'vue';
import * as Blockly from 'blockly';
import 'blockly/blocks';
import { pythonGenerator } from 'blockly/python';
import { javascriptGenerator } from 'blockly/javascript';
import MCL from '../blockly-mcl.js';
import { applyAllPatches, shouldApplyPatches } from '../utils/blockly-patches.js';

export default {
  name: 'BlocklyEditor',
  props: {
    initialXml: {
      type: String,
      default: '<xml xmlns="https://developers.google.com/blockly/xml"></xml>'
    },
    codeLanguage: {
      type: String,
      default: 'python',
      validator: (value) => ['python', 'javascript', 'mcl'].includes(value)
    }
  },
  emits: ['update:code', 'update:xml'],
  setup(props, { emit }) {
    const blocklyDiv = ref(null);
    const workspace = shallowRef(null);
    
    // 初始化Blockly工作区
    const initBlockly = () => {
      if (!blocklyDiv.value) return;
      
      // 应用Blockly修补程序
      if (shouldApplyPatches()) {
        console.log('应用Blockly修补程序...');
        applyAllPatches();
      }
      
      console.log('初始化Blockly工作区，当前Blockly版本:', Blockly.VERSION);
      console.log('Python生成器是否可用:', !!Blockly.Python);
      console.log('JavaScript生成器是否可用:', !!javascriptGenerator);
      console.log('MCL生成器是否可用:', !!MCL);
      
      // 创建工具箱配置
      const toolbox = {
        kind: 'categoryToolbox',
        contents: [
          {
            kind: 'category',
            name: '密码学',
            colour: '160',
            contents: [
              { kind: 'block', type: 'crypto_sbox' },
              { kind: 'block', type: 'crypto_sbox_def' },
              // { kind: 'block', type: 'crypto_sbox_4x4' },
              { kind: 'block', type: 'crypto_sbox_configurable' },
              //{ kind: 'block', type: 'crypto_sbox_8x8' },
              //{ kind: 'block', type: 'crypto_sbox_16x16' },
              { kind: 'block', type: 'crypto_sm4_sbox_sub' },
              { kind: 'block', type: 'crypto_rotate_left' },
              { kind: 'block', type: 'crypto_rotate_left_op' },
              { kind: 'block', type: 'crypto_xor' },
              { kind: 'block', type: 'crypto_logic_compound' },
              { kind: 'block', type: 'crypto_not' },
              { kind: 'block', type: 'crypto_bitwise_expr' },
              { kind: 'block', type: 'crypto_assign' },
              { kind: 'block', type: 'crypto_expr_infix' },
              { kind: 'block', type: 'crypto_iterate' },
              { kind: 'block', type: 'crypto_load_curve_params' },
              { kind: 'block', type: 'crypto_load_point' },
              { kind: 'block', type: 'crypto_point_double' },
              { kind: 'block', type: 'crypto_ecc_add' },
              { kind: 'block', type: 'crypto_ecc_multiply' },
              { kind: 'block', type: 'crypto_get_text' },
              { kind: 'block', type: 'crypto_bitwise_not32' },
              { kind: 'block', type: 'crypto_sm3_pad' },
              { kind: 'block', type: 'crypto_sm3_pad_hex' },
              { kind: 'block', type: 'crypto_bit_length' },
              { kind: 'block', type: 'crypto_partition_to_array' },
              { kind: 'block', type: 'crypto_sm3_compress' },
              { kind: 'block', type: 'crypto_convert_to_int' },
            ]
          },
          {
            kind: 'category',
            name: '逻辑',
            colour: '%{BKY_LOGIC_HUE}',
            contents: [
              { kind: 'block', type: 'controls_if' },
              { kind: 'block', type: 'logic_compare' },
              { kind: 'block', type: 'logic_operation' },
              { kind: 'block', type: 'logic_negate' },
              { kind: 'block', type: 'logic_boolean' },
              { kind: 'block', type: 'logic_null' },
              { kind: 'block', type: 'logic_ternary' }
            ]
          },
          {
            kind: 'category',
            name: '循环',
            colour: '%{BKY_LOOPS_HUE}',
            contents: [
              { kind: 'block', type: 'controls_repeat_ext' },
              { kind: 'block', type: 'controls_whileUntil' },
              { kind: 'block', type: 'controls_for' },
              { kind: 'block', type: 'controls_forEach' },
              { kind: 'block', type: 'controls_flow_statements' }
            ]
          },
          {
            kind: 'category',
            name: '数学',
            colour: '%{BKY_MATH_HUE}',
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
            name: '文本',
            colour: '%{BKY_TEXTS_HUE}',
            contents: [
              { kind: 'block', type: 'text' },
              { kind: 'block', type: 'text_join' },
              { kind: 'block', type: 'text_append' },
              { kind: 'block', type: 'text_length' },
              { kind: 'block', type: 'text_isEmpty' },
              { kind: 'block', type: 'text_indexOf' },
              { kind: 'block', type: 'text_charAt' },
              { kind: 'block', type: 'text_getSubstring' },
              { kind: 'block', type: 'text_changeCase' },
              { kind: 'block', type: 'text_trim' },
              { kind: 'block', type: 'text_print' }
            ]
          },
          {
            kind: 'category',
            name: '列表',
            colour: '%{BKY_LISTS_HUE}',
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
              { kind: 'block', type: 'lists_sort' }
            ]
          },
          {
            kind: 'category',
            name: '变量',
            colour: '%{BKY_VARIABLES_HUE}',
            custom: 'VARIABLE'
          },
          {
            kind: 'category',
            name: '函数',
            colour: '%{BKY_PROCEDURES_HUE}',
            custom: 'PROCEDURE'
          }
        ]
      };
      
      // 创建主题以确保UI元素显示正确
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
          scrollbarOpacity: 0.8,
        }
      });
      
      // 创建工作区 - 使用markRaw防止被Vue响应式系统包装
      workspace.value = markRaw(Blockly.inject(blocklyDiv.value, {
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
          startScale: 1.0,
          maxScale: 3,
          minScale: 0.3,
          scaleSpeed: 1.2
        },
        trashcan: true
      }));
      
      // 加载初始XML - 使用Blockly 10.x版本的正确API
      if (props.initialXml) {
        try {
          // 使用utils.xml API
          const xml = Blockly.utils.xml.textToDom(props.initialXml);
          Blockly.Xml.domToWorkspace(xml, workspace.value);
          
          // 修复连接数据库状态
          setTimeout(() => {
            try {
              console.log('开始修复连接数据库状态...');
              
              // 获取所有块
              const blocks = workspace.value.getAllBlocks();
              console.log('工作区块数量:', blocks.length);
              
              // 重建连接数据库
              if (workspace.value.connectionDBList) {
                workspace.value.connectionDBList.forEach(db => {
                  if (db && db.clear) {
                    db.clear();
                  }
                });
              }
              
              // 重新注册所有块的连接
              blocks.forEach(block => {
                try {
                  if (block && !block.isDisposed()) {
                    // 特殊处理procedures块的NAME字段和arguments_字段
                    if (block.type === 'procedures_defnoreturn' || 
                        block.type === 'procedures_defreturn' ||
                        block.type === 'procedures_callnoreturn' ||
                        block.type === 'procedures_callreturn') {
                      
                      // 初始化arguments_字段以防止mutationToDom错误
                      if (!block.arguments_) {
                        block.arguments_ = [];
                        console.log('初始化时添加arguments_字段:', block.type);
                      }
                      
                      const nameField = block.getField('NAME');
                      if (nameField) {
                        let name = nameField.getValue();
                        if (!name || name === null || name === undefined || name === '' || 
                            typeof name !== 'string' || name.trim() === '') {
                          const defaultName = block.type.includes('defreturn') ? 'function_with_return' : 
                                            block.type.includes('defnoreturn') ? 'function_no_return' :
                                            block.type.includes('callreturn') ? 'call_function' : 'call_procedure';
                          name = defaultName + '_' + Math.random().toString(36).substr(2, 6);
                          
                          try {
                            nameField.setValue(name);
                            console.log('初始化时修复函数名称:', block.type, '->', name);
                          } catch (setError) {
                            try {
                              block.setFieldValue(name, 'NAME');
                            } catch (blockSetError) {
                              console.error('初始化时设置函数名称失败:', blockSetError);
                            }
                          }
                        }
                      } else {
                        // 如果没有NAME字段，尝试添加
                        try {
                          const defaultName = 'function_' + Math.random().toString(36).substr(2, 6);
                          block.setFieldValue(defaultName, 'NAME');
                          console.log('初始化时添加NAME字段:', block.type, '->', defaultName);
                        } catch (addFieldError) {
                          console.error('初始化时添加NAME字段失败:', addFieldError);
                        }
                      }
                    }
                    
                    // 重新注册块的所有连接
                    if (block.outputConnection) {
                      workspace.value.connectionDB_.addConnection(block.outputConnection);
                    }
                    if (block.previousConnection) {
                      workspace.value.connectionDB_.addConnection(block.previousConnection);
                    }
                    if (block.nextConnection) {
                      workspace.value.connectionDB_.addConnection(block.nextConnection);
                    }
                    
                    // 处理输入连接
                    if (block.inputList) {
                      block.inputList.forEach(input => {
                        if (input.connection) {
                          workspace.value.connectionDB_.addConnection(input.connection);
                        }
                      });
                    }
                  }
                } catch (blockError) {
                  console.warn('修复块连接失败:', block.type, blockError);
                }
              });
              
              // 强制重新渲染工作区
              if (workspace.value.render) {
                workspace.value.render();
              }
              
              console.log('连接数据库修复完成');
            } catch (fixError) {
              console.warn('连接数据库修复失败:', fixError);
            }
          }, 100);
          
        } catch (e) {
          console.error('加载初始XML失败:', e);
        }
      }
      
      // 添加变更监听器 - 使用防抖机制防止拖拽时卡死
      let updateTimeout = null;
      workspace.value.addChangeListener((event) => {
        // 清除之前的定时器
        if (updateTimeout) {
          clearTimeout(updateTimeout);
        }
        
        // 检查是否是拖拽相关事件，如果是则延迟更新
        const isDragEvent = event && (
          event.type === Blockly.Events.BLOCK_DRAG ||
          event.type === 'drag' ||
          (event.type === Blockly.Events.BLOCK_MOVE && event.reason === 'drag')
        );
        
        // 拖拽事件使用更长的延迟，其他事件使用较短延迟
        const delay = isDragEvent ? 500 : 100;
        
        updateTimeout = setTimeout(() => {
          updateCodeAndXml();
          updateTimeout = null;
        }, delay);
      });
    };
    
    // 更新代码和XML
    const updateCodeAndXml = () => {
      try {
        if (!workspace.value) {
          console.warn('工作区未初始化，跳过更新');
          return;
        }
        
        // 检查工作区状态
        const blocks = workspace.value.getAllBlocks();
        
        // 生成代码
        const newCode = generateCode();
        emit('update:code', newCode);
        
        // 生成XML - 添加更强健的错误处理
        try {
          // 确保工作区状态正常
          if (!workspace.value.getAllBlocks) {
            throw new Error('工作区状态异常');
          }
          
          const validBlocks = blocks.filter(block => {
            try {
              return block && block.type && !block.isDisposed();
            } catch (e) {
              console.warn('检查块状态失败:', e);
              return false;
            }
          });
          
          if (validBlocks.length !== blocks.length) {
            console.warn('发现损坏的块，有效块数量:', validBlocks.length, '总块数量:', blocks.length);
          }
          
          const xmlDom = Blockly.Xml.workspaceToDom(workspace.value);
          if (!xmlDom) {
            throw new Error('XML DOM生成失败');
          }
          
          const xmlText = Blockly.utils.xml.domToText(xmlDom);
          if (!xmlText || xmlText.length === 0) {
            throw new Error('XML文本生成失败');
          }
          
          emit('update:xml', xmlText);
        } catch (xmlError) {
          console.error('生成XML时出错:', xmlError);
          emit('update:xml', '<!-- XML生成失败: ' + xmlError.message + ' -->');
        }
        
      } catch (error) {
        console.error('生成代码或XML时出错:', error);
        emit('update:code', '// 生成失败: ' + error.message);
        emit('update:xml', '<!-- 生成失败 -->');
      }
    };
    
    // 生成代码
    const generateCode = (lang) => {
      if (!workspace.value) {
        return '// 工作区未初始化';
      }
      
      try {
        const selectedLanguage = lang || props.codeLanguage || 'python';
        let blocks = workspace.value.getAllBlocks();
        
        // 更全面的块验证和清理
        const validBlocks = [];
        const invalidBlocks = [];
        
        blocks.forEach(block => {
          try {
            // 检查块的基本属性
            if (!block || !block.type || block.type === '' || block.isDisposed()) {
              invalidBlocks.push(block);
              return;
            }
            
            // 检查块的连接状态
            if (block.outputConnection && block.outputConnection.isConnected() === null) {
              console.warn('发现连接状态异常的块:', block.type);
            }
            
            // 检查函数定义块的特殊字段
            if (block.type === 'procedures_defnoreturn' || 
                block.type === 'procedures_defreturn' ||
                block.type === 'procedures_callnoreturn' ||
                block.type === 'procedures_callreturn') {
              
              // 确保arguments_字段存在以防止mutationToDom错误
              if (!block.arguments_) {
                block.arguments_ = [];
                console.log('代码生成时添加arguments_字段:', block.type);
              }
              
              const nameField = block.getField('NAME');
              if (nameField) {
                let name = nameField.getValue();
                // 更严格的NAME字段验证
                if (!name || name === null || name === undefined || name === '' || 
                    typeof name !== 'string' || name.trim() === '') {
                  console.warn('修复无效函数名称:', block.type, name);
                  // 生成一个有效的函数名
                  const defaultName = block.type.includes('defreturn') ? 'function_with_return' : 
                                    block.type.includes('defnoreturn') ? 'function_no_return' :
                                    block.type.includes('callreturn') ? 'call_function' : 'call_procedure';
                  name = defaultName + '_' + Math.random().toString(36).substr(2, 6);
                  
                  try {
                    nameField.setValue(name);
                    console.log('已修复函数名称为:', name);
                  } catch (setError) {
                    console.error('设置函数名称失败:', setError);
                    // 如果设置失败，直接在块上设置字段值
                    try {
                      block.setFieldValue(name, 'NAME');
                    } catch (blockSetError) {
                      console.error('块设置字段值失败:', blockSetError);
                      invalidBlocks.push(block);
                      return;
                    }
                  }
                }
                
                // 确保名称是有效的标识符
                const validName = name.replace(/[^a-zA-Z0-9_]/g, '_');
                if (validName !== name) {
                  console.warn('清理函数名称中的无效字符:', name, '->', validName);
                  try {
                    nameField.setValue(validName);
                  } catch (cleanError) {
                    console.error('清理函数名称失败:', cleanError);
                  }
                }
              } else {
                console.warn('函数块缺少NAME字段:', block.type);
                // 尝试添加NAME字段
                try {
                  const defaultName = 'function_' + Math.random().toString(36).substr(2, 6);
                  block.setFieldValue(defaultName, 'NAME');
                  console.log('已为函数块添加NAME字段:', defaultName);
                } catch (addFieldError) {
                  console.error('添加NAME字段失败:', addFieldError);
                  invalidBlocks.push(block);
                  return;
                }
              }
            }
            
            // 检查所有字段的值
            const fields = block.inputList ? block.inputList.flatMap(input => input.fieldRow) : [];
            fields.forEach(field => {
              if (field && field.getValue) {
                try {
                  const value = field.getValue();
                  if (value === null || value === undefined) {
                    console.warn('发现null/undefined字段值:', block.type, field.name);
                    // 尝试设置默认值
                    if (field.setValue) {
                      field.setValue('');
                    }
                  }
                } catch (fieldError) {
                  console.warn('字段检查失败:', fieldError);
                }
              }
            });
            
            validBlocks.push(block);
          } catch (blockError) {
            console.warn('块验证失败:', blockError);
            invalidBlocks.push(block);
          }
        });
        
        // 移除无效的块
        if (invalidBlocks.length > 0) {
          console.warn('发现并移除无效块:', invalidBlocks.length);
          invalidBlocks.forEach(block => {
            try {
              if (block && !block.isDisposed()) {
                block.dispose();
              }
            } catch (e) {
              console.warn('移除无效块失败:', e);
            }
          });
        }
        
        // 注释掉自动清理功能，避免模块自动排列
        // if (workspace.value.cleanUp) {
        //   try {
        //     workspace.value.cleanUp();
        //   } catch (cleanupError) {
        //     console.warn('工作区清理失败:', cleanupError);
        //   }
        // }
        
        // 最后的保护：临时修补Blockly.Names相关函数以处理null值
        const originalEquals = Blockly.Names && Blockly.Names.equals;
        const originalGetName = Blockly.Names && Blockly.Names.prototype && Blockly.Names.prototype.getName;
        
        if (originalEquals) {
          Blockly.Names.equals = function(a, b) {
            // 确保参数不为null/undefined
            if (a === null || a === undefined) a = '';
            if (b === null || b === undefined) b = '';
            // 确保参数是字符串
            a = String(a);
            b = String(b);
            return a.toLowerCase() === b.toLowerCase();
          };
        }
        
        if (originalGetName) {
          Blockly.Names.prototype.getName = function(a, b) {
            // 确保第一个参数不为null/undefined
            if (a === null || a === undefined) {
              console.warn('getName called with null/undefined name, using default');
              a = 'unnamed_' + Math.random().toString(36).substr(2, 9);
            }
            // 确保参数是字符串
            a = String(a);
            return originalGetName.call(this, a, b);
          };
        }
        
        try {
          // 生成代码
          if (selectedLanguage === 'python') {
            if (Blockly.Python && Blockly.Python.workspaceToCode) {
              return Blockly.Python.workspaceToCode(workspace.value);
            } else if (pythonGenerator && pythonGenerator.workspaceToCode) {
              return pythonGenerator.workspaceToCode(workspace.value);
            }
          } else if (selectedLanguage === 'javascript' && javascriptGenerator && javascriptGenerator.workspaceToCode) {
            return javascriptGenerator.workspaceToCode(workspace.value);
          } else if (selectedLanguage === 'mcl' && MCL && MCL.workspaceToCode) {
            return MCL.workspaceToCode(workspace.value);
          } else {
            console.error(selectedLanguage + '生成器不可用');
            return '// ' + selectedLanguage + '生成器不可用';
          }
        } finally {
          // 恢复原始函数
          if (originalEquals) {
            Blockly.Names.equals = originalEquals;
          }
          if (originalGetName) {
            Blockly.Names.prototype.getName = originalGetName;
          }
        }
      } catch (e) {
        console.error('生成代码失败:', e);
        return '// 生成代码时出错: ' + e.message;
      }
    };
    
    // 清空工作区
    const clearWorkspace = () => {
      if (workspace.value) {
        workspace.value.clear();
      }
    };
    
    // XML预处理函数 - 修复函数名称为null的问题
    const preprocessXml = (xmlContent) => {
      try {
        // 解析XML
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xmlContent, 'text/xml');
        
        // 检查是否有解析错误
        const parseError = xmlDoc.querySelector('parsererror');
        if (parseError) {
          console.warn('XML解析错误，使用原始内容');
          return xmlContent;
        }
        
        let hasChanges = false;
        
        // 修复过程定义块的名称问题 - 只修复真正为空或null的名称
        const procedureDefBlocks = xmlDoc.querySelectorAll('block[type="procedures_defnoreturn"], block[type="procedures_defreturn"]');
        procedureDefBlocks.forEach((block, index) => {
          const nameField = block.querySelector('field[name="NAME"]');
          if (nameField) {
            const currentName = nameField.textContent;
            // 只有当名称真正为空、null或undefined时才修复
            if (!currentName || currentName.trim() === '' || currentName === 'null' || currentName === 'undefined') {
              nameField.textContent = `function_${index + 1}`;
              hasChanges = true;
              console.log(`修复函数定义名称: function_${index + 1}`);
            }
          }
        });
        
        // 修复过程调用块的名称问题 - 只修复真正为空或null的名称
        const procedureCallBlocks = xmlDoc.querySelectorAll('block[type="procedures_callnoreturn"], block[type="procedures_callreturn"]');
        procedureCallBlocks.forEach((block, index) => {
          const nameField = block.querySelector('field[name="NAME"]');
          if (nameField) {
            const currentName = nameField.textContent;
            // 只有当名称真正为空、null或undefined时才修复
            if (!currentName || currentName.trim() === '' || currentName === 'null' || currentName === 'undefined') {
              nameField.textContent = `function_${index + 1}`;
              hasChanges = true;
              console.log(`修复函数调用名称: function_${index + 1}`);
            }
          }
        });
        
        // 修复变量引用问题 - 只修复真正为空的变量名
        const variableFields = xmlDoc.querySelectorAll('field[name="VAR"]');
        variableFields.forEach((field, index) => {
          const currentVar = field.textContent;
          if (!currentVar || currentVar.trim() === '' || currentVar === 'null' || currentVar === 'undefined') {
            field.textContent = `var_${index + 1}`;
            hasChanges = true;
            console.log(`修复变量名称: var_${index + 1}`);
          }
        });
        
        // 如果有修改，返回修复后的XML；否则返回原始内容
        if (hasChanges) {
          const serializer = new XMLSerializer();
          const result = serializer.serializeToString(xmlDoc);
          console.log('XML预处理完成，已修复空名称');
          return result;
        } else {
          console.log('XML无需预处理，使用原始内容');
          return xmlContent;
        }
      } catch (error) {
        console.warn('XML预处理失败，使用原始内容:', error);
        return xmlContent;
      }
    };

    // 导入XML文件
    const handleFileUpload = async (file) => {
      if (!file || !workspace.value) {
        return false;
      }
      
      try {
        const reader = new FileReader();
        const content = await new Promise((resolve, reject) => {
          reader.onload = (e) => resolve(e.target.result);
          reader.onerror = reject;
          reader.readAsText(file);
        });
        
        console.log('文件内容:', content.substring(0, 100) + '...');
        
        // 清空工作区
        clearWorkspace();
        
        // 在XML导入前应用修补程序，防止procedures块初始化时的错误
        const originalEquals = Blockly.Names.equals;
        const originalGetName = Blockly.Names.prototype.getName;
        
        // 临时修补equals函数
        if (originalEquals) {
          Blockly.Names.equals = function(a, b) {
            // 处理null/undefined值
            if (a === null || a === undefined) a = '';
            if (b === null || b === undefined) b = '';
            // 确保参数是字符串
            a = String(a);
            b = String(b);
            return a.toLowerCase() === b.toLowerCase();
          };
        }
        
        // 临时修补getName函数
        if (originalGetName) {
          Blockly.Names.prototype.getName = function(a, b) {
            // 确保第一个参数不为null/undefined
            if (a === null || a === undefined) {
              console.warn('XML导入时getName called with null/undefined name, using default');
              a = 'unnamed_' + Math.random().toString(36).substr(2, 9);
            }
            // 确保参数是字符串
            a = String(a);
            return originalGetName.call(this, a, b);
          };
        }
        
        // 解析和导入XML
        try {
          // 检查是否为JSON格式
          if (content.trim().startsWith('{')) {
            // JSON格式导入
            const state = JSON.parse(content);
            Blockly.serialization.workspaces.load(state, workspace.value);
            console.log('JSON格式导入成功');
          } else {
            // XML格式导入 - 预处理后导入
            const preprocessedContent = preprocessXml(content);
            const xmlDoc = Blockly.utils.xml.textToDom(preprocessedContent);
            Blockly.Xml.domToWorkspace(xmlDoc, workspace.value);
            console.log('XML格式导入成功');
          }
          
          // 导入成功后，初始化所有procedures块的arguments_字段
          const allBlocks = workspace.value.getAllBlocks();
          allBlocks.forEach(block => {
            if (block.type && (block.type === 'procedures_defreturn' || block.type === 'procedures_defnoreturn')) {
              // 确保arguments_字段存在
              if (!block.arguments_) {
                block.arguments_ = [];
                console.log('XML导入后初始化procedures块的arguments_字段:', block.type);
              }
            }
          });
          
          return true;
        } catch (parseError) {
          console.error('解析失败:', parseError);
          throw parseError;
        } finally {
          // 恢复原始函数
          if (originalEquals) {
            Blockly.Names.equals = originalEquals;
          }
          if (originalGetName) {
            Blockly.Names.prototype.getName = originalGetName;
          }
        }
        
      } catch (e) {
        console.error('导入文件失败:', e);
        return false;
      }
    };
    
    // 导出工作区为XML文件
    const downloadWorkspace = () => {
      if (!workspace.value) return;
      
      try {
        // 默认使用XML格式导出
        const xmlDom = Blockly.Xml.workspaceToDom(workspace.value);
        const xmlText = Blockly.Xml.domToText(xmlDom);
        
        const blob = new Blob([xmlText], { type: 'application/xml' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = 'blockly_workspace.xml';
        document.body.appendChild(a);
        a.click();
        
        setTimeout(() => {
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }, 0);
      } catch (e) {
        console.error('导出工作区失败:', e);
      }
    };

    // 获取当前工作区的XML文本
    const getXmlText = () => {
      if (!workspace.value) return '';
      try {
        const xmlDom = Blockly.Xml.workspaceToDom(workspace.value);
        return Blockly.utils.xml.domToText(xmlDom);
      } catch (e) {
        console.error('获取XML失败:', e);
        return '';
      }
    };
    
    // 窗口大小变化时调整工作区
    const resizeBlockly = () => {
      if (workspace.value) {
        Blockly.svgResize(workspace.value);
      }
    };
    
    // 监听initialXml属性变化
    watch(() => props.initialXml, (newXml) => {
      if (workspace.value && newXml) {
        try {
          clearWorkspace();
          
          // 尝试解析和加载XML
          try {
            // 首先尝试作为JSON格式
            const state = JSON.parse(newXml);
            if (Blockly.serialization && Blockly.serialization.workspaces) {
              Blockly.serialization.workspaces.load(state, workspace.value);
              return;
            }
          } catch (jsonError) {
            // 如果不是JSON，尝试作为XML格式
            let xml;
            if (Blockly.utils && Blockly.utils.xml && Blockly.utils.xml.textToDom) {
              xml = Blockly.utils.xml.textToDom(newXml);
            } else if (Blockly.utils && Blockly.utils.xml && Blockly.utils.xml.textToDom) {
          xml = Blockly.utils.xml.textToDom(newXml);
            }
            
            if (xml && Blockly.Xml && Blockly.Xml.domToWorkspace) {
              Blockly.Xml.domToWorkspace(xml, workspace.value);
            }
          }
        } catch (e) {
          console.error('更新XML失败:', e);
        }
      }
    });
    
    // 监听codeLanguage属性变化
    watch(() => props.codeLanguage, () => {
      if (workspace.value) {
        updateCodeAndXml();
      }
    });
    
    // 组件挂载时初始化Blockly
    onMounted(() => {
      window.addEventListener('resize', resizeBlockly);
      
      // 确保生成器已经加载并配置
      console.log('挂载时检查Python生成器:', !!Blockly.Python);
      console.log('挂载时检查JavaScript生成器:', !!javascriptGenerator);
      console.log('挂载时检查MCL生成器:', !!MCL);
      
      // 初始化Blockly - 使用setTimeout确保DOM已完全挂载
      setTimeout(() => {
        initBlockly();
      }, 0);
    });
    
    // 组件卸载时清理
    onUnmounted(() => {
      window.removeEventListener('resize', resizeBlockly);
      
      if (workspace.value) {
        workspace.value.dispose();
        workspace.value = null;
      }
    });
    
    return {
      blocklyDiv,
      workspace,
      generateCode,
      clearWorkspace,
      handleFileUpload,
      downloadWorkspace,
      getXmlText,
      resizeBlockly
    };
  }
};
</script>

<style scoped>
.blockly-editor-container {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
}

.blockly-workspace {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
}

/* 修复可能的Z-index问题，确保弹出层和下拉菜单正确显示 */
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