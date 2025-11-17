// 统一应用 Blockly 核心补丁（适配 8.x 系列）
// 若后续需要细化补丁，可在此文件逐步扩展

export function shouldApplyPatches(Blockly) {
  try {
    // 简单判断：若Blockly未加载或关键模块缺失则不应用
    if (!Blockly || !Blockly.utils || !Blockly.Connection) return false;
    return true;
  } catch (e) {
    return false;
  }
}

export function applyAllPatches(Blockly) {
  if (!shouldApplyPatches(Blockly)) return;

  // 修复连接数据库潜在抛错：保护性包装
  if (Blockly.Connection && !Blockly.Connection.__patched) {
    const origCanConnect = Blockly.Connection.prototype.canConnect;
    Blockly.Connection.prototype.canConnect = function(otherConnection, opt_reason) {
      try {
        return origCanConnect.call(this, otherConnection, opt_reason);
      } catch (e) {
        console.warn('Patched: Connection.canConnect error suppressed', e);
        return false;
      }
    };
    Blockly.Connection.__patched = true;
  }

  // 保护性包装 gesture 的递归问题
  if (Blockly.Gesture && !Blockly.Gesture.__patched) {
    const origDoBlockClick_ = Blockly.Gesture.prototype.doBlockClick_;
    Blockly.Gesture.prototype.doBlockClick_ = function(e) {
      try {
        return origDoBlockClick_.call(this, e);
      } catch (err) {
        console.warn('Patched: Gesture.doBlockClick_ error suppressed', err);
      }
    };
    Blockly.Gesture.__patched = true;
  }

  // 初始化块时的防御性处理
  if (Blockly.Block && !Blockly.Block.__patched) {
    const origInitSvg = Blockly.Block.prototype.initSvg;
    Blockly.Block.prototype.initSvg = function() {
      try {
        return origInitSvg.call(this);
      } catch (err) {
        console.warn('Patched: Block.initSvg error suppressed', err);
      }
    };
    Blockly.Block.__patched = true;
  }
}