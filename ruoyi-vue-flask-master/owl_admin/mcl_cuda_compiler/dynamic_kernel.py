# -*- coding: utf-8 -*-
"""
动态内核生成器

从 MCL AST 动态生成 Numba CUDA 内核代码。
这是真正的 AST → CUDA 编译过程，不使用任何预定义内核。

核心流程:
1. 解析用户 MCL 伪代码 → MCL AST
2. 遍历 AST 生成 Numba Python 代码字符串
3. 使用 exec() 动态编译为 Numba CUDA 内核
4. 包装为 CTR 模式并行生成器

关键创新:
- 任意用户算法都能获得 GPU 加速
- 无预定义内核，完全由用户代码决定
"""

import hashlib
from typing import Dict, Callable, Optional, List, Set

try:
    from numba import cuda, uint32, uint8
    import numpy as np
    NUMBA_AVAILABLE = cuda.is_available()
except ImportError:
    NUMBA_AVAILABLE = False
    cuda = None
    uint32 = None
    uint8 = None
    np = None

from .ast_nodes import (
    MCLNode, MCLValue, MCLBinaryOp, MCLUnaryOp, MCLTernaryOp,
    MCLAssignment, MCLSboxLookup, MCLForLoop, MCLIfStmt,
    MCLFunctionDef, MCLFunctionCall, MCLReturn, MCLArrayAccess,
    MCLArrayDef, MCLProgram, MCLOpType
)
from .mcl_pseudo_parser import parse_mcl_pseudo


