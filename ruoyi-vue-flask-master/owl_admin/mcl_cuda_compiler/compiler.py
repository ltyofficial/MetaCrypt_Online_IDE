# -*- coding: utf-8 -*-
"""
MCL CUDA 编译器

将 MCL AST 编译为 CUDA 代码。
这是 MCL CUDA 编译器的核心。

编译流程：
1. 解析 Python 代码 → MCL AST
2. 分析依赖的操作
3. 生成 CUDA device 函数
4. 生成 CTR 模式并行内核

输出：
- CUDA 源代码字符串（可用 Numba 编译）
- 或预编译的 Numba CUDA 内核
"""

from typing import List, Set, Dict, Optional, Callable
import hashlib

from .ast_nodes import (
    MCLNode, MCLValue, MCLBinaryOp, MCLUnaryOp, MCLTernaryOp,
    MCLAssignment, MCLSboxLookup, MCLForLoop, MCLIfStmt,
    MCLFunctionDef, MCLFunctionCall, MCLReturn, MCLArrayAccess,
    MCLArrayDef, MCLProgram, MCLOpType, OP_TO_CUDA_FUNC,
    CUDA_FUNC_TO_PRIMITIVE
)
from .parser import parse_python_to_mcl
from .primitives import get_primitives_for_ops, MCL_CUDA_PRIMITIVES


