# -*- coding: utf-8 -*-
"""
Python 代码解析器

将 Blockly 生成的 Python 代码解析为 MCL AST。
这是 MCL CUDA 编译器的前端。

解析策略：
1. 使用 Python ast 模块解析源代码
2. 识别密码学操作模式（如循环左移、异或等）
3. 构建 MCL AST

支持的模式：
- 赋值语句: x = a ^ b
- 循环左移: x = ((a << n) | (a >> (32 - n))) & 0xFFFFFFFF
- S盒查表: x = sbox[i]
- 循环: for i in range(n)
- 条件: if j < 16
"""

import ast
import re
from typing import List, Optional, Dict, Any, Tuple
from .ast_nodes import (
    MCLNode, MCLValue, MCLBinaryOp, MCLUnaryOp, MCLTernaryOp,
    MCLAssignment, MCLSboxLookup, MCLForLoop, MCLIfStmt,
    MCLFunctionDef, MCLFunctionCall, MCLReturn, MCLArrayAccess,
    MCLArrayDef, MCLProgram, MCLOpType
)


class MCLPatternMatcher:
    """识别密码学操作模式"""
    
    @staticmethod
    def is_rotl_pattern(node: ast.BinOp) -> Optional[Tuple[str, int]]:
        """
        识别循环左移模式:
        ((x << n) | (x >> (32 - n))) & 0xFFFFFFFF
        
        返回 (变量名, 移位量) 或 None
        """
        # 检查是否是 & 0xFFFFFFFF
        if not isinstance(node.op, ast.BitAnd):
            return None
        
        # 左边应该是 (x << n) | (x >> (32-n))
        left = node.left
        if not isinstance(left, ast.BinOp) or not isinstance(left.op, ast.BitOr):
            return None
        
        # 解析 (x << n) | (x >> (32-n))
        shl_part = left.left
        shr_part = left.right
        
        if not isinstance(shl_part, ast.BinOp) or not isinstance(shl_part.op, ast.LShift):
            return None
        if not isinstance(shr_part, ast.BinOp) or not isinstance(shr_part.op, ast.RShift):
            return None
        
        # 获取变量名和移位量
        var_name = None
        shift_amount = None
        
        if isinstance(shl_part.left, ast.Name):
            var_name = shl_part.left.id
        if isinstance(shl_part.right, ast.Constant):
            shift_amount = shl_part.right.value
        
        if var_name and shift_amount:
            return (var_name, shift_amount)
        return None
    
    @staticmethod
    def is_rotl_xor_pattern(node: ast.BinOp) -> Optional[Tuple[str, int]]:
        """
        识别 x ^ ROTL(x, n) 模式
        """
        if not isinstance(node.op, ast.BitXor):
            return None
        
        # 左边是 x，右边是 ROTL(x, n)
        if isinstance(node.left, ast.Name) and isinstance(node.right, ast.BinOp):
            rotl_result = MCLPatternMatcher.is_rotl_pattern(node.right)
            if rotl_result and rotl_result[0] == node.left.id:
                return rotl_result
        
        return None