class NumbaCodeGenerator:
    """
    MCL AST → Numba Python 代码生成器
    
    将 MCL AST 转换为可被 Numba CUDA JIT 编译的 Python 代码。
    生成的代码使用 @cuda.jit(device=True) 装饰器。
    """
    
    def __init__(self):
        self.indent_level = 0
        self.indent_str = "    "
        self.local_vars: Set[str] = set()
        self.device_functions: List[str] = []
    
    def generate(self, program: MCLProgram) -> str:
        """
        生成完整的 Numba CUDA 代码
        
        Args:
            program: MCL 程序 AST
            
        Returns:
            可执行的 Numba Python 代码字符串
        """
        self.device_functions.clear()
        code_parts = []
        
        # 1. 生成设备函数
        for func in program.functions:
            is_main = (func.name == program.main_function)
            func_code = self._generate_device_function(func, is_main=is_main)
            code_parts.append(func_code)
        
        return "\n\n".join(code_parts)
    
    def _indent(self) -> str:
        """返回当前缩进"""
        return self.indent_str * self.indent_level
    
    def _generate_device_function(self, func: MCLFunctionDef, is_main: bool = False) -> str:
        """生成设备函数
        
        Args:
            func: MCL 函数定义
            is_main: 是否是主函数（CTR 内核会调用的函数）
        """
        self.local_vars.clear()
        
        # 参数列表
        # 如果是主函数且没有参数，自动添加 'x' 参数作为输入
        params_list = list(func.params) if func.params else []
        if is_main and not params_list:
            params_list = ['x']
        params = ", ".join(params_list)
        
        lines = []
        lines.append("@cuda.jit(device=True)")
        lines.append(f"def {func.name}({params}):")
        
        self.indent_level = 1
        
        # 如果函数体为空，添加默认返回
        if not func.body:
            # 主函数返回输入值，非主函数返回 0
            if is_main and params_list:
                lines.append(f"{self._indent()}return uint32({params_list[0]})")
            else:
                lines.append(f"{self._indent()}return uint32(0)")
        else:
            for stmt in func.body:
                stmt_code = self._generate_statement(stmt)
                if stmt_code:
                    lines.append(stmt_code)
        
        self.indent_level = 0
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
            return f"{self._indent()}{expr}"
        return ""
    
    def _generate_assignment(self, node: MCLAssignment) -> str:
        """生成赋值语句"""
        target = node.target.name
        value = self._generate_expression(node.value)
        self.local_vars.add(target)
        return f"{self._indent()}{target} = {value}"
    
    def _generate_expression(self, node: MCLNode) -> str:
        """生成表达式"""
        if isinstance(node, MCLValue):
            if node.is_const:
                # 正确处理常量
                const_val = node.const_value
                
                if isinstance(const_val, int):
                    # 整数常量：如果超过 32 位，截断到 32 位
                    if const_val > 0xFFFFFFFF:
                        const_val = const_val & 0xFFFFFFFF
                    return f"uint32({hex(const_val)})"
                
                elif isinstance(const_val, str):
                    # 字符串常量：可能是十六进制字符串
                    try:
                        # 移除可能的 0x 前缀
                        hex_str = const_val.lower()
                        if hex_str.startswith('0x'):
                            hex_str = hex_str[2:]
                        
                        # 解析为整数
                        int_val = int(hex_str, 16)
                        
                        # 如果超过 32 位，截断到低 32 位
                        if int_val > 0xFFFFFFFF:
                            int_val = int_val & 0xFFFFFFFF
                        
                        return f"uint32({hex(int_val)})"
                    except (ValueError, TypeError):
                        # 不是有效的十六进制，尝试作为普通数字
                        try:
                            int_val = int(const_val)
                            if int_val > 0xFFFFFFFF:
                                int_val = int_val & 0xFFFFFFFF
                            return f"uint32({hex(int_val)})"
                        except (ValueError, TypeError):
                            pass
                
                # 默认：尝试转换为整数
                try:
                    int_val = int(const_val) & 0xFFFFFFFF
                    return f"uint32({hex(int_val)})"
                except (ValueError, TypeError):
                    # 无法转换，返回 0
                    return "uint32(0)"
            return node.name
        
        elif isinstance(node, MCLBinaryOp):
            return self._generate_binary_op(node)
        
        elif isinstance(node, MCLUnaryOp):
            return self._generate_unary_op(node)
        
        elif isinstance(node, MCLTernaryOp):
            return self._generate_ternary_op(node)
        
        elif isinstance(node, MCLSboxLookup):
            index = self._generate_expression(node.index)
            return f"{node.sbox_name}[{index}]"
        
        elif isinstance(node, MCLArrayAccess):
            index = self._generate_expression(node.index)
            return f"{node.array}[{index}]"
        
        elif isinstance(node, MCLFunctionCall):
            args = ", ".join(self._generate_expression(a) for a in node.args)
            return f"{node.name}({args})"
        
        return "uint32(0)"
    
    def _generate_binary_op(self, node: MCLBinaryOp) -> str:
        """生成二元操作"""
        left = self._generate_expression(node.left)
        right = self._generate_expression(node.right)
        
        # 映射到 Numba 支持的操作
        op_map = {
            MCLOpType.XOR: f"({left} ^ {right})",
            MCLOpType.AND: f"({left} & {right})",
            MCLOpType.OR: f"({left} | {right})",
            MCLOpType.ADD: f"(({left} + {right}) & uint32(0xFFFFFFFF))",
            MCLOpType.SUB: f"(({left} - {right}) & uint32(0xFFFFFFFF))",
            MCLOpType.SHL: f"({left} << {right})",
            MCLOpType.SHR: f"({left} >> {right})",
        }
        
        return op_map.get(node.op, f"({left} ^ {right})")
    
    def _generate_unary_op(self, node: MCLUnaryOp) -> str:
        """生成一元操作"""
        operand = self._generate_expression(node.operand)
        
        if node.op == MCLOpType.NOT:
            return f"(~{operand})"
        
        elif node.op == MCLOpType.ROTL:
            # 循环左移: ((x << n) | (x >> (32 - n))) & 0xFFFFFFFF
            n = node.shift_amount
            return f"((({operand} << uint32({n})) | ({operand} >> uint32({32 - n}))) & uint32(0xFFFFFFFF))"
        
        elif node.op == MCLOpType.ROTR:
            # 循环右移
            n = node.shift_amount
            return f"((({operand} >> uint32({n})) | ({operand} << uint32({32 - n}))) & uint32(0xFFFFFFFF))"
        
        elif node.op == MCLOpType.ROTL_XOR:
            # x ^ ROTL(x, n)
            n = node.shift_amount
            rotl = f"((({operand} << uint32({n})) | ({operand} >> uint32({32 - n}))) & uint32(0xFFFFFFFF))"
            return f"({operand} ^ {rotl})"
        
        elif node.op == MCLOpType.SHL:
            return f"({operand} << uint32({node.shift_amount}))"
        
        elif node.op == MCLOpType.SHR:
            return f"({operand} >> uint32({node.shift_amount}))"
        
        return operand
    
    def _generate_ternary_op(self, node: MCLTernaryOp) -> str:
        """生成三元操作 (SM3 FF/GG 等)"""
        a = self._generate_expression(node.a)
        b = self._generate_expression(node.b)
        c = self._generate_expression(node.c)
        
        # SM3 特定函数
        if node.op == MCLOpType.SM3_FF0:
            return f"({a} ^ {b} ^ {c})"
        elif node.op == MCLOpType.SM3_FF1:
            return f"(({a} & {b}) | ({a} & {c}) | ({b} & {c}))"
        elif node.op == MCLOpType.SM3_GG0:
            return f"({a} ^ {b} ^ {c})"
        elif node.op == MCLOpType.SM3_GG1:
            return f"(({a} & {b}) | ((~{a}) & {c}))"
        
        return f"({a} ^ {b} ^ {c})"
    
    def _generate_for_loop(self, node: MCLForLoop) -> str:
        """生成 for 循环"""
        lines = []
        lines.append(f"{self._indent()}for {node.var} in range({node.start}, {node.end}):")
        
        self.indent_level += 1
        body_lines = []
        for stmt in node.body:
            stmt_code = self._generate_statement(stmt)
            if stmt_code:
                body_lines.append(stmt_code)
        
        # 如果循环体为空，添加 pass 语句
        if not body_lines:
            lines.append(f"{self._indent()}pass")
        else:
            lines.extend(body_lines)
        self.indent_level -= 1
        
        return "\n".join(lines)
    
    def _generate_if_stmt(self, node: MCLIfStmt) -> str:
        """生成 if 语句"""
        lines = []
        
        condition = self._generate_expression(node.condition) if node.condition else "True"
        lines.append(f"{self._indent()}if {condition}:")
        
        self.indent_level += 1
        if node.then_body:
            for stmt in node.then_body:
                stmt_code = self._generate_statement(stmt)
                if stmt_code:
                    lines.append(stmt_code)
        else:
            lines.append(f"{self._indent()}pass")
        self.indent_level -= 1
        
        if node.else_body:
            lines.append(f"{self._indent()}else:")
            self.indent_level += 1
            for stmt in node.else_body:
                stmt_code = self._generate_statement(stmt)
                if stmt_code:
                    lines.append(stmt_code)
            self.indent_level -= 1
        
        return "\n".join(lines)
    
    def _generate_return(self, node: MCLReturn) -> str:
        """生成 return 语句"""
        value = self._generate_expression(node.value)
        return f"{self._indent()}return {value}"


