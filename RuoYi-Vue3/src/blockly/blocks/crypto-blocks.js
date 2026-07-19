/**
 * 密码学相关的自定义Blockly块定义 */

import * as Blockly from 'blockly';

// S-box替换块(对应目标s_box_f函数)
Blockly.Blocks['crypto_sbox'] = {
  init: function() {
    this.appendDummyInput()
      .appendField("S-box Input")
      .appendField(new Blockly.FieldTextInput("00"), "Input")
      .appendField("Output")
      .appendField(new Blockly.FieldTextInput("B"), "Output");
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(230);
    this.setTooltip('使用S-box对输入字节替换');
    this.setHelpUrl('');
  }
};

Blockly.Blocks['crypto_mod_inverse'] = {
  init: function() {
    this.appendValueInput('D').setCheck(null).appendField('Mod Inverse d');
    this.appendDummyInput().appendField('= inv(');
    this.appendValueInput('E').setCheck(null);
    this.appendDummyInput().appendField(',');
    this.appendValueInput('PHI').setCheck(null);
    this.appendDummyInput().appendField(')');
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(230);
    this.setTooltip('计算 d = e 的模逆元 mod φ(n)');
    this.setHelpUrl('');
  }
};

//已弃用
Blockly.Blocks['crypto_sha256_pad'] = {
  init: function() {
    this.appendValueInput('LEFT').setCheck(null);
    this.appendDummyInput().appendField('= SHA-256填充(');
    this.appendValueInput('RIGHT').setCheck(null);
    this.appendDummyInput().appendField(')');
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(200);
    this.setTooltip('SHA-256 文本填充');
    this.setHelpUrl('');
  }
};

//已弃用
Blockly.Blocks['crypto_sha256_pad_hex'] = {
  init: function() {
    this.appendValueInput('LEFT').setCheck(null);
    this.appendDummyInput().appendField('= SHA-256十六进制填充(');
    this.appendValueInput('RIGHT').setCheck(null);
    this.appendDummyInput().appendField(')');
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(200);
    this.setTooltip('SHA-256 十六进制字符串填充');
    this.setHelpUrl('');
  }
};

// S-box定义块(对应目标s_box函数)
Blockly.Blocks['crypto_sbox_def'] = {
  init: function() {
    this.appendDummyInput()
        .appendField("Define S-box: ");
    this.appendValueInput("new_box")
        .setCheck(null);
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(230);
    this.setTooltip('定义一个S-box用于后续操作');
    this.setHelpUrl('');
  }
};

// 4x4 S-box定义块
Blockly.Blocks["crypto_sbox_4x4"] = {
  init: function () {
    this.appendDummyInput()
      .appendField(new Blockly.FieldTextInput(""), "S00")
      .appendField(new Blockly.FieldTextInput(""), "S10")
      .appendField(new Blockly.FieldTextInput(""), "S20")
      .appendField(new Blockly.FieldTextInput(""), "S30");
    this.appendDummyInput()
      .appendField(new Blockly.FieldTextInput(""), "S01")
      .appendField(new Blockly.FieldTextInput(""), "S11")
      .appendField(new Blockly.FieldTextInput(""), "S21")
      .appendField(new Blockly.FieldTextInput(""), "S31");
    this.appendDummyInput()
      .appendField(new Blockly.FieldTextInput(""), "S02")
      .appendField(new Blockly.FieldTextInput(""), "S12")
      .appendField(new Blockly.FieldTextInput(""), "S22")
      .appendField(new Blockly.FieldTextInput(""), "S32");
    this.appendDummyInput()
      .appendField(new Blockly.FieldTextInput(""), "S03")
      .appendField(new Blockly.FieldTextInput(""), "S13")
      .appendField(new Blockly.FieldTextInput(""), "S23")
      .appendField(new Blockly.FieldTextInput(""), "S33");
    this.setOutput(true, null);
    this.setColour(45);
    this.setTooltip('定义一个4x4 S-box数组');
    this.setHelpUrl('');
  }
};

// ============================================================================
// ======== 扩展S-box表格块 ========
// ============================================================================

// 定义8x8 S-box数组，含CSV导入功能
Blockly.Blocks['crypto_sbox_8x8'] = {
  init: function() {
    this.appendDummyInput()
        .appendField("8x8 S-box");
    
    // 生成8x8输入框
    for (var i = 0; i < 8; i++) {
      var row = this.appendDummyInput();
      for (var j = 0; j < 8; j++) {
        row.appendField(new Blockly.FieldTextInput("00"), "S" + i + j);
      }
    }
    this.setOutput(true, 'Array'); // 输出类型为数组
    this.setColour(45);
    this.setTooltip('Define an 8x8 S-box array, supports CSV import via right-click menu (64 hex values, comma-separated)');
    this.setHelpUrl('');
    // 在Blockly 10.4.3中，暂时禁用mutator以避免兼容性问题
    // this.setMutator(new Blockly.icons.MutatorIcon(['crypto_sbox_import'], this));
    
    // 可以通过右键菜单或其他方式实现CSV导入功能
    // 由于Blockly没有内置的文件上传控件，通常需要借助外部HTML元素来实现
    this.csvData_ = null; // 用于存储导入的CSV数据
  },

  // Mutator相关方法
  mutationToDom: function() {
    // 保存状态需要的函数
    let container;
    if (typeof Blockly.utils.xml.createElement === 'function') {
      container = Blockly.utils.xml.createElement('mutation');
    } else if (typeof document !== 'undefined') {
      container = document.createElement('mutation');
    } else {
      // 提供一个简单的对象作为备用
      container = { tagName: 'mutation' };
    }
    // 可以保存csvData_的相关状态
    return container;
  },

  domToMutation: function(xmlElement) {
    // 恢复状态需要的函数
    // const csvDataString = xmlElement.getAttribute('csv_data');
    // if (csvDataString) {
    //   this.csvData_ = JSON.parse(csvDataString);
    //   this.updateFieldsFromData_();
    // }
  },

  // 当右键菜单被点击时调用的方法
  decompose: function(workspace) {
    // 创建一个临时的"设置"块
    const containerBlock = workspace.newBlock('crypto_sbox_8x8_settings');
    containerBlock.initSvg();
    return containerBlock;
  },

  // 当配置块被修改并关闭时调用
  compose: function(containerBlock) {
    // 可以根据配置块的状态更新，这里直接打开文件选择
    this.openCsvImportDialog_();
  },

  // ���ļ�ѡ��Ի���
  openCsvImportDialog_: function() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.csv';
    input.style.display = 'none';

    input.onchange = (event) => {
      const file = event.target.files[0];
      if (file) {
        this.loadCsvData_(file);
      }
      document.body.removeChild(input); // 清理DOM
    };

    document.body.appendChild(input);
    input.click();
  },

  // 解析并处理CSV文件
  loadCsvData_: function(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target.result;
      try {
        // 期望CSV数据是逗号分隔的64个十六进制值
        const values = text.split(',').map(v => v.trim());
        if (values.length !== 64) {
          throw new Error(`CSV文件应该包含正好64个值，但找到了 ${values.length} 个值`);
        }
        // 验证是否为有效的十六进制值
        values.forEach((val, index) => {
          if (!/^[0-9a-fA-F]{1,2}$/.test(val)) { // 允许1位或2位十六进制
             // 尝试补零
             if (/^[0-9a-fA-F]$/.test(val)) {
               values[index] = '0' + val;
             } else {
               throw new Error(`第${index + 1}个值"${val}"不是有效的十六进制格式(例如, 00, FF, A, 0F)。`);
             }
          } else if (val.length === 1) {
             values[index] = '0' + val; // 自动补零
          }
        });

        this.csvData_ = values; // 存储解析后的数据
        this.updateFieldsFromData_(); // 更新块上的字段
        console.log('CSV数据成功导入并更新到8x8 S-box块');
      } catch (error) {
        console.error('解析CSV文件失败:', error);
        alert('导入CSV失败: ' + error.message);
        this.csvData_ = null; // 错误时清空数据
      }
    };
    reader.onerror = (e) => {
      console.error('读取CSV文件失败:', e);
      alert('读取CSV文件时出错');
      this.csvData_ = null;
    };
    reader.readAsText(file);
  },

  // 使用存储的csvData_更新块上的字段
  updateFieldsFromData_: function() {
    if (!this.csvData_ || this.csvData_.length !== 64) return;

    let k = 0;
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 8; j++) {
        this.setFieldValue(this.csvData_[k++].toUpperCase(), `S${i}${j}`);
      }
    }
  }
};

