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
        self.sbox_arrays: Dict[str, list] = {}  # S-box 名称 → 值列表
        self._func_extra_params: Dict[str, List[str]] = {}  # 函数名 → 需要传递的外部参数

    def generate(self, program: MCLProgram) -> str:
        """
        生成完整的 Numba CUDA 代码

        Args:
            program: MCL 程序 AST

        Returns:
            可执行的 Numba Python 代码字符串
        """
        self.device_functions.clear()
        self.sbox_arrays.clear()
        self._func_extra_params.clear()
        code_parts = []

        # 收集 S-box 数组
        for arr in program.arrays:
            self.sbox_arrays[arr.name] = arr.values

        # 分析各函数对外部参数数组的依赖（传递闭包）
        # 包含 S-box 数组名（现已作为内核参数传入）和显式外部参数
        param_names = {a.name for a in program.param_arrays}
        sbox_param_names = set(self.sbox_arrays.keys())
        all_param_names = param_names | sbox_param_names
        if all_param_names:
            self._compute_param_deps(program.functions, all_param_names)

        # 1. 生成设备函数
        for func in program.functions:
            is_main = (func.name == program.main_function)
            func_code = self._generate_device_function(func, is_main=is_main)
            code_parts.append(func_code)

        return "\n\n".join(code_parts)
    
    def _indent(self) -> str:
        """返回当前缩进"""
        return self.indent_str * self.indent_level

    def _compute_param_deps(self, functions: list, param_names: Set[str]) -> None:
        """计算每个函数对外部参数数组的依赖（传递闭包）

        例如 sm4_encrypt 使用 rk[i]，则 sm4_encrypt 需要 rk 作为额外参数。
        如果 main_func 调用 sm4_encrypt，main_func 调用时需传入 rk。
        """
        func_map = {f.name: f for f in functions}

        # 1. 直接引用：扫描每个函数体中对 param_names 的引用
        direct: Dict[str, Set[str]] = {}
        for func in functions:
            refs: Set[str] = set()
            self._scan_array_refs(func.body, param_names, refs)
            direct[func.name] = refs

        # 2. 调用图
        calls: Dict[str, Set[str]] = {}
        for func in functions:
            called: Set[str] = set()
            self._scan_func_calls(func.body, called)
            calls[func.name] = called

        # 3. 传递闭包：如果 A 调用 B，且 B 需要 rk，则 A 也需要 rk
        changed = True
        while changed:
            changed = False
            for fname, called_funcs in calls.items():
                for cf in called_funcs:
                    if cf in direct:
                        new_params = direct[cf] - direct.get(fname, set())
                        if new_params:
                            direct.setdefault(fname, set()).update(new_params)
                            changed = True

        # 保存结果，排序以保证稳定的参数顺序
        for fname, params in direct.items():
            if params:
                self._func_extra_params[fname] = sorted(params)

    def _scan_array_refs(self, nodes: list, target_names: Set[str],
                         result: Set[str]) -> None:
        """递归扫描 AST 节点列表，收集对 target_names 中数组的引用"""
        for node in nodes:
            if isinstance(node, MCLArrayAccess):
                if node.array in target_names:
                    result.add(node.array)
                self._scan_array_refs_expr(node.index, target_names, result)
            elif isinstance(node, MCLSboxLookup):
                if node.sbox_name in target_names:
                    result.add(node.sbox_name)
                self._scan_array_refs_expr(node.index, target_names, result)
            elif isinstance(node, MCLAssignment):
                self._scan_array_refs_expr(node.value, target_names, result)
            elif isinstance(node, MCLReturn):
                self._scan_array_refs_expr(node.value, target_names, result)
            elif isinstance(node, MCLForLoop):
                self._scan_array_refs(node.body, target_names, result)
            elif isinstance(node, MCLIfStmt):
                if node.condition:
                    self._scan_array_refs_expr(node.condition, target_names, result)
                self._scan_array_refs(node.then_body, target_names, result)
                self._scan_array_refs(node.else_body, target_names, result)
            elif isinstance(node, MCLFunctionCall):
                for arg in node.args:
                    self._scan_array_refs_expr(arg, target_names, result)

    def _scan_array_refs_expr(self, node: MCLNode, target_names: Set[str],
                              result: Set[str]) -> None:
        """递归扫描表达式节点"""
        if node is None:
            return
        if isinstance(node, MCLArrayAccess):
            if node.array in target_names:
                result.add(node.array)
            self._scan_array_refs_expr(node.index, target_names, result)
        elif isinstance(node, MCLBinaryOp):
            self._scan_array_refs_expr(node.left, target_names, result)
            self._scan_array_refs_expr(node.right, target_names, result)
        elif isinstance(node, MCLUnaryOp):
            self._scan_array_refs_expr(node.operand, target_names, result)
        elif isinstance(node, MCLTernaryOp):
            self._scan_array_refs_expr(node.a, target_names, result)
            self._scan_array_refs_expr(node.b, target_names, result)
            self._scan_array_refs_expr(node.c, target_names, result)
        elif isinstance(node, MCLFunctionCall):
            for arg in node.args:
                self._scan_array_refs_expr(arg, target_names, result)
        elif isinstance(node, MCLSboxLookup):
            if node.sbox_name in target_names:
                result.add(node.sbox_name)
            self._scan_array_refs_expr(node.index, target_names, result)

    def _scan_func_calls(self, nodes: list, result: Set[str]) -> None:
        """递归扫描 AST 节点列表，收集函数调用名"""
        for node in nodes:
            if isinstance(node, MCLFunctionCall):
                if node.name != '_tuple':
                    result.add(node.name)
                for arg in node.args:
                    self._scan_func_calls_expr(arg, result)
            elif isinstance(node, MCLAssignment):
                self._scan_func_calls_expr(node.value, result)
            elif isinstance(node, MCLReturn):
                self._scan_func_calls_expr(node.value, result)
            elif isinstance(node, MCLForLoop):
                self._scan_func_calls(node.body, result)
            elif isinstance(node, MCLIfStmt):
                self._scan_func_calls(node.then_body, result)
                self._scan_func_calls(node.else_body, result)

    def _scan_func_calls_expr(self, node: MCLNode, result: Set[str]) -> None:
        """递归扫描表达式节点中的函数调用"""
        if node is None:
            return
        if isinstance(node, MCLFunctionCall):
            if node.name != '_tuple':
                result.add(node.name)
            for arg in node.args:
                self._scan_func_calls_expr(arg, result)
        elif isinstance(node, MCLBinaryOp):
            self._scan_func_calls_expr(node.left, result)
            self._scan_func_calls_expr(node.right, result)
        elif isinstance(node, MCLUnaryOp):
            self._scan_func_calls_expr(node.operand, result)
        elif isinstance(node, MCLTernaryOp):
            self._scan_func_calls_expr(node.a, result)
            self._scan_func_calls_expr(node.b, result)
            self._scan_func_calls_expr(node.c, result)
    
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
        # 追加外部参数数组（如 rk）
        extra = self._func_extra_params.get(func.name, [])
        params_list.extend(extra)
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
            # 特殊处理: _tuple 用于多值返回
            if node.name == '_tuple':
                args = ", ".join(self._generate_expression(a) for a in node.args)
                return f"({args})"
            args_list = [self._generate_expression(a) for a in node.args]
            # 自动追加被调函数所需的外部参数数组
            callee_extra = self._func_extra_params.get(node.name, [])
            args_list.extend(callee_extra)
            args = ", ".join(args_list)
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

        支持：
        - S-box 数组（通过内核参数传入，并自动线程化到设备函数）
        - 多字输出（output_words > 1 时每线程产出 N*4 字节）
        - 外部参数数组（如轮密钥，通过内核参数传入）
        """
        # 构建完整的内核代码
        kernel_code = self._build_kernel_code(device_code, program, main_func)

        # 动态编译命名空间（不注入 S-box 数据，改为内核参数传入）
        namespace = {
            'cuda': cuda,
            'uint32': uint32,
            'uint8': uint8,
        }

        try:
            exec(kernel_code, namespace)
            kernel = namespace['ctr_kernel']
            # 附加元数据
            kernel._mcl_output_words = program.output_words
            # 合并 sbox 和 param_arrays 的名称作为内核额外参数
            kernel._mcl_param_arrays = (
                list(self.code_generator.sbox_arrays.keys()) +
                [a.name for a in program.param_arrays]
            )
            kernel._mcl_sbox_arrays = list(self.code_generator.sbox_arrays.keys())
            # 存储 S-box 数据，供 runtime 自动注入
            kernel._mcl_sbox_data = {}
            for sbox_name, sbox_values in self.code_generator.sbox_arrays.items():
                kernel._mcl_sbox_data[sbox_name] = np.array(sbox_values, dtype=np.uint32)
            return kernel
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
        2. CTR 模式并行内核（支持单字/多字输出和外部参数）

        S-box 和外部参数都作为内核参数传入，通过依赖分析自动转发给设备函数。
        """
        output_words = program.output_words
        bytes_per_block = output_words * 4

        # ---- S-box + 外部参数合并为内核参数 ----
        sbox_names = list(self.code_generator.sbox_arrays.keys())
        param_names = [a.name for a in program.param_arrays]
        all_extra_names = sbox_names + param_names
        extra_kernel_params = ", ".join(all_extra_names)
        if extra_kernel_params:
            extra_kernel_params = ", " + extra_kernel_params

        # 主函数在设备函数中的额外参数（由依赖分析决定）
        main_extra = self.code_generator._func_extra_params.get(main_func, [])
        main_extra_str = ", ".join(main_extra)
        if main_extra_str:
            main_extra_str = ", " + main_extra_str

        # ---- 内核模板 ----
        if output_words == 1:
            # 单字模式（向后兼容）
            kernel_template = f'''
# 用户定义的设备函数
{device_code}

# CTR 模式并行内核
@cuda.jit
def ctr_kernel(seed, counter_start, outputs, n_blocks{extra_kernel_params}):
    idx = cuda.grid(1)
    if idx >= n_blocks:
        return

    counter = uint32(counter_start + idx)

    s0 = seed[0] ^ (counter * uint32(0x9E3779B9))
    s1 = seed[1] ^ ((counter >> 7) * uint32(0x85EBCA6B))
    s2 = seed[2] ^ ((counter >> 11) * uint32(0xC2B2AE35))
    s3 = seed[3] ^ ((counter >> 17) * uint32(0x27D4EB2F))

    state = s0 ^ s1 ^ s2 ^ s3

    state = {main_func}(state{main_extra_str})
    state = {main_func}(state ^ s1{main_extra_str})
    state = {main_func}(state ^ s2{main_extra_str})
    state = {main_func}(state ^ s3{main_extra_str})

    result = state

    base = idx * 4
    outputs[base + 0] = uint8((result >> 24) & 0xFF)
    outputs[base + 1] = uint8((result >> 16) & 0xFF)
    outputs[base + 2] = uint8((result >> 8) & 0xFF)
    outputs[base + 3] = uint8(result & 0xFF)
'''
        else:
            # 多字模式: 每线程输出 output_words 个 uint32
            # 生成种子初始化代码
            seed_init_lines = []
            for i in range(min(output_words, 8)):
                seed_init_lines.append(
                    f"    s{i} = seed[{i % 8}] ^ (counter * uint32({hex(0x9E3779B9 + i * 0x12345678)}))"
                )
            seed_init = "\n".join(seed_init_lines)

            # 生成函数调用参数（位置参数 + 主函数所需的外部数组参数）
            func_args = ", ".join([f"s{i}" for i in range(min(output_words, 4))])
            if main_extra:
                func_args += ", " + ", ".join(main_extra)

            # 生成结果写出代码
            write_lines = []
            for w in range(output_words):
                write_lines.append(f"    outputs[base + {w*4 + 0}] = uint8((w{w} >> 24) & 0xFF)")
                write_lines.append(f"    outputs[base + {w*4 + 1}] = uint8((w{w} >> 16) & 0xFF)")
                write_lines.append(f"    outputs[base + {w*4 + 2}] = uint8((w{w} >> 8) & 0xFF)")
                write_lines.append(f"    outputs[base + {w*4 + 3}] = uint8(w{w} & 0xFF)")
            write_code = "\n".join(write_lines)

            # 生成元组解包
            tuple_vars = ", ".join([f"w{i}" for i in range(output_words)])

            kernel_template = f'''
# 用户定义的设备函数
{device_code}

# CTR 模式并行内核（多字输出: {output_words} words = {bytes_per_block} bytes/thread）
@cuda.jit
def ctr_kernel(seed, counter_start, outputs, n_blocks{extra_kernel_params}):
    idx = cuda.grid(1)
    if idx >= n_blocks:
        return

    counter = uint32(counter_start + idx)

{seed_init}

    {tuple_vars} = {main_func}({func_args})

    base = idx * {bytes_per_block}
{write_code}
'''
        return kernel_template

    def generate_bytes(self, kernel: Callable, seed: bytes, n_bytes: int,
                       counter_start: int = 0,
                       extra_params: Optional[Dict[str, 'np.ndarray']] = None) -> bytes:
        """
        使用动态内核生成随机字节

        Args:
            kernel: 编译后的 CUDA 内核
            seed: 种子 (32 字节)
            n_bytes: 需要生成的字节数
            counter_start: 起始计数器
            extra_params: 外部参数数组字典（如 {'rk': np.array([...], dtype=np.uint32)}）

        Returns:
            生成的随机字节
        """
        output_words = getattr(kernel, '_mcl_output_words', 1)
        bytes_per_block = output_words * 4

        n_blocks = (n_bytes + bytes_per_block - 1) // bytes_per_block

        # 准备种子数组
        seed_padded = (seed + b'\x00' * 32)[:32]
        seed_array = np.frombuffer(seed_padded, dtype=np.uint32)

        # 分配 GPU 内存
        d_seed = cuda.to_device(seed_array)
        d_output = cuda.device_array(n_blocks * bytes_per_block, dtype=np.uint8)

        # 计算网格大小
        blocks_per_grid = (n_blocks + self.threads_per_block - 1) // self.threads_per_block

        # 准备外部参数
        device_extras = []
        param_names = getattr(kernel, '_mcl_param_arrays', [])
        if param_names and extra_params:
            for pname in param_names:
                if pname in extra_params:
                    device_extras.append(cuda.to_device(extra_params[pname]))
                else:
                    raise ValueError(f"缺少外部参数: {pname}")

        # 执行内核
        kernel[blocks_per_grid, self.threads_per_block](
            d_seed, counter_start, d_output, n_blocks, *device_extras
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


def generate_with_kernel(kernel: Callable, seed: bytes, n_bytes: int,
                         extra_params: Optional[Dict[str, 'np.ndarray']] = None) -> bytes:
    """
    便捷函数: 使用动态内核生成随机字节

    Args:
        kernel: 从 generate_kernel_from_code 获取的内核
        seed: 种子 (32 字节)
        n_bytes: 需要生成的字节数
        extra_params: 外部参数数组字典

    Returns:
        生成的随机字节
    """
    generator = DynamicKernelGenerator()
    return generator.generate_bytes(kernel, seed, n_bytes, extra_params=extra_params)
