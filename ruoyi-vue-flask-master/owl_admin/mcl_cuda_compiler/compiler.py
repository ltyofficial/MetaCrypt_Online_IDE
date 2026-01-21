# -*- coding: utf-8 -*-
"""
MCL AST 到 CUDA 编译器

这是 MCL 编译器的核心模块，负责将 MCL AST 编译为可执行的 CUDA 代码。

编译流程:
1. 接收 MCL AST (MCLProgram)
2. 使用 NumbaCodeGenerator 生成 Numba Python 代码
3. 使用 exec() 动态编译为 CUDA 内核

设计原则:
- 无预定义内核：所有内核都从用户 AST 动态生成
- 支持任意用户算法
- CTR 模式并行化
"""

from typing import Optional, Dict, List, Callable, Tuple

from .ast_nodes import (
    MCLProgram, MCLFunctionDef, MCLNode, MCLValue,
    MCLBinaryOp, MCLUnaryOp, MCLAssignment, MCLForLoop,
    MCLIfStmt, MCLReturn, MCLOpType, MCLSboxLookup,
    MCLFunctionCall, MCLArrayAccess
)
from .mcl_pseudo_parser import parse_mcl_pseudo


class CompilationError(Exception):
    """编译错误异常"""
    pass


class MCLCudaCompiler:
    """
    MCL CUDA 编译器
    
    将 MCL AST 编译为 Numba CUDA 内核。
    不包含任何预定义内核，所有代码都从 AST 动态生成。
    """
    
    def __init__(self, block_size: int = 256, debug: bool = False):
        """
        初始化编译器
        
        参数:
            block_size: CUDA 线程块大小
            debug: 是否启用调试模式
        """
        self.block_size = block_size
        self.debug = debug
        self._indent_level = 0
    
    def compile(self, program: MCLProgram) -> Tuple[str, str]:
        """
        编译 MCL 程序
        
        参数:
            program: MCL AST 程序
            
        返回:
            (设备函数代码, 主函数名)
        """
        code_parts = []
        main_func_name = program.main_function or 'generate'
        
        # 生成设备函数
        for func in program.functions:
            func_code = self._compile_function(func)
            code_parts.append(func_code)
        
        return '\n\n'.join(code_parts), main_func_name
    
    def compile_from_code(self, mcl_code: str, main_func: str = 'generate') -> Tuple[str, str]:
        """
        从 MCL 伪代码编译
        
        参数:
            mcl_code: MCL 伪代码
            main_func: 主函数名
            
        返回:
            (设备函数代码, 主函数名)
        """
        program = parse_mcl_pseudo(mcl_code, main_func)
        return self.compile(program)
    
    def _compile_function(self, func: MCLFunctionDef) -> str:
        """编译单个函数"""
        lines = []
        
        # 函数装饰器
        lines.append('@cuda.jit(device=True)')
        
        # 函数签名
        params = ', '.join(func.params) if func.params else ''
        lines.append(f'def {func.name}({params}):')
        
        self._indent_level = 1
        
        # 函数体
        if func.body:
            for node in func.body:
                stmt_code = self._compile_node(node)
                if stmt_code:
                    lines.append(self._indent(stmt_code))
        else:
            lines.append(self._indent('pass'))
        
        self._indent_level = 0
        return '\n'.join(lines)
    
    def _compile_node(self, node: MCLNode) -> str:
        """编译 AST 节点"""
        if isinstance(node, MCLAssignment):
            return self._compile_assignment(node)
        elif isinstance(node, MCLBinaryOp):
            return self._compile_binary_op(node)
        elif isinstance(node, MCLUnaryOp):
            return self._compile_unary_op(node)
        elif isinstance(node, MCLValue):
            return self._compile_value(node)
        elif isinstance(node, MCLForLoop):
            return self._compile_for_loop(node)
        elif isinstance(node, MCLIfStmt):
            return self._compile_if_stmt(node)
        elif isinstance(node, MCLReturn):
            return self._compile_return(node)
        elif isinstance(node, MCLSboxLookup):
            return self._compile_sbox_lookup(node)
        elif isinstance(node, MCLFunctionCall):
            return self._compile_function_call(node)
        elif isinstance(node, MCLArrayAccess):
            return self._compile_array_access(node)
        
        return ''
    
    def _compile_assignment(self, node: MCLAssignment) -> str:
        """编译赋值语句"""
        target = self._compile_node(node.target)
        value = self._compile_node(node.value)
        return f'{target} = uint32({value})'
    
    def _compile_binary_op(self, node: MCLBinaryOp) -> str:
        """编译二元操作"""
        left = self._compile_node(node.left)
        right = self._compile_node(node.right)
        
        op_map = {
            MCLOpType.XOR: '^',
            MCLOpType.AND: '&',
            MCLOpType.OR: '|',
            MCLOpType.ADD: '+',
            MCLOpType.SUB: '-',
            MCLOpType.SHL: '<<',
            MCLOpType.SHR: '>>',
        }
        
        op_str = op_map.get(node.op, '^')
        
        # 对于加法操作，需要取模保证32位
        if node.op == MCLOpType.ADD:
            return f'uint32(({left} {op_str} {right}) & 0xFFFFFFFF)'
        
        return f'({left} {op_str} {right})'
    
    def _compile_unary_op(self, node: MCLUnaryOp) -> str:
        """编译一元操作"""
        operand = self._compile_node(node.operand)
        
        if node.op == MCLOpType.NOT:
            return f'uint32(~{operand} & 0xFFFFFFFF)'
        elif node.op == MCLOpType.ROTL:
            n = node.shift_amount or 1
            return f'uint32((({operand} << {n}) | ({operand} >> {32 - n})) & 0xFFFFFFFF)'
        elif node.op == MCLOpType.ROTR:
            n = node.shift_amount or 1
            return f'uint32((({operand} >> {n}) | ({operand} << {32 - n})) & 0xFFFFFFFF)'
        
        return operand
    
    def _compile_value(self, node: MCLValue) -> str:
        """编译值节点"""
        if node.is_const:
            # 整数常量
            if isinstance(node.const_value, int):
                return f'uint32({hex(node.const_value)})'
            return str(node.const_value)
        return node.name
    
    def _compile_for_loop(self, node: MCLForLoop) -> str:
        """编译 for 循环"""
        lines = []
        lines.append(f'for {node.var} in range({node.start}, {node.end}):')
        
        old_indent = self._indent_level
        self._indent_level += 1
        
        if node.body:
            for stmt in node.body:
                stmt_code = self._compile_node(stmt)
                if stmt_code:
                    lines.append(self._indent(stmt_code))
        else:
            lines.append(self._indent('pass'))
        
        self._indent_level = old_indent
        return '\n'.join(lines)
    
    def _compile_if_stmt(self, node: MCLIfStmt) -> str:
        """编译 if 语句"""
        lines = []
        condition = self._compile_node(node.condition)
        lines.append(f'if {condition}:')
        
        old_indent = self._indent_level
        self._indent_level += 1
        
        # then 分支
        if node.then_body:
            for stmt in node.then_body:
                stmt_code = self._compile_node(stmt)
                if stmt_code:
                    lines.append(self._indent(stmt_code))
        else:
            lines.append(self._indent('pass'))
        
        # else 分支
        if node.else_body:
            self._indent_level = old_indent
            lines.append(self._indent('else:'))
            self._indent_level += 1
            for stmt in node.else_body:
                stmt_code = self._compile_node(stmt)
                if stmt_code:
                    lines.append(self._indent(stmt_code))
        
        self._indent_level = old_indent
        return '\n'.join(lines)
    
    def _compile_return(self, node: MCLReturn) -> str:
        """编译 return 语句"""
        value = self._compile_node(node.value)
        return f'return uint32({value})'
    
    def _compile_sbox_lookup(self, node: MCLSboxLookup) -> str:
        """编译 S盒查表"""
        index = self._compile_node(node.index)
        return f'{node.sbox_name}[{index}]'
    
    def _compile_function_call(self, node: MCLFunctionCall) -> str:
        """编译函数调用"""
        args = ', '.join(self._compile_node(a) for a in node.args)
        return f'{node.name}({args})'
    
    def _compile_array_access(self, node: MCLArrayAccess) -> str:
        """编译数组访问"""
        index = self._compile_node(node.index)
        return f'{node.array}[{index}]'
    
    def _indent(self, code: str) -> str:
        """添加缩进"""
        indent = '    ' * self._indent_level
        lines = code.split('\n')
        return '\n'.join(indent + line if line else line for line in lines)


def compile_to_cuda(mcl_code: str, main_func: str = 'generate') -> Tuple[str, str]:
    """
    便捷函数: 将 MCL 伪代码编译为 CUDA 设备函数代码
    
    参数:
        mcl_code: MCL 伪代码
        main_func: 主函数名
        
    返回:
        (设备函数代码, 主函数名)
    """
    compiler = MCLCudaCompiler()
    return compiler.compile_from_code(mcl_code, main_func)