// ??x8 S-box��mutator����һ���򵥵�����??
// 个值16x16 S-box����飬��CSV���빦��
Blockly.Blocks['crypto_sbox_16x16'] = {
  init: function() {
    this.appendDummyInput()
        .appendField("16x16 S-box (1D Array)");
    // 创建16x16输入字段
    for (let i = 0; i < 16; i++) {
      let input = this.appendDummyInput(`ROW_${i}`);
      for (let j = 0; j < 16; j++) {
        // 字段命名格式 Sij (i=行 j=列)
        input.appendField(new Blockly.FieldTextInput('00'), `S${i.toString(16).toUpperCase()}${j.toString(16).toUpperCase()}`); // 使用十六进制索引
      }
    }
    this.setOutput(true, 'Array'); // 输出为数组
    this.setColour(45);
    this.setTooltip('定义一个16x16 S-box数组，可通过右键菜单导入CSV数据 (256个十六进制值，逗号分隔)');
    this.setHelpUrl('');
    // 在Blockly 10.4.3中，暂时禁用mutator以避免兼容性问题
    // 改为通过右键菜单的方式实现CSV导入功能
    // this.setMutator(new Blockly.Mutator([''])); // 暂时注释掉
    this.csvData_ = null; // 用于存储导入的CSV数据
  },

  // Mutator��ط���
  mutationToDom: function() {
    let container;
    if (typeof Blockly.utils.xml.createElement === 'function') {
      container = Blockly.utils.xml.createElement('mutation');
    } else if (typeof document !== 'undefined') {
      container = document.createElement('mutation');
    } else {
      // 个值һ���򵥵Ķ�����Ϊ��
      container = { tagName: 'mutation' };
    }
    return container;
  },

  domToMutation: function(xmlElement) {
    // 恢复状态需要的函数
  },

  // 当右键菜单被点击时调用的方法
  decompose: function(workspace) {
    const containerBlock = workspace.newBlock('crypto_sbox_16x16_settings');
    containerBlock.initSvg();
    return containerBlock;
  },

  // 个值�ÿ鱻�޸Ĳ��ر�ʱ����
  compose: function(containerBlock) {
    this.openCsvImportDialog_();
  },

  // ���ļ�ѡ��Ի���
  openCsvImportDialog_: function() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.csv';
    input.style.display = 'none';

    input.onchange = (event) => {
      const file = event.target.files[0];
      if (file) {
        this.loadCsvData_(file);
      }
      document.body.removeChild(input); // 清理DOM
    };

    document.body.appendChild(input);
    input.click();
  },

  // 解析并处理CSV文件
  loadCsvData_: function(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target.result;
      try {
        // 期望CSV数据是逗号分隔的256个十六进制值
        const values = text.split(',').map(v => v.trim());
        if (values.length !== 256) {
          throw new Error(`CSV文件应该包含正好256个值，但找到了 ${values.length} 个值`);
        }
        // 验证是否为有效的十六进制值
        values.forEach((val, index) => {
          if (!/^[0-9a-fA-F]{1,2}$/.test(val)) { // 允许1位或2位十六进制
             // 尝试补零
             if (/^[0-9a-fA-F]$/.test(val)) {
               values[index] = '0' + val;
             } else {
               throw new Error(`第${index + 1}个值"${val}"不是有效的十六进制格式(例如, 00, FF, A, 0F)。`);
             }
          } else if (val.length === 1) {
             values[index] = '0' + val; // 自动补零
          }
        });

        this.csvData_ = values; // 存储解析后的数据
        this.updateFieldsFromData_(); // 更新块上的字段
        console.log('CSV数据成功导入并更新到16x16 S-box块');
      } catch (error) {
        console.error('解析CSV文件失败:', error);
        alert('导入CSV失败: ' + error.message);
        this.csvData_ = null; // 错误时清空数据
      }
    };
    reader.onerror = (e) => {
      console.error('读取CSV文件失败:', e);
      alert('读取CSV文件时出错');
      this.csvData_ = null;
    };
    reader.readAsText(file);
  },

  // 使用存储的csvData_更新块上的字段
  updateFieldsFromData_: function() {
    if (!this.csvData_ || this.csvData_.length !== 256) return;

    let k = 0;
    for (let i = 0; i < 16; i++) {
      for (let j = 0; j < 16; j++) {
        this.setFieldValue(this.csvData_[k++].toUpperCase(), `S${i.toString(16).toUpperCase()}${j.toString(16).toUpperCase()}`);
      }
    }
  }
};

// 16x16 S-box��mutator����һ���򵥵����ÿ�
Blockly.Blocks['crypto_sbox_16x16_settings'] = {
  init: function() {
    this.appendDummyInput()
        .appendField("Import CSV (16x16)");
    this.setColour(45);
    this.setTooltip('Click OK to select a CSV file and import S-box data');
    this.setHelpUrl('');
  }
};

// 8x8 S-box��mutator����һ���򵥵����ÿ�
Blockly.Blocks['crypto_sbox_8x8_settings'] = {
  init: function() {
    this.appendDummyInput()
        .appendField("Import CSV (8x8)");
    this.setColour(45);
    this.setTooltip('Click OK to select a CSV file and import S-box data');
    this.setHelpUrl('');
    // 个值Ҫ���ӵ�
  }
};

// 循环左移块(对应目标rol32函数)
Blockly.Blocks['crypto_rotate_left'] = {
  init: function() {
    this.appendValueInput("Input")
        .setCheck(null)
        .appendField("32-bit ROL");
    this.appendDummyInput()
        .appendField("Bits")
        .appendField(new Blockly.FieldTextInput("00"), "bit");
    this.appendValueInput("Output")
        .setCheck(null)
        .appendField("Output to");
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(160);
    this.setTooltip('Rotate left the input value by specified bits');
    this.setHelpUrl('');
  }
};

