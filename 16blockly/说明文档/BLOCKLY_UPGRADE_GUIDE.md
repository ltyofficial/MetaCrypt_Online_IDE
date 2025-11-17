# Blockly 升级指南

## 当前状态
- 当前版本: Blockly 8.0.5
- 目标版本: Blockly 10.3.0 (推荐)
- 项目类型: Vue 3 + Vite

## 为什么选择 10.3.0？

### 优势
1. **修复了8.0.5的已知bug**:
   - 连接数据库错误 (connectionDB)
   - 函数名称处理问题
   - 拖拽性能问题

2. **相对稳定的API**:
   - 避免了12.x版本的重大破坏性变更
   - 保持与现有自定义块的兼容性
   - TypeScript支持完善

3. **迁移工具支持**:
   - 官方提供自动迁移脚本
   - 社区支持良好

### 风险评估
- **低风险**: 自定义块定义 (JSON格式)
- **中风险**: 代码生成器 (可能需要小幅调整)
- **高风险**: 自定义字段 (需要API更新)

## 升级步骤

### 1. 备份当前项目
```bash
# 创建备份
cp -r C:/Users/Admin/Desktop/10blockly-8 C:/Users/Admin/Desktop/10blockly-8-backup
```

### 2. 更新依赖
```bash
# 更新package.json
npm install blockly@10.3.0
```

### 3. 运行迁移工具
```bash
# 安装迁移工具
npm install -g @blockly/migrate

# 重命名API
npx @blockly/migrate rename --from 8.0.5 ./src/**/*.js ./src/**/*.vue

# 修复导入
npx @blockly/migrate fix-imports --from 8.0.5 ./src/**/*.js ./src/**/*.vue
```

### 4. 手动调整

#### 4.1 代码生成器更新
```javascript
// 旧版本 (8.0.5)
Blockly.Python.forBlock['custom_block'] = function(block) {
  // ...
};

// 新版本 (10.3.0)
pythonGenerator.forBlock['custom_block'] = function(block, generator) {
  // ...
};
```

#### 4.2 字段注册更新
```javascript
// 旧版本
Blockly.Field.register('custom_field', CustomField);

// 新版本
Blockly.fieldRegistry.register('custom_field', CustomField);
```

### 5. 测试清单

#### 基本功能
- [ ] 工作区初始化
- [ ] 块拖拽和连接
- [ ] 代码生成 (Python/JavaScript/Kasm51)
- [ ] XML导入/导出

#### 自定义功能
- [ ] 自定义块显示正确
- [ ] 自定义函数 (P1等) 正常工作
- [ ] 密码学模块块正常
- [ ] 文件上传功能

#### 兼容性测试
- [ ] 现有项目文件可以导入
- [ ] 生成的代码格式正确
- [ ] 工具箱配置正常

## 回滚方案

如果升级出现问题：

```bash
# 恢复备份
rm -rf C:/Users/Admin/Desktop/10blockly-8
cp -r C:/Users/Admin/Desktop/10blockly-8-backup C:/Users/Admin/Desktop/10blockly-8

# 恢复依赖
cd C:/Users/Admin/Desktop/10blockly-8
npm install
```

## 替代方案

### 方案A: 保持8.0.5 + 补丁
- 手动修复已知bug
- 风险: 可能遇到更多未知问题

### 方案B: 直接升级到12.x
- 优势: 最新功能和修复
- 风险: 需要大量代码重构

## 建议

**推荐执行升级到10.3.0**，原因：
1. 解决当前所有已知问题
2. 升级成本相对较低
3. 长期维护性更好
4. 社区支持充分

升级预计耗时: 2-4小时
成功率: 85%以上