class MCLCudaCodeGenerator:
    """MCL AST → CUDA 代码生成器"""
    
    def __init__(self):
        self.indent_level = 0
        self.indent_str = "    "
        self.used_ops: Set[str] = set()
        self.local_vars: Set[str] = set()
    
    def generate(self, program: MCLProgram) -> str:
        """生成完整的 CUDA 代码"""
        self.used_ops.clear()
        
        # 首先遍历收集使用的操作
        for func in program.functions:
            self._collect_ops(func)
        
        # 生成代码
        code_parts = []
        
        # 1. 头文件和基本操作
        code_parts.append(get_primitives_for_ops(self.used_ops))
        
        # 2. 数组定义（S盒等）
        for array in program.arrays:
            code_parts.append(self._generate_array_def(array))
        
        # 3. 函数定义
        for func in program.functions:
            code_parts.append(self._generate_function(func))
        
        return "\n".join(code_parts)
    
    def _collect_ops(self, node: MCLNode) -> None:
        """收集使用的操作"""
        if isinstance(node, MCLBinaryOp):
            cuda_func = OP_TO_CUDA_FUNC.get(node.op)
            if cuda_func:
                prim = CUDA_FUNC_TO_PRIMITIVE.get(cuda_func)
                if prim:
                    self.used_ops.add(prim)
            self._collect_ops(node.left)
            self._collect_ops(node.right)
        elif isinstance(node, MCLUnaryOp):
            cuda_func = OP_TO_CUDA_FUNC.get(node.op)
            if cuda_func:
                prim = CUDA_FUNC_TO_PRIMITIVE.get(cuda_func)
                if prim:
                    self.used_ops.add(prim)
            self._collect_ops(node.operand)
        elif isinstance(node, MCLTernaryOp):
            cuda_func = OP_TO_CUDA_FUNC.get(node.op)
            if cuda_func:
                prim = CUDA_FUNC_TO_PRIMITIVE.get(cuda_func)
                if prim:
                    self.used_ops.add(prim)
            self._collect_ops(node.a)
            self._collect_ops(node.b)
            self._collect_ops(node.c)
        elif isinstance(node, MCLAssignment):
            self._collect_ops(node.value)
        elif isinstance(node, MCLSboxLookup):
            self.used_ops.add('sbox')
            self._collect_ops(node.index)
        elif isinstance(node, MCLForLoop):
            for stmt in node.body:
                self._collect_ops(stmt)
        elif isinstance(node, MCLIfStmt):
            if node.condition:
                self._collect_ops(node.condition)
            for stmt in node.then_body:
                self._collect_ops(stmt)
            for stmt in node.else_body:
                self._collect_ops(stmt)
        elif isinstance(node, MCLFunctionDef):
            for stmt in node.body:
                self._collect_ops(stmt)
        elif isinstance(node, MCLFunctionCall):
            for arg in node.args:
                self._collect_ops(arg)
        elif isinstance(node, MCLReturn):
            self._collect_ops(node.value)
    
    def _indent(self) -> str:
        return self.indent_str * self.indent_level
    
    def _generate_array_def(self, array: MCLArrayDef) -> str:
        """生成数组定义"""
        values_str = ", ".join(str(v) for v in array.values)
        return f"__constant__ mcl_u32 {array.name}[{array.size}] = {{{values_str}}};\n"
    
    def _generate_function(self, func: MCLFunctionDef) -> str:
        """生成函数定义"""
        self.local_vars.clear()
        
        # 参数列表
        params = ", ".join(f"mcl_u32 {p}" for p in func.params)
        
        lines = []
        lines.append(f"__device__ {func.return_type} {func.name}({params}) {{")
        
        self.indent_level += 1
        
        # 函数体
        for stmt in func.body:
            lines.append(self._generate_statement(stmt))
        
        self.indent_level -= 1
        lines.append("}")
        
        return "\n".join(lines)
    
    def _generate_statement(self, node: MCLNode) -> str:
        """生成语句"""
        if isinstance(node, MCLAssignment):
            return self._generate_assignment(node)
        elif isinstance(node, MCLForLoop):
            return self._generate_for_loop(node)
        elif isinstance(node, MCLIfStmt):
            return self._generate_if_stmt(node)
        elif isinstance(node, MCLReturn):
            return self._generate_return(node)
        elif isinstance(node, MCLFunctionCall):
            expr = self._generate_expression(node)
            return f"{self._indent()}{expr};"
        
        return f"{self._indent()}// Unknown statement"
    
    def _generate_assignment(self, node: MCLAssignment) -> str:
        """生成赋值语句"""
        target = node.target.name
        value = self._generate_expression(node.value)
        
        # 检查是否需要声明变量
        if target not in self.local_vars:
            self.local_vars.add(target)
            return f"{self._indent()}mcl_u32 {target} = {value};"
        else:
            return f"{self._indent()}{target} = {value};"
    
    def _generate_expression(self, node: MCLNode) -> str:
        """生成表达式"""
        if isinstance(node, MCLValue):
            if node.is_const:
                return str(node.const_value)
            return node.name
        
        elif isinstance(node, MCLBinaryOp):
            return self._generate_binary_op(node)
        
        elif isinstance(node, MCLUnaryOp):
            return self._generate_unary_op(node)
        
        elif isinstance(node, MCLTernaryOp):
            return self._generate_ternary_op(node)
        
        elif isinstance(node, MCLSboxLookup):
            index = self._generate_expression(node.index)
            return f"mcl_sbox_lookup({index}, {node.sbox_name})"
        
        elif isinstance(node, MCLArrayAccess):
            index = self._generate_expression(node.index)
            return f"{node.array}[{index}]"
        
        elif isinstance(node, MCLFunctionCall):
            args = ", ".join(self._generate_expression(a) for a in node.args)
            return f"{node.name}({args})"
        
        return "0"
    
    def _generate_binary_op(self, node: MCLBinaryOp) -> str:
        """生成二元操作"""
        left = self._generate_expression(node.left)
        right = self._generate_expression(node.right)
        
        cuda_func = OP_TO_CUDA_FUNC.get(node.op)
        if cuda_func:
            return f"{cuda_func}({left}, {right})"
        
        # 直接使用操作符
        op_symbols = {
            MCLOpType.XOR: '^',
            MCLOpType.AND: '&',
            MCLOpType.OR: '|',
            MCLOpType.ADD: '+',
            MCLOpType.SUB: '-',
            MCLOpType.SHL: '<<',
            MCLOpType.SHR: '>>',
        }
        
        symbol = op_symbols.get(node.op, '^')
        return f"({left} {symbol} {right})"
    
    def _generate_unary_op(self, node: MCLUnaryOp) -> str:
        """生成一元操作"""
        operand = self._generate_expression(node.operand)
        
        if node.op == MCLOpType.NOT:
            return f"(~{operand})"
        
        cuda_func = OP_TO_CUDA_FUNC.get(node.op)
        if cuda_func:
            if node.shift_amount is not None:
                return f"{cuda_func}({operand}, {node.shift_amount})"
            return f"{cuda_func}({operand})"
        
        return operand
    
    def _generate_ternary_op(self, node: MCLTernaryOp) -> str:
        """生成三元操作"""
        a = self._generate_expression(node.a)
        b = self._generate_expression(node.b)
        c = self._generate_expression(node.c)
        
        cuda_func = OP_TO_CUDA_FUNC.get(node.op)
        if cuda_func:
            return f"{cuda_func}({a}, {b}, {c})"
        
        return f"({a} ^ {b} ^ {c})"
    
    def _generate_for_loop(self, node: MCLForLoop) -> str:
        """生成 for 循环"""
        lines = []
        
        # 使用 #pragma unroll 优化
        if node.end - node.start <= 64:
            lines.append(f"{self._indent()}#pragma unroll")
        
        lines.append(f"{self._indent()}for (int {node.var} = {node.start}; {node.var} < {node.end}; {node.var}++) {{")
        
        self.indent_level += 1
        for stmt in node.body:
            lines.append(self._generate_statement(stmt))
        self.indent_level -= 1
        
        lines.append(f"{self._indent()}}}")
        
        return "\n".join(lines)
    
    def _generate_if_stmt(self, node: MCLIfStmt) -> str:
        """生成 if 语句"""
        lines = []
        
        condition = self._generate_expression(node.condition) if node.condition else "1"
        lines.append(f"{self._indent()}if ({condition}) {{")
        
        self.indent_level += 1
        for stmt in node.then_body:
            lines.append(self._generate_statement(stmt))
        self.indent_level -= 1
        
        if node.else_body:
            lines.append(f"{self._indent()}}} else {{")
            self.indent_level += 1
            for stmt in node.else_body:
                lines.append(self._generate_statement(stmt))
            self.indent_level -= 1
        
        lines.append(f"{self._indent()}}}")
        
        return "\n".join(lines)
    
    def _generate_return(self, node: MCLReturn) -> str:
        """生成 return 语句"""
        value = self._generate_expression(node.value)
        return f"{self._indent()}return {value};"