// 带操作数的循环左移块(对应目标rol32_1函数)
Blockly.Blocks["crypto_rotate_left_op"] = {
  init: function () {
    this.appendValueInput("Input")
      .setCheck(null)
      .appendField("32-bit ROL & Execute");
    this.appendDummyInput()
      .appendField(
        new Blockly.FieldDropdown([
          ["ROL32_XOR", "ROL32_XOR"],
          ["ROL32_AND", "ROL32_AND"],
          ["ROL32_OR", "ROL32_OR"],
          ["ROL32_ADD", "ROL32_ADD"],
        ]),
        "option"
      );
    this.appendDummyInput()
      .appendField("Bits")
      .appendField(new Blockly.FieldTextInput("00"), "bit");
    this.appendValueInput("Output")
      .setCheck(null)
      .appendField("Output to");
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(90);
    this.setTooltip("循环左移后执行特定操作(异或、与、或、加)");
    this.setHelpUrl("");
  }
};

// 逻辑运算块(对应目标XOR函数)
Blockly.Blocks['crypto_xor'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ['XOR','XOR'],
        ['OR','OR'],
        ['AND','AND']
      ]),'instr');
    this.appendValueInput('A');
    this.appendValueInput('B')
      .setCheck('String')
      .appendField(',');
    this.appendValueInput('C')
      .setCheck('String')
      .appendField(',');
    this.setInputsInline(true);
    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setColour(345);
    this.setTooltip('对三个值执行逻辑运算');
    this.setHelpUrl('');
  }
};

// 复合逻辑运算块(对应目标OR_BLOCK函数)
Blockly.Blocks['crypto_logic_compound'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ['XOR_XOR','XOR_XOR'],
        ['OR_XOR','OR_XOR'],
        ['AND_XOR','AND_XOR'],
        ['XOR_OR','XOR_OR'],
        ['OR_OR','OR_OR'],
        ['AND_OR', 'AND_OR'],
        ['XOR_AND','XOR_AND'],
        ['OR_AND', 'OR_AND'],
        ['AND_AND','AND_AND']
      ]),'instr');
    this.appendValueInput('A');
    this.appendValueInput('B')
      .setCheck('String')
      .appendField(',');
    this.appendValueInput('C')
      .setCheck('String')
      .appendField(',');
    this.setInputsInline(true);
    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setColour(15);
    this.setTooltip('执行复合逻辑运算');
    this.setHelpUrl('');
  }
};

// 输出结果 (��Ӧ����Ŀ��not��
Blockly.Blocks['crypto_not'] = {
  init: function() {
    this.appendDummyInput()
      .appendField("NOT ");
    this.appendValueInput("VALUE1")
      .setCheck(null);
    this.appendDummyInput()
      .appendField(", Output Result");
    this.appendValueInput("VALUE2")
      .setCheck(null);
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(270);
    this.setTooltip("NOT Operation");
    this.setHelpUrl("");
  }
};

// 2026-06-20: 扩展 ECC 参数块，补充 n/Gx/Gy，支撑 ECDH 与 SM2 签名。
// ECC���߲������ؿ�
Blockly.Blocks['crypto_load_curve_params'] = {
  init: function() {
    this.appendDummyInput()
      .appendField("ECC Params ")
      .appendField(new Blockly.FieldTextInput(""), "a")
      .appendField("(a)")
      .appendField(new Blockly.FieldTextInput(""), "b")
      .appendField("(b)")
      .appendField(new Blockly.FieldTextInput(""), "p")
      .appendField("(p)")
      .appendField(new Blockly.FieldTextInput(""), "n")
      .appendField("(n)")
      .appendField(new Blockly.FieldTextInput(""), "gx")
      .appendField("(Gx)")
      .appendField(new Blockly.FieldTextInput(""), "gy")
      .appendField("(Gy)");
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(230);
    this.setTooltip("Define ECC a, b, p, n, Gx, Gy parameters");
    this.setHelpUrl("");
  }
};

// ECC点加载块
Blockly.Blocks['crypto_load_point'] = {
  init: function() {
    this.appendValueInput("point")
      .setCheck(null)
      .appendField("ECC Point");
    this.appendDummyInput()
      .appendField("(")
      .appendField(new Blockly.FieldTextInput(""), "x")
      .appendField(",")
      .appendField(new Blockly.FieldTextInput(""), "y")
      .appendField(")");
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(180);
    this.setTooltip("Define a point on Elliptic Curve");
    this.setHelpUrl("");
  }
};

// ECC点倍乘块
Blockly.Blocks['crypto_point_double'] = {
  init: function() {
    this.appendValueInput("value2")
      .setCheck(null)
      .appendField("ECC Point Double ");
    this.appendValueInput("value1")
      .setCheck(null)
      .appendField("= 2 * ");
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(285);
    this.setTooltip("Double a point on Elliptic Curve");
    this.setHelpUrl("");
  }
};

// ECC点加法块
Blockly.Blocks['crypto_ecc_add'] = {
  init: function() {
    this.appendValueInput("value3")
      .setCheck(null)
      .appendField("ECC Point Add");
    this.appendValueInput("value1")
      .setCheck(null)
      .appendField("=");
    this.appendValueInput("value2")
      .setCheck(null)
      .appendField("+");
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(45);
    this.setTooltip("Add two points on Elliptic Curve");
    this.setHelpUrl("");
  }
};

// 2026-06-20: 点乘块补充标量输入口，兼容旧 field 写法并允许后续接入文本/转换算子。
// ECC点乘法块 (保留原始块但修改结构)
Blockly.Blocks['crypto_ecc_multiply'] = {
  init: function() {
    this.appendValueInput("value2")
      .setCheck(null)
      .appendField("ECC Scalar Multiply");
    this.appendValueInput("value1")
      .setCheck(null)
      .appendField("=")
      .appendField(new Blockly.FieldTextInput(""), "times")
      .appendField("*");
    this.appendValueInput("scalar")
      .setCheck(null)
      .appendField("scalar");
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(315);
    this.setTooltip("Multiply an ECC point by a scalar");
    this.setHelpUrl("");
  }
};

// 自定义迭代循环块
Blockly.Blocks['crypto_iterate'] = {
  init: function() {
    this.appendDummyInput()
      .appendField('Var')
      .appendField(new Blockly.FieldTextInput('i'), 'VAR')
      .appendField('Loop')
      .appendField(new Blockly.FieldNumber(32, 1, Infinity, 1), 'TIMES')
      .appendField('times');
    this.appendStatementInput('DO')
      .setCheck(null)
      .appendField('Do');
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(120);
    this.setTooltip('自定义变量循环指定次数，支持自定义循环变量');
    this.setHelpUrl('');
  }
};

