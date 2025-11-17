/**
 * Blockly 8.0.5 核心补丁
 * 修复已知的连接数据库、函数名称处理和手势递归问题
 */

// 修复连接数据库错误的补丁
export function patchConnectionDB() {
  if (typeof Blockly !== 'undefined' && Blockly.ConnectionDB) {
    const originalRemoveConnection = Blockly.ConnectionDB.prototype.removeConnection;
    
    Blockly.ConnectionDB.prototype.removeConnection = function(connection, yPos) {
      try {
        // 使用原始的findIndexOfConnection_方法查找连接
        const index = this.findIndexOfConnection_(connection, yPos);
        if (index === -1) {
          console.warn('Connection not found in database, skipping removal');
          return;
        }
        
        // 安全移除连接
        this.connections_.splice(index, 1);
      } catch (error) {
        console.warn('Error removing connection, attempting fallback:', error);
        // 尝试直接查找并移除
        const directIndex = this.connections_.indexOf(connection);
        if (directIndex !== -1) {
          this.connections_.splice(directIndex, 1);
          console.log('Connection removed using fallback method');
        }
      }
    };
    
    // 增强findIndexOfConnection_方法的容错性
    const originalFindIndex = Blockly.ConnectionDB.prototype.findIndexOfConnection_;
    Blockly.ConnectionDB.prototype.findIndexOfConnection_ = function(conn, yPos) {
      try {
        return originalFindIndex.call(this, conn, yPos);
      } catch (error) {
        console.warn('Error in findIndexOfConnection_, using fallback');
        return this.connections_.indexOf(conn);
      }
    };
    
    console.log('ConnectionDB patch applied');
  }
}

// 修复函数名称处理的补丁
export function patchProcedures() {
  if (typeof Blockly !== 'undefined' && Blockly.Procedures) {
    const originalFindLegalName = Blockly.Procedures.findLegalName;
    
    Blockly.Procedures.findLegalName = function(name, block) {
      // 处理空值或null
      if (!name || typeof name !== 'string') {
        name = 'function_' + Math.random().toString(36).substr(2, 9);
      }
      
      // 确保名称不为空
      if (name.trim() === '') {
        name = 'function_' + Math.random().toString(36).substr(2, 9);
      }
      
      // 确保block存在且有workspace
      if (!block || !block.workspace) {
        return name;
      }
      
      return originalFindLegalName.call(this, name, block);
    };
    
    // 修复isNameUsed函数
    const originalIsNameUsed = Blockly.Procedures.isNameUsed;
    
    Blockly.Procedures.isNameUsed = function(name, workspace, opt_exclude) {
      // 处理空值
      if (!name || typeof name !== 'string' || !workspace) {
        return false;
      }
      
      try {
        return originalIsNameUsed.call(this, name, workspace, opt_exclude);
      } catch (error) {
        console.warn('Error in isNameUsed:', error);
        return false;
      }
    };
    
    // 修复procedures块的mutationToDom和domToMutation方法
    if (Blockly.Blocks && Blockly.Blocks['procedures_defreturn']) {
      const originalMutationToDom = Blockly.Blocks['procedures_defreturn'].mutationToDom;
      
      Blockly.Blocks['procedures_defreturn'].mutationToDom = function() {
        // 确保arguments_字段存在
        if (!this.arguments_) {
          this.arguments_ = [];
        }
        
        try {
          return originalMutationToDom.call(this);
        } catch (error) {
          console.warn('mutationToDom error, creating fallback:', error);
          // 创建一个基本的mutation元素
          const container = Blockly.utils.xml.createElement('mutation');
          if (this.arguments_ && this.arguments_.length > 0) {
            this.arguments_.forEach((arg, i) => {
              const argElement = Blockly.utils.xml.createElement('arg');
              argElement.setAttribute('name', arg || `arg${i}`);
              container.appendChild(argElement);
            });
          }
          return container;
        }
      };
    }
    
    if (Blockly.Blocks && Blockly.Blocks['procedures_defnoreturn']) {
      const originalMutationToDom = Blockly.Blocks['procedures_defnoreturn'].mutationToDom;
      
      Blockly.Blocks['procedures_defnoreturn'].mutationToDom = function() {
        // 确保arguments_字段存在
        if (!this.arguments_) {
          this.arguments_ = [];
        }
        
        try {
          return originalMutationToDom.call(this);
        } catch (error) {
          console.warn('mutationToDom error, creating fallback:', error);
          // 创建一个基本的mutation元素
          const container = Blockly.utils.xml.createElement('mutation');
          if (this.arguments_ && this.arguments_.length > 0) {
            this.arguments_.forEach((arg, i) => {
              const argElement = Blockly.utils.xml.createElement('arg');
              argElement.setAttribute('name', arg || `arg${i}`);
              container.appendChild(argElement);
            });
          }
          return container;
        }
      };
    }
    
    console.log('Procedures patch applied');
  }
}

// 修复手势递归错误的补丁
export function patchGesture() {
  if (typeof Blockly !== 'undefined' && Blockly.Gesture) {
    const originalHandleUp = Blockly.Gesture.prototype.handleUp;
    
    Blockly.Gesture.prototype.handleUp = function(e) {
      // 防止递归调用
      if (this.isEnding_) {
        console.warn('Gesture already ending, preventing recursion');
        return;
      }
      
      this.isEnding_ = true;
      
      try {
        return originalHandleUp.call(this, e);
      } catch (error) {
        console.warn('Error in gesture handleUp:', error);
      } finally {
        // 延迟重置标志，避免立即重入
        setTimeout(() => {
          this.isEnding_ = false;
        }, 10);
      }
    };
    
    // 同样修复TouchGesture
    if (Blockly.TouchGesture) {
      const originalTouchHandleUp = Blockly.TouchGesture.prototype.handleUp;
      
      Blockly.TouchGesture.prototype.handleUp = function(e) {
        if (this.isEnding_) {
          console.warn('TouchGesture already ending, preventing recursion');
          return;
        }
        
        this.isEnding_ = true;
        
        try {
          return originalTouchHandleUp.call(this, e);
        } catch (error) {
          console.warn('Error in touch gesture handleUp:', error);
        } finally {
          setTimeout(() => {
            this.isEnding_ = false;
          }, 10);
        }
      };
    }
    
    console.log('Gesture patch applied');
  }
}

// 修复块初始化问题
export function patchBlockInit() {
  if (typeof Blockly !== 'undefined' && Blockly.Block) {
    const originalInit = Blockly.Block.prototype.init;
    
    Blockly.Block.prototype.init = function() {
      try {
        return originalInit.call(this);
      } catch (error) {
        console.error('Block init error:', error);
        // 尝试基本初始化
        if (!this.initialized_) {
          this.initialized_ = true;
        }
      }
    };
    
    console.log('Block init patch applied');
  }
}

// 应用所有补丁
export function applyAllPatches() {
  try {
    patchConnectionDB();
    patchProcedures();
    patchGesture();
    patchBlockInit();
    console.log('All Blockly patches applied successfully');
    return true;
  } catch (error) {
    console.error('Failed to apply patches:', error);
    return false;
  }
}

// 检查是否需要应用补丁
export function shouldApplyPatches() {
  if (typeof Blockly !== 'undefined' && Blockly.VERSION) {
    const version = Blockly.VERSION;
    // 只对8.0.5版本应用补丁
    return version === '8.0.5';
  }
  return false;
}
