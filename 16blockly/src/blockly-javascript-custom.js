/**
 * 自定义Blockly JavaScript代码生成器配置
 * 针对Blockly 10.4.3版本优化
 */

// 导入Blockly核心和JavaScript生成器
import * as Blockly from 'blockly';
import { javascriptGenerator } from 'blockly/javascript';

// 确保JavaScript代码生成器初始化
console.log('初始化JavaScript代码生成器:', new Date().toISOString());
console.log('JavaScript生成器状态:', !!javascriptGenerator);

// 配置text_print块的JavaScript代码生成
function configureTextPrintBlock() {
  if (javascriptGenerator) {
    javascriptGenerator.forBlock['text_print'] = function(block, generator) {
      // 获取要打印的文本
      const msg = generator.valueToCode(block, 'TEXT', javascriptGenerator.ORDER_NONE) || "''";
      // 返回JavaScript console.log语句
      return 'console.log(' + msg + ');\n';
    };
    console.log('成功配置text_print块的JavaScript代码生成');
    return true;
  } else {
    console.warn('JavaScript生成器不可用，无法配置text_print块');
    return false;
  }
}

// 立即尝试配置
const initResult = configureTextPrintBlock();
console.log('初始配置结果:', initResult);

// DOM加载完成后再次尝试配置，确保生成器已加载
document.addEventListener('DOMContentLoaded', () => {
  console.log('DOM加载完成，确认JavaScript生成器状态:', !!javascriptGenerator);
  if (!initResult) {
    const retryResult = configureTextPrintBlock();
    console.log('重试配置结果:', retryResult);
  }
});

// 导出JavaScript生成器和配置函数，使其在应用中可访问
export { configureTextPrintBlock };