// 可配置S-box块(默认4x4，支持动态调整大小)2025.10.17
Blockly.Blocks["crypto_sbox_configurable"] = {
  init: function () {
    // 初始化默认尺寸
    this.rows_ = 4;
    this.cols_ = 4;
    this.outputFormat_ = '1d'; // '1d' 或 '2d'，默认一维数组
    
    // 第1行：行数 x 列数 + 输出格式下拉列表（默认一维数组）
    this.appendDummyInput("SIZE_FORMAT")
        .appendField(new Blockly.FieldNumber(4, 1, 16, 1, this.onSizeChange_.bind(this)), "ROWS_COUNT")
        .appendField("x")
        .appendField(new Blockly.FieldNumber(4, 1, 16, 1, this.onSizeChange_.bind(this)), "COLS_COUNT")
        .appendField(new Blockly.FieldDropdown([
          ["1D Array", "1d"],
          ["2D Array", "2d"]
        ], this.onFormatChange_.bind(this)), "OUTPUT_FORMAT");
    
    // 第2行：CSV文件导入功能
    // 创建CSV导入文本输入字段，重写showEditor_方法实现文件选择
    const csvField = new Blockly.FieldTextInput("Click to select CSV");
    csvField.showEditor_ = this.openCsvImport_.bind(this);
    this.appendDummyInput("CSV_IMPORT")
        .appendField("Import from CSV")
        .appendField(csvField, "CSV_BUTTON");
    
    // 初始化时直接创建4×4的S-box字段
    this.createSboxFields_();
    
    this.setOutput(true, null);
    this.setColour(60);
    this.setTooltip("Create a configurable S-box matrix with dynamic size, output format and CSV import");
    this.setHelpUrl("");
    
    // CSV导入功能已通过FieldButton绑定
  },

  // 格式变化处理
  onFormatChange_: function(newFormat) {
    this.outputFormat_ = newFormat;
    this.updateTitle_();
  },

  // 尺寸变化处理
  onSizeChange_: function(newValue) {
    // 延迟执行，避免在字段更新过程中立即触发
    setTimeout(() => {
      this.updateSboxFields_();
    }, 10);
    return newValue;
  },

  // 打开CSV导入对话框
  openCsvImport_: function() {
    // 阻止默认的文本编辑器显示
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.csv';
    fileInput.style.display = 'none';
    
    // 绑定文件选择事件
    fileInput.addEventListener('change', (event) => {
      const file = event.target.files[0];
      if (file) {
        // 更新字段显示文件名
        this.setFieldValue(file.name, 'CSV_BUTTON');
        this.loadCsvData_(file);
      }
      // 清空文件输入，允许重复选择同一文件
      fileInput.value = '';
    });
    
    // 添加到DOM并触发点击
    document.body.appendChild(fileInput);
    fileInput.click();
    document.body.removeChild(fileInput);
  },

  // 加载CSV数据
  loadCsvData_: function(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const csvText = e.target.result;
        const lines = csvText.split('\n').filter(line => line.trim());
        
        if (lines.length === 0) {
          alert('CSV文件为空');
          return;
        }
        
        // 解析CSV数据 - 逐行读取所有数据
        const data = [];
        for (const line of lines) {
          const values = line.split(',').map(v => v.trim()).filter(v => v);
          data.push(...values);
        }
        
        if (data.length === 0) {
          alert('CSV文件中没有有效数据');
          return;
        }
        
        // 获取当前设置的行数和列数
        const rows = parseInt(this.getFieldValue('ROWS_COUNT')) || 4;
        const cols = parseInt(this.getFieldValue('COLS_COUNT')) || 4;
        const totalCells = rows * cols;
        
        // 确保S-box字段已创建
        this.updateSboxFields_();
        
        // 按表格形状填充数据：逐行填充，不超过表格大小
        let dataIndex = 0;
        let filledCount = 0;
        
        for (let i = 0; i < rows && dataIndex < data.length; i++) {
          for (let j = 0; j < cols && dataIndex < data.length; j++) {
            const fieldName = `S${i}${j}`;
            this.setFieldValue(data[dataIndex], fieldName);
            dataIndex++;
            filledCount++;
          }
        }
        
        // 显示导入成功弹窗
        alert(`导入成功！\n已导入数据：${filledCount}/${totalCells}\n表格大小：${rows}×${cols}`);
        
        console.log(`CSV导入成功：导入了${filledCount}个数据到${rows}×${cols}的S-box中，总共读取${data.length}个数据`);
      } catch (error) {
        console.error('CSV导入失败:', error);
        alert('CSV文件格式错误：' + error.message);
      }
    };
    reader.readAsText(file);
  },

  // 创建S-box字段（初始化时使用）
  createSboxFields_: function() {
    // 更新标题
    this.updateTitle_();
    
    // 创建4×4的默认字段
    for (let row = 0; row < this.rows_; row++) {
      const input = this.appendDummyInput(`ROW_${row}`);
      for (let col = 0; col < this.cols_; col++) {
        input.appendField(new Blockly.FieldTextInput("00"), `S${row}${col}`);
      }
    }
  },

  // 更新标题（已简化，不再需要动态更新标题）
  updateTitle_: function() {
    // 标题已简化为输入框形式，不需要动态更新
  },

  // 更新S-box输入字段
  updateSboxFields_: function() {
    // 获取当前的行数和列数
    const newRows = this.getFieldValue('ROWS_COUNT') || this.rows_;
    const newCols = this.getFieldValue('COLS_COUNT') || this.cols_;
    
    // 如果尺寸没有变化，不需要重新创建字段
    if (newRows === this.rows_ && newCols === this.cols_) {
      this.updateTitle_();
      return;
    }
    
    // 保存当前数据
    const currentData = {};
    for (let row = 0; row < this.rows_; row++) {
      for (let col = 0; col < this.cols_; col++) {
        const fieldName = `S${row}${col}`;
        if (this.getField(fieldName)) {
          currentData[fieldName] = this.getFieldValue(fieldName);
        }
      }
    }
    
    // 移除现有的行输入
    for (let i = 0; i < 16; i++) { // 最大支持16行
      if (this.getInput(`ROW_${i}`)) {
        this.removeInput(`ROW_${i}`);
      }
    }
    
    // 更新尺寸
    this.rows_ = newRows;
    this.cols_ = newCols;
    
    // 更新标题
    this.updateTitle_();
    
    // 创建新的输入字段
    for (let row = 0; row < this.rows_; row++) {
      const input = this.appendDummyInput(`ROW_${row}`);
      for (let col = 0; col < this.cols_; col++) {
        const fieldName = `S${row}${col}`;
        const defaultValue = currentData[fieldName] || "00";
        input.appendField(new Blockly.FieldTextInput(defaultValue), fieldName);
      }
    }
    
    // 触发重新渲染
    if (this.rendered) {
      this.render();
    }
  },

  // 序列化状态
  mutationToDom: function() {
    let container;
    if (typeof Blockly.utils.xml.createElement === 'function') {
      container = Blockly.utils.xml.createElement('mutation');
    } else if (typeof document !== 'undefined') {
      container = document.createElement('mutation');
    } else {
      container = { tagName: 'mutation' };
    }
    
    container.setAttribute('rows', this.rows_);
    container.setAttribute('cols', this.cols_);
    container.setAttribute('format', this.outputFormat_);
    return container;
  },

  // 反序列化状态
  domToMutation: function(xmlElement) {
    const rows = parseInt(xmlElement.getAttribute('rows')) || 4;
    const cols = parseInt(xmlElement.getAttribute('cols')) || 4;
    const format = xmlElement.getAttribute('format') || '2d';
    
    this.rows_ = rows;
    this.cols_ = cols;
    this.outputFormat_ = format;
    
    // 设置字段值
    if (this.getField('ROWS_COUNT')) {
      this.setFieldValue(rows, 'ROWS_COUNT');
    }
    if (this.getField('COLS_COUNT')) {
      this.setFieldValue(cols, 'COLS_COUNT');
    }
    if (this.getField('OUTPUT_FORMAT')) {
      this.setFieldValue(format, 'OUTPUT_FORMAT');
    }
    
    this.updateSboxFields_();
  }
};