class DynamicKernelGenerator:
    """
    动态 CUDA 内核生成器
    
    从用户 Python 代码动态生成 Numba CUDA 内核。
    这是真正的 AST → CUDA 编译，不使用任何预定义内核。
    """
    
    # 内核缓存
    _kernel_cache: Dict[str, Callable] = {}
    
    def __init__(self):
        if not NUMBA_AVAILABLE:
            raise RuntimeError("Numba CUDA 不可用")
        self.code_generator = NumbaCodeGenerator()
        self.threads_per_block = 256
    
    @classmethod
    def generate_kernel(cls, mcl_code: str, main_func: str = 'generate') -> Callable:
        """
        从 MCL 伪代码生成 CUDA 内核
        
        Args:
            mcl_code: 用户的 MCL 伪代码（来自 Blockly 生成器）
            main_func: 主函数名
            
        Returns:
            Numba CUDA 内核函数
        """
        # 检查缓存
        cache_key = hashlib.md5(f"{mcl_code}:{main_func}".encode()).hexdigest()
        if cache_key in cls._kernel_cache:
            return cls._kernel_cache[cache_key]
        
        # 创建生成器实例
        generator = cls()
        
        # 解析为 MCL AST（直接解析 MCL 伪代码）
        program = parse_mcl_pseudo(mcl_code, main_func)
        
        # 验证主函数是否存在
        func_names = [f.name for f in program.functions]
        if not func_names:
            raise RuntimeError(
                f"No functions found in MCL code. MCL code may be empty or malformed."
            )
        
        # 如果指定的主函数不存在，使用第一个可用函数
        actual_main_func = main_func
        if main_func not in func_names:
            actual_main_func = func_names[0]
            program.main_function = actual_main_func
            import logging
            logging.getLogger(__name__).info(
                f"Main function '{main_func}' not found, using '{actual_main_func}' instead. "
                f"Available functions: {func_names}"
            )
        
        # 确保主函数有参数（CTR 模式需要输入值）
        for func in program.functions:
            if func.name == actual_main_func:
                if not func.params:
                    func.params = ['x']
                    import logging
                    logging.getLogger(__name__).info(
                        f"Added default parameter 'x' to main function '{actual_main_func}'"
                    )
                break
        
        # 生成 Numba Python 代码
        numba_code = generator.code_generator.generate(program)
        
        # 创建 CTR 模式内核（使用实际的主函数名）
        kernel = generator._create_ctr_kernel(numba_code, program, actual_main_func)
        
        # 缓存
        cls._kernel_cache[cache_key] = kernel
        
        return kernel
    
    def _create_ctr_kernel(self, device_code: str, program: MCLProgram, 
                           main_func: str) -> Callable:
        """
        创建 CTR 模式并行内核
        
        将用户的哈希/加密函数包装为 CTR 模式并行生成器。
        每个 GPU 线程独立计算: output[idx] = UserHash(seed || counter + idx)
        """
        # 构建完整的内核代码
        kernel_code = self._build_kernel_code(device_code, program, main_func)
        
        # 动态编译
        namespace = {
            'cuda': cuda,
            'uint32': uint32,
            'uint8': uint8,
        }
        
        try:
            exec(kernel_code, namespace)
            return namespace['ctr_kernel']
        except Exception as e:
            # 如果编译失败，打印生成的代码用于调试
            print(f"动态编译失败: {e}")
            print("生成的代码:")
            print(kernel_code)
            raise
    
    def _build_kernel_code(self, device_code: str, program: MCLProgram,
                           main_func: str) -> str:
        """
        构建完整的内核代码
        
        包含:
        1. 用户的设备函数
        2. CTR 模式并行内核
        """
        # 找到主函数的参数
        main_params = []
        for func in program.functions:
            if func.name == main_func:
                main_params = func.params
                break
        
        # 构建 CTR 内核
        # 注意：用户的 P1 函数通常只是一个简单的位混合函数，
        # 我们需要多轮调用来增加随机性
        kernel_template = f'''
# 用户定义的设备函数
{device_code}

# CTR 模式并行内核
@cuda.jit
def ctr_kernel(seed, counter_start, outputs, n_blocks):
    """CTR 模式并行生成内核 - 动态生成"""
    idx = cuda.grid(1)
    if idx >= n_blocks:
        return
    
    # 计算当前计数器值
    counter = uint32(counter_start + idx)
    
    # 改进的输入混合：使用所有种子字混合
    # 这样产生更好的初始状态
    s0 = seed[0] ^ (counter * uint32(0x9E3779B9))       # 黄金比例常数
    s1 = seed[1] ^ ((counter >> 7) * uint32(0x85EBCA6B))
    s2 = seed[2] ^ ((counter >> 11) * uint32(0xC2B2AE35))
    s3 = seed[3] ^ ((counter >> 17) * uint32(0x27D4EB2F))
    
    # 初始混合
    state = s0 ^ s1 ^ s2 ^ s3
    
    # 多轮调用用户函数以增加随机性
    # 简单的位混合函数需要多轮才能产生足够的扩散
    state = {main_func}(state)
    state = {main_func}(state ^ s1)
    state = {main_func}(state ^ s2)
    state = {main_func}(state ^ s3)
    
    result = state
    
    # 将 32 位结果写入输出 (4 字节)
    base = idx * 4
    outputs[base + 0] = uint8((result >> 24) & 0xFF)
    outputs[base + 1] = uint8((result >> 16) & 0xFF)
    outputs[base + 2] = uint8((result >> 8) & 0xFF)
    outputs[base + 3] = uint8(result & 0xFF)
'''
        return kernel_template
    
    def generate_bytes(self, kernel: Callable, seed: bytes, n_bytes: int,
                       counter_start: int = 0) -> bytes:
        """
        使用动态内核生成随机字节
        
        Args:
            kernel: 编译后的 CUDA 内核
            seed: 种子 (32 字节)
            n_bytes: 需要生成的字节数
            counter_start: 起始计数器
            
        Returns:
            生成的随机字节
        """
        # 每次调用生成 4 字节 (32 位)
        n_blocks = (n_bytes + 3) // 4
        
        # 准备种子数组
        seed_padded = (seed + b'\x00' * 32)[:32]
        seed_array = np.frombuffer(seed_padded, dtype=np.uint32)
        
        # 分配 GPU 内存
        d_seed = cuda.to_device(seed_array)
        d_output = cuda.device_array(n_blocks * 4, dtype=np.uint8)
        
        # 计算网格大小
        blocks_per_grid = (n_blocks + self.threads_per_block - 1) // self.threads_per_block
        
        # 执行内核
        kernel[blocks_per_grid, self.threads_per_block](
            d_seed, counter_start, d_output, n_blocks
        )
        cuda.synchronize()
        
        # 复制回主机
        result = d_output.copy_to_host()
        
        return bytes(result[:n_bytes])


def generate_kernel_from_code(mcl_code: str, main_func: str = 'generate') -> Callable:
    """
    便捷函数: 从 MCL 伪代码生成 CUDA 内核
    
    Args:
        mcl_code: 用户的 MCL 伪代码
        main_func: 主函数名
        
    Returns:
        Numba CUDA 内核函数
    """
    return DynamicKernelGenerator.generate_kernel(mcl_code, main_func)


def generate_with_kernel(kernel: Callable, seed: bytes, n_bytes: int) -> bytes:
    """
    便捷函数: 使用动态内核生成随机字节
    
    Args:
        kernel: 从 generate_kernel_from_code 获取的内核
        seed: 种子 (32 字节)
        n_bytes: 需要生成的字节数
        
    Returns:
        生成的随机字节
    """
    generator = DynamicKernelGenerator()
    return generator.generate_bytes(kernel, seed, n_bytes)