class MCLCudaCompiler:
    """MCL CUDA 编译器主类"""
    
    def __init__(self):
        self.code_generator = MCLCudaCodeGenerator()
        self._cache: Dict[str, any] = {}
    
    def compile_python(self, python_code: str, main_func: str = 'generate') -> str:
        """编译 Python 代码为 CUDA 代码"""
        # 检查缓存
        cache_key = hashlib.md5(python_code.encode()).hexdigest()
        if cache_key in self._cache:
            return self._cache[cache_key]
        
        # 解析为 MCL AST
        program = parse_python_to_mcl(python_code, main_func)
        
        # 生成 CUDA 代码
        cuda_code = self.code_generator.generate(program)
        
        # 缓存
        self._cache[cache_key] = cuda_code
        
        return cuda_code
    
    def compile_to_numba_kernel(self, python_code: str, main_func: str = 'generate'):
        """编译为 Numba CUDA 内核（直接可执行）"""
        from .runtime import MCLCudaRuntime
        
        cuda_code = self.compile_python(python_code, main_func)
        return MCLCudaRuntime.create_kernel_from_code(cuda_code)
    
    def get_cuda_code(self, python_code: str, main_func: str = 'generate') -> str:
        """获取生成的 CUDA 代码（用于调试）"""
        return self.compile_python(python_code, main_func)


def compile_mcl_to_cuda(python_code: str, main_func: str = 'generate') -> str:
    """便捷函数：编译 Python 代码为 CUDA"""
    compiler = MCLCudaCompiler()
    return compiler.compile_python(python_code, main_func)