// SM4 S-box 替换块
Blockly.Blocks['crypto_sm4_sbox_sub'] = {
  init: function() {
    this.appendValueInput("INPUT_VAR")
        .setCheck(null) // 接受任何类型的变量
        .appendField("SM4 S-box Input");
    this.appendValueInput("OUTPUT_VAR")
        .setCheck(null) // 接受任何类型的变量
        .appendField("Output to");
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(230);
    this.setTooltip('对32位输入执行SM4 S-box替换操作(按字节)');
    this.setHelpUrl(''); // 可选：添加帮助文档链接
  }
};

// 数学数值块(自定义，支持变量输入)
Blockly.Blocks['math_number'] = {
  init: function() {
    this.appendDummyInput()
      .appendField(new Blockly.FieldTextInput("0"), "NUM");
    this.setOutput(true, null);
    this.setColour(230);
    this.setTooltip('输入数值或表达式(原生块)');
    this.setHelpUrl('');
  }
};

// 可参数化的位逻辑运算块
// 位逻辑运算块(通用)
Blockly.Blocks['crypto_bitwise_expr'] = {
  init: function() {
    this.appendValueInput('A')
      .setCheck(null);
    this.appendDummyInput()
      .appendField(new Blockly.FieldDropdown([
        ['&', 'AND'],
        ['|', 'OR'],
        ['⊕', 'XOR'],
        ['<<<', 'ROL32'],
        ['>>>', 'ROR32'],
        ['<<', 'SHL32'],
        ['>>', 'SHR32']
      ]), 'OP');
    this.appendValueInput('B')
      .setCheck(null);
      // .appendField('与');
    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour(345);
    this.setTooltip('执行位逻辑运算、32位循环移位或普通移位');
    this.setHelpUrl('');
  }
};

// 32位按位取反块
Blockly.Blocks['crypto_bitwise_not32'] = {
  init: function() {
    this.appendValueInput('A')
      .setCheck(null)
      .appendField('~'); // 取反符号
    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour(345);
    this.setTooltip('32位按位取反');
    this.setHelpUrl('');
  }
};

// 赋值模块
Blockly.Blocks['crypto_assign'] = {
  init: function() {
    this.appendValueInput("LEFT")
        .setCheck(null)
        .appendField("");
    this.appendDummyInput()
        .appendField("=");
    this.appendValueInput("RIGHT")
        .setCheck(null)
        .appendField("");
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(200);
    this.setTooltip('赋值模块：左值赋给右值');
    this.setHelpUrl('');
  }
};

// 可参数化表达式块
Blockly.Blocks['crypto_expr_infix'] = {
  init: function() {
    this.appendValueInput("A")
        .setCheck(null);
    this.appendDummyInput()
        .appendField(new Blockly.FieldDropdown([["XOR", "XOR"], ["AND", "AND"], ["OR", "OR"], ["=", "EQ"]]), "OP");
    this.appendValueInput("B")
        .setCheck(null);
    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour(200);
    this.setTooltip('可参数化表达式块：支持XOR、AND、OR等');
    this.setHelpUrl('');
  }
};

// 获取文本块
Blockly.Blocks['crypto_get_text'] = {
  init: function() {
    this.appendDummyInput()
      // .appendField('文本输入')
      .appendField(new Blockly.FieldTextInput(''), 'TEXT');
    this.setOutput(true, null);
    this.setColour(200);
    this.setTooltip('输入文本数据，可作为表达式输入到其他模块');
    this.setHelpUrl('');
  }
};

// SM3 文本字符串填充：b = 文本字符串填充(a)
// 根据既定标准'crypto_sm3_pad'，这里保持显示为文本字符串填充
Blockly.Blocks['crypto_sm3_pad'] = {
  init: function() {
    this.appendValueInput('LEFT')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('= text string padding(');
    this.appendValueInput('RIGHT')
      .setCheck(null);
    this.appendDummyInput()
      .appendField(')');
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(200);
    this.setTooltip('SM3 文本字符串填充(UTF-8)');
    this.setHelpUrl('');
  }
};

// SM3 十六进制字符串填充：b = 十六进制字符串填充(a)
Blockly.Blocks['crypto_sm3_pad_hex'] = {
  init: function() {
    this.appendValueInput('LEFT')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('= hex string padding(');
    this.appendValueInput('RIGHT')
      .setCheck(null);
    this.appendDummyInput()
      .appendField(')');
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(200);
    this.setTooltip('SM3 十六进制字符串填充(每2位HEX为1字节)');
    this.setHelpUrl('');
  }
};

// 最终保留使用的加速十六进制字符串填充：b = 加速十六进制字符串填充(a)
Blockly.Blocks['crypto_sm3_pad_hex_fast'] = {
  init: function() {
    this.appendValueInput('LEFT')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('= hex string padding(');
    this.appendValueInput('RIGHT')
      .setCheck(null);
    this.appendDummyInput()
      .appendField(')');
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(20);
    this.setTooltip('加速十六进制字符串填充：优化 HEX 解码与填充内存写入，支持 Uint8Array 直通。');
    this.setHelpUrl('');
  }
};

// 加速十六进制字符串填充二：b = 加速十六进制字符串填充二(a)
Blockly.Blocks['crypto_sm3_pad_hex_fast2'] = {
  init: function() {
    this.appendValueInput('LEFT')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('= fast hex string padding II(');
    this.appendValueInput('RIGHT')
      .setCheck(null);
    this.appendDummyInput()
      .appendField(')');
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(20);
    this.setTooltip('加速十六进制字符串填充二：在快速 HEX 解码基础上，加入小消息单块/双块快速路径。');
    this.setHelpUrl('');
  }
};

// 加速按位分组数：n = 加速按位分组数(data, unitBits)
Blockly.Blocks['crypto_group_count_fast'] = {
  init: function() {
    this.appendValueInput('LEFT')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('= bit grouping count(');
    this.appendValueInput('DATA')
      .setCheck(null);
    this.appendDummyInput()
      .appendField(', per group');
    this.appendValueInput('UNIT')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('bits)');
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(20);
    this.setTooltip('按数据位长度除以分组位宽并向上取整；对 Uint8Array、数组、字符串和数值输入提供快速路径，适合 SHA-256 中 padded message 的块数计算。');
    this.setHelpUrl('');
  }
};

// SM3 消息填充块：b = 填充(a)
Blockly.Blocks['crypto_sm3_pad'] = {
  init: function() {
    this.appendValueInput('LEFT')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('= padding(');
    this.appendValueInput('RIGHT')
      .setCheck(null);
    this.appendDummyInput()
      .appendField(')');
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(200);
    this.setTooltip('SM3消息填充：将消息填充为512位的倍数');
    this.setHelpUrl('');
  }
};