class PythonToMCLParser:
    """将 Python 代码解析为 MCL AST"""
    
    def __init__(self):
        self.variables: Dict[str, MCLValue] = {}
        self.arrays: Dict[str, MCLArrayDef] = {}
        self.functions: Dict[str, MCLFunctionDef] = {}
        self.current_function: Optional[str] = None
    
    def parse(self, python_code: str, main_func: str = 'generate') -> MCLProgram:
        """解析 Python 代码，返回 MCL 程序"""
        tree = ast.parse(python_code)
        
        program = MCLProgram(
            name='user_algorithm',
            main_function=main_func
        )
        
        # 遍历顶层语句
        for node in tree.body:
            if isinstance(node, ast.FunctionDef):
                func = self._parse_function(node)
                if func:
                    program.functions.append(func)
            elif isinstance(node, ast.Assign):
                # 顶层赋值（可能是 S盒定义）
                array_def = self._try_parse_array_def(node)
                if array_def:
                    program.arrays.append(array_def)
        
        return program
    
    def _parse_function(self, node: ast.FunctionDef) -> Optional[MCLFunctionDef]:
        """解析函数定义"""
        func = MCLFunctionDef(
            name=node.name,
            params=[arg.arg for arg in node.args.args]
        )
        
        self.current_function = node.name
        
        for stmt in node.body:
            mcl_nodes = self._parse_statement(stmt)
            func.body.extend(mcl_nodes)
        
        self.current_function = None
        return func
    
    def _parse_statement(self, node: ast.stmt) -> List[MCLNode]:
        """解析语句"""
        if isinstance(node, ast.Assign):
            return self._parse_assignment(node)
        elif isinstance(node, ast.For):
            return [self._parse_for_loop(node)]
        elif isinstance(node, ast.If):
            return [self._parse_if_stmt(node)]
        elif isinstance(node, ast.Return):
            return [self._parse_return(node)]
        elif isinstance(node, ast.Expr):
            # 表达式语句（如函数调用）
            expr = self._parse_expression(node.value)
            if expr:
                return [expr]
        elif isinstance(node, ast.AugAssign):
            # 增量赋值: x += y
            return self._parse_aug_assign(node)
        
        return []
    
    def _parse_assignment(self, node: ast.Assign) -> List[MCLNode]:
        """解析赋值语句"""
        if len(node.targets) != 1:
            return []
        
        target = node.targets[0]
        if isinstance(target, ast.Name):
            target_var = MCLValue(name=target.id)
        elif isinstance(target, ast.Subscript):
            # 数组赋值
            target_var = self._parse_subscript_target(target)
        else:
            return []
        
        value = self._parse_expression(node.value)
        if value:
            return [MCLAssignment(target=target_var, value=value)]
        return []
    
    def _parse_aug_assign(self, node: ast.AugAssign) -> List[MCLNode]:
        """解析增量赋值: x ^= y, x &= y 等"""
        if not isinstance(node.target, ast.Name):
            return []
        
        target = MCLValue(name=node.target.id)
        right = self._parse_expression(node.value)
        
        op_map = {
            ast.BitXor: MCLOpType.XOR,
            ast.BitAnd: MCLOpType.AND,
            ast.BitOr: MCLOpType.OR,
            ast.Add: MCLOpType.ADD,
            ast.Sub: MCLOpType.SUB,
        }
        
        op_type = op_map.get(type(node.op))
        if op_type and right:
            binary_op = MCLBinaryOp(
                op=op_type,
                left=target,
                right=right,
                result=target
            )
            return [MCLAssignment(target=target, value=binary_op)]
        return []
    
    def _parse_expression(self, node: ast.expr) -> Optional[MCLNode]:
        """解析表达式"""
        if isinstance(node, ast.BinOp):
            return self._parse_binary_op(node)
        elif isinstance(node, ast.UnaryOp):
            return self._parse_unary_op(node)
        elif isinstance(node, ast.Name):
            return MCLValue(name=node.id)
        elif isinstance(node, ast.Constant):
            return MCLValue(name=f"const_{node.value}", is_const=True, const_value=node.value)
        elif isinstance(node, ast.Subscript):
            return self._parse_subscript(node)
        elif isinstance(node, ast.Call):
            return self._parse_call(node)
        
        return None
    
    def _parse_binary_op(self, node: ast.BinOp) -> Optional[MCLNode]:
        """解析二元操作"""
        # 首先检查是否是特殊模式（如循环左移）
        rotl_result = MCLPatternMatcher.is_rotl_pattern(node)
        if rotl_result:
            var_name, shift_amount = rotl_result
            return MCLUnaryOp(
                op=MCLOpType.ROTL,
                operand=MCLValue(name=var_name),
                shift_amount=shift_amount
            )
        
        # 检查是否是 x ^ ROTL(x, n) 模式
        rotl_xor_result = MCLPatternMatcher.is_rotl_xor_pattern(node)
        if rotl_xor_result:
            var_name, shift_amount = rotl_xor_result
            return MCLUnaryOp(
                op=MCLOpType.ROTL_XOR,
                operand=MCLValue(name=var_name),
                shift_amount=shift_amount
            )
        
        # 普通二元操作
        op_map = {
            ast.BitXor: MCLOpType.XOR,
            ast.BitAnd: MCLOpType.AND,
            ast.BitOr: MCLOpType.OR,
            ast.Add: MCLOpType.ADD,
            ast.Sub: MCLOpType.SUB,
            ast.LShift: MCLOpType.SHL,
            ast.RShift: MCLOpType.SHR,
        }
        
        op_type = op_map.get(type(node.op))
        if op_type:
            left = self._parse_expression(node.left)
            right = self._parse_expression(node.right)
            if left and right:
                return MCLBinaryOp(op=op_type, left=left, right=right)
        
        return None
    
    def _parse_unary_op(self, node: ast.UnaryOp) -> Optional[MCLNode]:
        """解析一元操作"""
        if isinstance(node.op, ast.Invert):  # ~x
            operand = self._parse_expression(node.operand)
            if operand:
                return MCLUnaryOp(op=MCLOpType.NOT, operand=operand)
        return None
    
    def _parse_subscript(self, node: ast.Subscript) -> Optional[MCLNode]:
        """解析下标访问（如 sbox[x]）"""
        if isinstance(node.value, ast.Name):
            array_name = node.value.id
            index = self._parse_expression(node.slice)
            if index:
                # 检查是否是 S盒访问
                if 'sbox' in array_name.lower() or 's_box' in array_name.lower():
                    return MCLSboxLookup(sbox_name=array_name, index=index)
                else:
                    return MCLArrayAccess(array=array_name, index=index)
        return None
    
    def _parse_subscript_target(self, node: ast.Subscript) -> MCLValue:
        """解析下标赋值目标"""
        if isinstance(node.value, ast.Name):
            return MCLValue(name=f"{node.value.id}_elem")
        return MCLValue(name="unknown")
    
    def _parse_call(self, node: ast.Call) -> Optional[MCLNode]:
        """解析函数调用"""
        if isinstance(node.func, ast.Name):
            func_name = node.func.id
            args = [self._parse_expression(arg) for arg in node.args]
            args = [a for a in args if a is not None]
            
            # 检查是否是内置函数
            if func_name == 'range':
                return None  # range 在 for 循环中处理
            
            return MCLFunctionCall(name=func_name, args=args)
        
        return None
    
    def _parse_for_loop(self, node: ast.For) -> MCLForLoop:
        """解析 for 循环"""
        var = node.target.id if isinstance(node.target, ast.Name) else 'i'
        
        start, end = 0, 0
        if isinstance(node.iter, ast.Call) and isinstance(node.iter.func, ast.Name):
            if node.iter.func.id == 'range':
                args = node.iter.args
                if len(args) == 1:
                    if isinstance(args[0], ast.Constant):
                        end = args[0].value
                elif len(args) >= 2:
                    if isinstance(args[0], ast.Constant):
                        start = args[0].value
                    if isinstance(args[1], ast.Constant):
                        end = args[1].value
        
        loop = MCLForLoop(var=var, start=start, end=end)
        
        for stmt in node.body:
            loop.body.extend(self._parse_statement(stmt))
        
        return loop
    
    def _parse_if_stmt(self, node: ast.If) -> MCLIfStmt:
        """解析 if 语句"""
        condition = self._parse_expression(node.test)
        
        if_stmt = MCLIfStmt(condition=condition)
        
        for stmt in node.body:
            if_stmt.then_body.extend(self._parse_statement(stmt))
        
        for stmt in node.orelse:
            if_stmt.else_body.extend(self._parse_statement(stmt))
        
        return if_stmt
    
    def _parse_return(self, node: ast.Return) -> MCLReturn:
        """解析 return 语句"""
        value = self._parse_expression(node.value) if node.value else MCLValue(name="None", is_const=True)
        return MCLReturn(value=value)
    
    def _try_parse_array_def(self, node: ast.Assign) -> Optional[MCLArrayDef]:
        """尝试解析数组定义（如 S盒）"""
        if len(node.targets) != 1:
            return None
        
        target = node.targets[0]
        if not isinstance(target, ast.Name):
            return None
        
        name = target.id
        
        # 检查是否是列表字面量
        if isinstance(node.value, ast.List):
            values = []
            for elt in node.value.elts:
                if isinstance(elt, ast.Constant):
                    values.append(elt.value)
                else:
                    return None  # 不是简单常量列表
            
            return MCLArrayDef(name=name, size=len(values), values=values)
        
        return None


def parse_python_to_mcl(python_code: str, main_func: str = 'generate') -> MCLProgram:
    """便捷函数：解析 Python 代码为 MCL 程序"""
    parser = PythonToMCLParser()
    return parser.parse(python_code, main_func)
