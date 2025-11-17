# Blockly Vue 3 应用 (v8.0.5版本)

这是一个将 Google Blockly 8.0.5版本集成到 Vue 3 中的可视化编程应用。

## 特性

- 使用 Vue 3 Composition API
- 集成 Google Blockly 8.0.5版本
- !!!!!! vite/6.2.2 win32-x64 node-v18.20.4  !!!!!!!!!
- 支持 Python 代码生成
- 导入/导出 XML 格式的 Blockly 工作区
- 响应式设计

## 安装

```bash
# 安装依赖
npm install
```

## 运行开发服务器

```bash
npm run dev
```

服务器默认运行在 http://localhost:3001

## 构建生产版本

```bash
npm run build
```

## 项目结构

- `src/components/BlocklyEditor.vue` - Blockly 编辑器组件
- `src/blockly-python-custom.js` - 自定义 Python 代码生成器配置
- `src/App.vue` - 主应用组件
- `src/main.js` - 应用入口文件

## Blockly 8.0.5版本特性说明

在Blockly 8.0.5版本中，Python代码生成器通过`Blockly.Python`全局对象提供，而不是通过ES模块导入的`pythonGenerator`。这个版本与最新版本有以下主要区别：

1. 代码生成器API使用`Blockly.Python.workspaceToCode`
2. XML处理使用`Blockly.Xml`而非`Blockly.utils.xml`
3. 更简单的主题定义接口

## 自定义 Blockly

要添加自定义块或修改工具箱，请编辑 `BlocklyEditor.vue` 中的 toolbox 配置。

## 许可证

MIT 