// SM3 压缩函数块：y = 压缩(V, W, W')
Blockly.Blocks['crypto_sm3_compress'] = {
  init: function() {
    this.appendValueInput('OUT').setCheck(null);
    this.appendDummyInput().appendField('= compress(');
    this.appendValueInput('V').setCheck(null);
    this.appendDummyInput().appendField(',');
    this.appendValueInput('W').setCheck(null);
    this.appendDummyInput().appendField(',');
    this.appendValueInput('WP').setCheck(null);
    this.appendDummyInput().appendField(')');
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(200);
    this.setTooltip('SM3压缩函数：OUT = CF(V, B) 使用扩展消息 W, W\'');
    this.setHelpUrl('');
  }
};

// 位长度函数：返回值
Blockly.Blocks['crypto_bit_length'] = {
  init: function() {
    this.appendDummyInput()
      .appendField('bit length(');
    this.appendValueInput('X')
      .setCheck(null);
    this.appendDummyInput()
      .appendField(')');
    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour(200);
    this.setTooltip('返回输入文本的长度');
    this.setHelpUrl('');
  }
};

// 分割块：将源 A 分为 N 个T[] 2025.9.9
// 旧版模块保留，仅用于兼容；存在安全隐患/BUG，2026-05-04
Blockly.Blocks['crypto_partition_to_array'] = {
  init: function() {
    this.appendDummyInput()
      .appendField('Partition [Deprecated/Buggy]');
    this.appendValueInput('SRC')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('into');
    this.appendValueInput('COUNT')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('blocks');
    this.appendValueInput('TARGET')
      .setCheck(null)
      .appendField('to array []');
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(200);
    this.setTooltip('Partition input into specified number of blocks (Deprecated)');
    this.setHelpUrl('');
  }
};

// 安全版均匀划分块 2026-05-04
Blockly.Blocks['crypto_partition_to_array_safe'] = {
  init: function() {
    this.appendDummyInput()
      .appendField('Safe Partition');
    this.appendValueInput('SRC')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('into');
    this.appendValueInput('COUNT')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('blocks of');
    this.appendValueInput('WIDTH')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('bytes');
    this.appendValueInput('TARGET')
      .setCheck(null)
      .appendField('to array');
    this.appendDummyInput()
      .appendField('[]');
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(20);
    this.setTooltip('Safely partition input into blocks with specific byte width');
    this.setHelpUrl('');
  }
};

// 加速均匀划分块：宽块直通 + 小字宽快速装配
Blockly.Blocks['crypto_partition_to_array_fast'] = {
  init: function() {
    this.appendDummyInput()
      .appendField('fast partition');
    this.appendValueInput('SRC')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('into');
    this.appendValueInput('COUNT')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('blocks, each');
    this.appendValueInput('WIDTH')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('bytes');
    this.appendValueInput('TARGET')
      .setCheck(null)
      .appendField('write to');
    this.appendDummyInput()
      .appendField('[]');
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(20);
    this.setTooltip('加速均匀划分：宽度<=4 时直接装配 32 位字；宽度>4 时零拷贝输出 Uint8Array 子块，适合下游继续按字节消费。');
    this.setHelpUrl('');
  }
};

// 加速均匀划分块二：4 字节完全展开 + 宽块零拷贝
Blockly.Blocks['crypto_partition_to_array_fast2'] = {
  init: function() {
    this.appendDummyInput()
      .appendField('fast partition II');
    this.appendValueInput('SRC')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('into');
    this.appendValueInput('COUNT')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('blocks, each');
    this.appendValueInput('WIDTH')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('bytes');
    this.appendValueInput('TARGET')
      .setCheck(null)
      .appendField('write to');
    this.appendDummyInput()
      .appendField('[]');
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(20);
    this.setTooltip('加速均匀划分二：4 字节路径完全展开；宽块仍走 Uint8Array 零拷贝切片；其他宽度保持兼容。');
    this.setHelpUrl('');
  }
};

// 加速均匀划分块三：SHA-256 条件快路 + 4 字节完全展开
Blockly.Blocks['crypto_partition_to_array_fast3'] = {
  init: function() {
    this.appendDummyInput()
      .appendField('fast partition III');
    this.appendValueInput('SRC')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('into');
    this.appendValueInput('COUNT')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('blocks, each');
    this.appendValueInput('WIDTH')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('bytes');
    this.appendValueInput('TARGET')
      .setCheck(null)
      .appendField('write to');
    this.appendDummyInput()
      .appendField('[]');
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(20);
    this.setTooltip('加速均匀划分三：当输入已是满足目标长度的 Uint8Array 时，优先走 SHA-256 条件快路；4 字节路径完全展开，64 字节路径零拷贝切片，其余情况安全回退。');
    this.setHelpUrl('');
  }
};

// 加速均匀划分块四：快路优先 + 校验外提 + 编译期特化
Blockly.Blocks['crypto_partition_to_array_fast4'] = {
  init: function() {
    this.appendDummyInput()
      .appendField('fast partition IV');
    this.appendValueInput('SRC')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('into');
    this.appendValueInput('COUNT')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('blocks, each');
    this.appendValueInput('WIDTH')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('bytes');
    this.appendValueInput('TARGET')
      .setCheck(null)
      .appendField('write to');
    this.appendDummyInput()
      .appendField('[]');
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(20);
    this.setTooltip('加速均匀划分四：默认先走 Uint8Array 精确长度快路；失败后回退兼容归一化流程。支持 number/bigint/string/array/Uint8Array，保留通用语义。');
    this.setHelpUrl('');
  }
};

// 加速均匀划分块五：热路径早返回 + 编译期特化
Blockly.Blocks['crypto_partition_to_array_fast5'] = {
  init: function() {
    this.appendDummyInput()
      .appendField('uniformly divide');
    this.appendValueInput('SRC')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('into');
    this.appendValueInput('COUNT')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('blocks, each');
    this.appendValueInput('WIDTH')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('bytes');
    this.appendValueInput('TARGET')
      .setCheck(null)
      .appendField('write to');
    this.appendDummyInput()
      .appendField('[]');
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(20);
    this.setTooltip('加速均匀划分五：优先命中 Uint8Array 精确长度热路径并立即完成划分；对 4 字节与 64 字节常量宽度做编译期特化，其余类型在失败后再进入兼容回退。');
    this.setHelpUrl('');
  }
};

// 加速均匀划分块六：Uint32Array 直读 + 字节序翻转
Blockly.Blocks['crypto_partition_to_array_fast6'] = {
  init: function() {
    this.appendDummyInput()
      .appendField('fast partition VI');
    this.appendValueInput('SRC')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('into');
    this.appendValueInput('COUNT')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('blocks, each');
    this.appendValueInput('WIDTH')
      .setCheck(null);
    this.appendDummyInput()
      .appendField('bytes');
    this.appendValueInput('TARGET')
      .setCheck(null)
      .appendField('write to');
    this.appendDummyInput()
      .appendField('[]');
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(20);
    this.setTooltip('加速均匀划分六：在保持通用接口的前提下，优先为 4 字节分组启用 Uint32Array 对齐快路并做字节序翻转；64 字节分组继续零拷贝切片，其余情况回退兼容路径。');
    this.setHelpUrl('');
  }
};

// 类型转换为整数块：n = int(n)
Blockly.Blocks['crypto_convert_to_int'] = {
  init: function() {
    this.appendDummyInput()
      .appendField('convert to int');
    this.appendValueInput('VAR')
      .setCheck(null)
      .appendField('value');
    this.setInputsInline(true);
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(160);
    this.setTooltip('将变量转换为整数类型，结果赋值给自身');
    this.setHelpUrl('');
  }
};

// 2026-06-20: 新增 SHA-256 8x32 字数组转 hex 桥接块，供用户按需拼接哈希输出接口。
Blockly.Blocks['crypto_words_to_hex_8x32'] = {
  init: function() {
    this.appendValueInput('WORDS')
      .setCheck(null)
      .appendField('8x32 words to HEX');
    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour(160);
    this.setTooltip('将 8 个 32-bit words 组成的数组转换为 64 个十六进制字符');
    this.setHelpUrl('');
  }
};

// 2026-06-20: 新增整数转固定长度 hex 桥接块，服务 ECC 坐标与 ZA 编码。
Blockly.Blocks['crypto_int_to_hex_fixed'] = {
  init: function() {
    this.appendValueInput('VALUE')
      .setCheck(null)
      .appendField('int to HEX');
    this.appendValueInput('WIDTH')
      .setCheck(null)
      .appendField('byte width');
    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour(160);
    this.setTooltip('将整数编码为固定字节长度的十六进制字符串');
    this.setHelpUrl('');
  }
};

// 2026-06-20: 新增 hex 转整数桥接块，服务哈希输出到 ECC/SM2 大整数输入。
Blockly.Blocks['crypto_hex_to_int'] = {
  init: function() {
    this.appendValueInput('HEX')
      .setCheck(null)
      .appendField('HEX to int');
    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour(160);
    this.setTooltip('将十六进制字符串转换为整数');
    this.setHelpUrl('');
  }
};

// 2026-06-20: 新增点取 X 坐标块，服务 ECDH/SM2 中间值提取。
Blockly.Blocks['crypto_point_get_x'] = {
  init: function() {
    this.appendValueInput('POINT')
      .setCheck(null)
      .appendField('point get X');
    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour(180);
    this.setTooltip('从点对象中提取 x 坐标');
    this.setHelpUrl('');
  }
};

// 2026-06-20: 新增点取 Y 坐标块，服务 ECDH/SM2 中间值提取。
Blockly.Blocks['crypto_point_get_y'] = {
  init: function() {
    this.appendValueInput('POINT')
      .setCheck(null)
      .appendField('point get Y');
    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour(180);
    this.setTooltip('从点对象中提取 y 坐标');
    this.setHelpUrl('');
  }
};

// 2026-06-20: 新增点在曲线上判断块，服务公钥合法性校验。
Blockly.Blocks['crypto_point_is_on_curve'] = {
  init: function() {
    this.appendValueInput('POINT')
      .setCheck(null)
      .appendField('point on curve');
    this.appendValueInput('CURVE')
      .setCheck(null)
      .appendField('curve');
    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour(180);
    this.setTooltip('判断点是否满足当前曲线方程');
    this.setHelpUrl('');
  }
};

// 2026-06-20: 新增无穷远点判断块，服务 ECC 边界处理。
Blockly.Blocks['crypto_point_is_infinity'] = {
  init: function() {
    this.appendValueInput('POINT')
      .setCheck(null)
      .appendField('point at infinity');
    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour(180);
    this.setTooltip('判断点是否为无穷远点');
    this.setHelpUrl('');
  }
};

// 2026-06-20: 新增模 n 归一化块，服务签名中间量取模。
Blockly.Blocks['crypto_mod_n_normalize'] = {
  init: function() {
    this.appendValueInput('VALUE')
      .setCheck(null)
      .appendField('mod n normalize');
    this.appendValueInput('MOD')
      .setCheck(null)
      .appendField('modulus');
    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour(160);
    this.setTooltip('计算 value mod n，并归一化到 [0, n-1]');
    this.setHelpUrl('');
  }
};

// 2026-06-20: 新增哈希 hex 映射到模 n 整数块，服务 SM2 中 e 的构造。
Blockly.Blocks['crypto_hash_hex_to_int_mod_n'] = {
  init: function() {
    this.appendValueInput('HASH')
      .setCheck(null)
      .appendField('hash HEX to mod n int');
    this.appendValueInput('MOD')
      .setCheck(null)
      .appendField('modulus');
    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour(160);
    this.setTooltip('将哈希十六进制字符串转成整数后再对 n 归一化');
    this.setHelpUrl('');
  }
};

// 2026-06-20: 新增 SM2 ZA 构造块，统一封装 ZA 摘要计算逻辑。
Blockly.Blocks['crypto_sm2_za_build'] = {
  init: function() {
    this.appendValueInput('ID')
      .setCheck(null)
      .appendField('SM2_ZA');
    this.appendValueInput('CURVE')
      .setCheck(null)
      .appendField('curve');
    this.appendValueInput('PUBKEY')
      .setCheck(null)
      .appendField('public key');
    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour(160);
    this.setTooltip('根据 ID、曲线参数与公钥点计算 ZA 十六进制摘要');
    this.setHelpUrl('');
  }
};

// 2026-06-20: 新增 HEX 拼接块，供哈希输入与协议字段连接使用。
Blockly.Blocks['crypto_hex_concat'] = {
  init: function() {
    this.appendValueInput('LEFT')
      .setCheck(null)
      .appendField('HEX concat');
    this.appendValueInput('RIGHT')
      .setCheck(null)
      .appendField('+');
    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour(160);
    this.setTooltip('将两个十六进制片段直接拼接，可嵌套使用');
    this.setHelpUrl('');
  }
};

// 2026-06-21: 新增多输入 HEX 拼接算子的 mutator 容器块，供用户按需增减拼接片段。
Blockly.Blocks['crypto_hex_concat_many_container'] = {
  init: function() {
    this.appendDummyInput()
      .appendField('configure HEX concat');
    this.appendStatementInput('STACK');
    this.setColour(160);
    this.setTooltip('配置多输入 HEX 拼接算子的片段数量');
    this.setHelpUrl('');
    this.contextMenu = false;
  }
};

// 2026-06-21: 新增多输入 HEX 拼接算子的 mutator 片段块，对应一个可拼接输入槽。
Blockly.Blocks['crypto_hex_concat_many_item'] = {
  init: function() {
    this.appendDummyInput()
      .appendField('concat item');
    this.setPreviousStatement(true, null);
    this.setNextStatement(true, null);
    this.setColour(160);
    this.setTooltip('为多输入 HEX 拼接算子增加一个输入槽');
    this.setHelpUrl('');
    this.contextMenu = false;
  }
};

// 2026-06-21: 新增多输入 HEX 拼接算子，供用户按自定义顺序与数量拼接协议字段。
const cryptoHexConcatManyMutatorMixin = {
  itemCount_: 2,

  mutationToDom: function() {
    let container;
    if (typeof Blockly.utils.xml.createElement === 'function') {
      container = Blockly.utils.xml.createElement('mutation');
    } else if (typeof document !== 'undefined') {
      container = document.createElement('mutation');
    } else {
      container = {tagName: 'mutation'};
    }
    if (container.setAttribute) {
      container.setAttribute('items', String(this.itemCount_));
    }
    return container;
  },

  domToMutation: function(xmlElement) {
    const value = Number(xmlElement && xmlElement.getAttribute ? xmlElement.getAttribute('items') : 2);
    this.itemCount_ = Math.max(2, Number.isFinite(value) ? value : 2);
    this.updateShape_();
  },

  saveExtraState: function() {
    return {itemCount: this.itemCount_};
  },

  loadExtraState: function(state) {
    const value = Number(state && state.itemCount);
    this.itemCount_ = Math.max(2, Number.isFinite(value) ? value : 2);
    this.updateShape_();
  },

  decompose: function(workspace) {
    const containerBlock = workspace.newBlock('crypto_hex_concat_many_container');
    if (typeof containerBlock.initSvg === 'function') {
      containerBlock.initSvg();
    }
    let connection = containerBlock.getInput('STACK').connection;
    for (let i = 0; i < this.itemCount_; i++) {
      const itemBlock = workspace.newBlock('crypto_hex_concat_many_item');
      if (typeof itemBlock.initSvg === 'function') {
        itemBlock.initSvg();
      }
      connection.connect(itemBlock.previousConnection);
      connection = itemBlock.nextConnection;
    }
    return containerBlock;
  },

  compose: function(containerBlock) {
    let itemBlock = containerBlock.getInputTargetBlock('STACK');
    const connections = [];
    while (itemBlock) {
      connections.push(itemBlock.valueConnection_ || null);
      itemBlock = itemBlock.nextConnection && itemBlock.nextConnection.targetBlock();
    }
    for (let i = 0; i < this.itemCount_; i++) {
      const input = this.getInput(`ADD${i}`);
      const targetConnection = input && input.connection ? input.connection.targetConnection : null;
      if (targetConnection && !connections.includes(targetConnection)) {
        targetConnection.disconnect();
      }
    }
    this.itemCount_ = Math.max(2, connections.length);
    this.updateShape_();
    for (let i = 0; i < this.itemCount_; i++) {
      this.reconnectChild_(connections[i], `ADD${i}`);
    }
  },

  saveConnections: function(containerBlock) {
    let itemBlock = containerBlock.getInputTargetBlock('STACK');
    let index = 0;
    while (itemBlock) {
      const input = this.getInput(`ADD${index}`);
      itemBlock.valueConnection_ = input && input.connection ? input.connection.targetConnection : null;
      index += 1;
      itemBlock = itemBlock.nextConnection && itemBlock.nextConnection.targetBlock();
    }
  },

  reconnectChild_: function(connection, inputName) {
    if (!connection) {
      return;
    }
    const input = this.getInput(inputName);
    if (input && input.connection && !input.connection.targetConnection) {
      input.connection.connect(connection);
    }
  },

  updateShape_: function() {
    if (this.getInput('EMPTY')) {
      this.removeInput('EMPTY');
    }
    let index = 0;
    while (this.getInput(`ADD${index}`)) {
      if (index < this.itemCount_) {
        index += 1;
      } else {
        this.removeInput(`ADD${index}`);
      }
    }
    for (let i = 0; i < this.itemCount_; i++) {
      if (!this.getInput(`ADD${i}`)) {
        const input = this.appendValueInput(`ADD${i}`)
          .setCheck(null);
        if (i === 0) {
          input.appendField('HEX concat many');
        } else {
          input.appendField('+');
        }
      }
    }
    this.setInputsInline(true);
  }
};

Blockly.Blocks['crypto_hex_concat_many'] = {
  ...cryptoHexConcatManyMutatorMixin,
  init: function() {
    this.itemCount_ = 2;
    this.setOutput(true, null);
    this.setColour(160);
    this.setTooltip('2026-06-21 新增：通用多输入 HEX 拼接算子，可通过小齿轮配置片段数量并按顺序拼接');
    this.setHelpUrl('');
    this.updateShape_();
    this.setMutator(new Blockly.icons.MutatorIcon(['crypto_hex_concat_many_item'], this));
  }
};

// 2026-06-20: 新增随机标量块，服务 ECDH 私钥与 SM2 临时随机数。
Blockly.Blocks['crypto_random_scalar_mod_n'] = {
  init: function() {
    this.appendValueInput('MOD')
      .setCheck(null)
      .appendField('random scalar mod');
    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour(160);
    this.setTooltip('生成区间 [1, n-1] 内的随机标量');
    this.setHelpUrl('');
  }
};

// 2026-06-20: 新增 ECDH 公钥生成块，直接由私钥与曲线返回公钥点。
Blockly.Blocks['crypto_ecdh_public_key'] = {
  init: function() {
    this.appendValueInput('PRIVATE')
      .setCheck(null)
      .appendField('ECDH public key');
    this.appendValueInput('CURVE')
      .setCheck(null)
      .appendField('curve');
    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour(200);
    this.setTooltip('根据私钥与曲线基点生成 ECDH 公钥点');
    this.setHelpUrl('');
  }
};

// 2026-06-20: 新增 ECDH 共享密钥块，输出共享点坐标经 SHA-256 归约后的 hex。
Blockly.Blocks['crypto_ecdh_shared_key'] = {
  init: function() {
    this.appendValueInput('PRIVATE')
      .setCheck(null)
      .appendField('ECDH shared key');
    this.appendValueInput('PEER')
      .setCheck(null)
      .appendField('peer public key');
    this.appendValueInput('CURVE')
      .setCheck(null)
      .appendField('curve');
    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour(200);
    this.setTooltip('根据私钥与对方公钥生成共享密钥 hex');
    this.setHelpUrl('');
  }
};

// 2026-06-20: 新增 SM2 签名块，输出包含 r/s 的签名对象。
Blockly.Blocks['crypto_sm2_sign'] = {
  init: function() {
    this.appendValueInput('MSG')
      .setCheck(null)
      .appendField('SM2 sign message HEX');
    this.appendValueInput('ID')
      .setCheck(null)
      .appendField('ID');
    this.appendValueInput('PRIVATE')
      .setCheck(null)
      .appendField('private key');
    this.appendValueInput('CURVE')
      .setCheck(null)
      .appendField('curve');
    this.appendValueInput('K')
      .setCheck(null)
      .appendField('random k');
    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour(200);
    this.setTooltip('执行 SM2 签名，返回包含 r/s 与十六进制表示的对象');
    this.setHelpUrl('');
  }
};

// 2026-06-20: 新增 SM2 验签块，返回布尔结果。
Blockly.Blocks['crypto_sm2_verify'] = {
  init: function() {
    this.appendValueInput('MSG')
      .setCheck(null)
      .appendField('SM2 verify message HEX');
    this.appendValueInput('ID')
      .setCheck(null)
      .appendField('ID');
    this.appendValueInput('PUBKEY')
      .setCheck(null)
      .appendField('public key');
    this.appendValueInput('CURVE')
      .setCheck(null)
      .appendField('curve');
    this.appendValueInput('SIGNATURE')
      .setCheck(null)
      .appendField('signature');
    this.setInputsInline(true);
    this.setOutput(true, null);
    this.setColour(200);
    this.setTooltip('执行 SM2 验签，返回是否通过');
    this.setHelpUrl('');
  }
};
