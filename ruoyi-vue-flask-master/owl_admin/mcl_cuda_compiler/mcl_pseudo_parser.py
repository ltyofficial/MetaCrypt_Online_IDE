"""
MCL 伪代码解析器

将 Blockly 前端直接生成的 MCL 伪代码解析为 MCL AST。
对比旧的 Python → AST 路径，直接解析 MCL 伪代码更简单、可控，避免了
Python AST 的复杂性和不兼容问题。
"""

from __future__ import annotations

import re
from typing import List, Optional

from .ast_nodes import (
    MCLArrayDef,
    MCLAssignment,
    MCLBinaryOp,
    MCLFunctionCall,
    MCLFunctionDef,
    MCLIfStmt,
    MCLNode,
    MCLOpType,
    MCLProgram,
    MCLReturn,
    MCLSboxLookup,
    MCLUnaryOp,
    MCLValue,
    MCLForLoop,
)


class MCLPseudoParser:
    """将前端 MCL 伪代码解析为 MCL AST。"""

    def __init__(self) -> None:
        self._lines: List[str] = []
        self._pending_stmts: List[MCLNode] = []

    def parse(self, mcl_code: str, main_func: str = "generate") -> MCLProgram:
        self._lines = self._preprocess(mcl_code)
        program = MCLProgram(name="user_mcl_program", main_function=main_func)

        # 如果代码中没有函数定义，自动包装为 main_func 函数
        has_function_def = any(
            line.startswith("DEFINE FUNCTION") for line in self._lines
        )
        if not has_function_def and self._lines:
            # 自动将所有语句包装为函数
            wrapped_lines = [f"DEFINE FUNCTION {main_func}(x):"]
            wrapped_lines.extend(["  " + line for line in self._lines])
            # 检查是否有 RETURN 语句，没有则添加默认返回
            has_return = any("RETURN" in line.upper() for line in self._lines)
            if not has_return:
                wrapped_lines.append("  RETURN x")
            wrapped_lines.append("END FUNCTION")
            self._lines = [line.strip() for line in wrapped_lines]

        current_func: Optional[MCLFunctionDef] = None
        block_stack: List[dict] = []  # 维护控制流块栈（for/if）
        
        # 收集函数外部的语句（用于后续包装）
        outside_statements: List[MCLNode] = []

        def active_body() -> Optional[List[MCLNode]]:
            if block_stack:
                ctx = block_stack[-1]
                if ctx["type"] == "if":
                    return ctx["node"].else_body if ctx["in_else"] else ctx["node"].then_body
                return ctx["body"]
            if current_func:
                return current_func.body
            # 返回函数外部语句列表，而不是 None
            return outside_statements

        for line in self._lines:
            # S-box 定义: DEFINE SBOX: SBOX_NxN[val, ...] 或 DEFINE SBOX: [val, ...]
            if line.startswith("DEFINE SBOX:"):
                array_def = self._parse_sbox_def(line)
                if array_def:
                    program.arrays.append(array_def)
                continue

            # 输出字宽指令: OUTPUT_WORDS N
            if line.startswith("OUTPUT_WORDS"):
                parts = line.split()
                if len(parts) >= 2:
                    try:
                        program.output_words = int(parts[1])
                    except ValueError:
                        pass
                continue

            # 外部数组参数: PARAM_ARRAY name SIZE n TYPE type
            if line.startswith("PARAM_ARRAY"):
                m = re.match(
                    r"PARAM_ARRAY\s+([A-Za-z0-9_]+)\s+SIZE\s+(\d+)(?:\s+TYPE\s+(\w+))?",
                    line,
                )
                if m:
                    arr = MCLArrayDef(
                        name=m.group(1),
                        size=int(m.group(2)),
                    )
                    program.param_arrays.append(arr)
                continue

            # 函数定义
            if line.startswith("DEFINE FUNCTION"):
                func = self._parse_function_def(line)
                if func:
                    program.functions.append(func)
                    current_func = func
                continue

            if line == "END FUNCTION":
                # 结束当前函数与所有嵌套块
                block_stack.clear()
                current_func = None
                continue

            # 获取当前活动的语句列表
            body = active_body()

            # 控制流：FOR / END FOR
            if line.startswith("FOR ") and line.endswith(":"):
                loop = self._parse_for(line)
                if loop:
                    body.append(loop)
                    block_stack.append({"type": "for", "node": loop, "body": loop.body})
                continue

            if line == "END FOR":
                while block_stack and block_stack[-1]["type"] != "for":
                    block_stack.pop()
                if block_stack and block_stack[-1]["type"] == "for":
                    block_stack.pop()
                continue

            # 控制流：IF / ELSE / END IF
            if line.startswith("IF ") and line.endswith(":"):
                cond_str = line[len("IF ") : -1].strip()
                cond = self._parse_expression(cond_str)
                if_stmt = MCLIfStmt(condition=cond)
                body.append(if_stmt)
                block_stack.append({"type": "if", "node": if_stmt, "in_else": False})
                continue

            if line == "ELSE:":
                if block_stack and block_stack[-1]["type"] == "if":
                    block_stack[-1]["in_else"] = True
                continue

            if line.startswith("ELSE IF ") and line.endswith(":"):
                # 将 else-if 视为 else 分支里的嵌套 if
                cond_str = line[len("ELSE IF ") : -1].strip()
                cond = self._parse_expression(cond_str)
                nested = MCLIfStmt(condition=cond)
                if block_stack and block_stack[-1]["type"] == "if":
                    block_stack[-1]["node"].else_body.append(nested)
                    block_stack.append({"type": "if", "node": nested, "in_else": False})
                continue

            if line == "END IF":
                while block_stack and block_stack[-1]["type"] != "if":
                    block_stack.pop()
                if block_stack and block_stack[-1]["type"] == "if":
                    block_stack.pop()
                continue

            # 语句解析
            stmt = self._parse_statement(line)
            if stmt:
                body.append(stmt)
            # SM4_SBOX_SUBSTITUTE 等展开为多条语句，追加缓存的后续语句
            if self._pending_stmts:
                body.extend(self._pending_stmts)
                self._pending_stmts = []

        # GPU 加速只需要用户定义的简单函数（如 P1）
        # 忽略函数外部的复杂语句（如 SM3_PAD, PARTITION, FOR 循环等）
        # 这些语句无法在 GPU 上简单执行
        # 
        # 如果有用户定义的函数，直接使用它们
        # 如果没有函数但有外部语句，只有当这些语句非常简单时才包装
        if outside_statements and not program.functions:
            # 只有在没有函数定义时才包装外部语句
            # 并且只包装简单的语句（赋值、返回）
            simple_statements = []
            for stmt in outside_statements:
                # 只保留简单的赋值和返回语句
                if isinstance(stmt, (MCLAssignment, MCLReturn)):
                    simple_statements.append(stmt)
            
            if simple_statements:
                # 检查是否已有 main_func 函数
                existing_funcs = [f.name for f in program.functions]
                wrapper_name = main_func if main_func not in existing_funcs else f"{main_func}_main"
                
                # 创建包装函数，参数为 x
                wrapper_func = MCLFunctionDef(name=wrapper_name, params=['x'])
                wrapper_func.body = simple_statements
                
                # 如果没有 RETURN 语句，添加默认返回
                has_return = any(isinstance(s, MCLReturn) for s in simple_statements)
                if not has_return:
                    wrapper_func.body.append(MCLReturn(value=MCLValue(name='x')))
                
                # 将包装函数添加到程序开头（作为主函数）
                program.functions.insert(0, wrapper_func)
                program.main_function = wrapper_name
        # 注意：如果已有用户定义的函数，外部语句会被忽略（无法在 GPU 执行）

        # 自动注入 SM4 标准 S-box：当代码中使用了 SM4_SBOX_SUBSTITUTE 但未
        # 显式定义 sbox 数组时，自动添加 SM4 标准 S-box (GB/T 32907-2016)
        sbox_names = {a.name for a in program.arrays}
        has_sm4_substitute = any("SM4_SBOX_SUBSTITUTE" in line for line in self._lines)
        if has_sm4_substitute and "sbox" not in sbox_names:
            from .sm4_utils import SM4_SBOX
            program.arrays.insert(0, MCLArrayDef(
                name="sbox", size=len(SM4_SBOX), values=list(SM4_SBOX),
            ))

        return program

    def _preprocess(self, code: str) -> List[str]:
        lines: List[str] = []
        for raw in code.splitlines():
            line = raw.strip()
            if not line:
                continue
            if line.startswith("#"):
                continue
            upper = line.upper()
            if upper.startswith("BEGIN MCL PROGRAM") or upper.startswith("END MCL PROGRAM"):
                continue
            if upper.startswith("DEFINE VARIABLES"):
                continue
            lines.append(line)
        return lines

    def _parse_function_def(self, line: str) -> Optional[MCLFunctionDef]:
        m = re.match(r"DEFINE FUNCTION\s+([A-Za-z0-9_]+)\s*\(([^)]*)\):", line)
        if not m:
            return None
        name = m.group(1)
        params_raw = m.group(2).strip()
        params = [p.strip() for p in params_raw.split(',') if p.strip()] if params_raw else []
        return MCLFunctionDef(name=name, params=params)

    def _parse_for(self, line: str) -> Optional[MCLForLoop]:
        # 格式: FOR i FROM 0 TO 10 BY 1:
        m = re.match(r"FOR\s+([A-Za-z0-9_]+)\s+FROM\s+(-?\d+)\s+TO\s+(-?\d+)(?:\s+BY\s+(-?\d+))?:", line)
        if not m:
            return None
        var = m.group(1)
        start = int(m.group(2)) if m.group(2) else 0
        end = int(m.group(3)) if m.group(3) else 0
        # BY 暂不用于 AST，保持与原接口兼容
        return MCLForLoop(var=var, start=start, end=end)

    def _parse_sbox_def(self, line: str) -> Optional[MCLArrayDef]:
        """解析 S-box 定义语句

        支持格式:
          DEFINE SBOX: SBOX_16x16[0xD6, 0x90, ...]
          DEFINE SBOX: [0xD6, 0x90, ...]
          DEFINE SBOX: SM4_SBOX[0xD6, ...]
        """
        content = line[len("DEFINE SBOX:"):].strip()

        # 提取可选的名称前缀和数组内容
        name = "sbox"
        m = re.match(r"([A-Za-z0-9_]+)\s*(\[.*\])$", content, re.DOTALL)
        if m:
            name = m.group(1)
            bracket_part = m.group(2)
        elif content.startswith("["):
            bracket_part = content
        else:
            return None

        # 提取方括号中的值列表（可能含嵌套方括号如二维数组）
        inner = bracket_part.strip()
        if inner.startswith("["):
            inner = inner[1:]
        if inner.endswith("]"):
            inner = inner[:-1]

        # 递归展平嵌套数组：移除所有内层方括号
        inner = inner.replace("[", "").replace("]", "")

        values: List[int] = []
        for token in inner.split(","):
            token = token.strip()
            if not token:
                continue
            try:
                if token.lower().startswith("0x"):
                    values.append(int(token, 16))
                else:
                    values.append(int(token))
            except ValueError:
                continue

        if not values:
            return None

        return MCLArrayDef(name=name, size=len(values), values=values)

    def _expand_sm4_sbox_substitute(self, src: str, dst: str) -> List[MCLNode]:
        """将 SM4_SBOX_SUBSTITUTE 展开为 S-box 查表 + 字节重组的 AST 节点序列

        等价于:
          _b0 = sbox[(src >> 24) & 0xFF]
          _b1 = sbox[(src >> 16) & 0xFF]
          _b2 = sbox[(src >>  8) & 0xFF]
          _b3 = sbox[src & 0xFF]
          dst  = (_b0 << 24) | (_b1 << 16) | (_b2 << 8) | _b3
        """
        stmts: List[MCLNode] = []
        shifts = [24, 16, 8, 0]
        byte_vars = ["_sm4_b0", "_sm4_b1", "_sm4_b2", "_sm4_b3"]

        for bvar, shift in zip(byte_vars, shifts):
            # 构造 (src >> shift) & 0xFF
            if shift > 0:
                shifted = MCLUnaryOp(
                    op=MCLOpType.SHR,
                    operand=MCLValue(name=src),
                    shift_amount=shift,
                )
            else:
                shifted = MCLValue(name=src)

            masked = MCLBinaryOp(
                op=MCLOpType.AND,
                left=shifted,
                right=MCLValue(name="const_0xFF", is_const=True, const_value=0xFF),
            )

            # sbox[masked]
            lookup = MCLSboxLookup(sbox_name="sbox", index=masked)
            stmts.append(MCLAssignment(target=MCLValue(name=bvar), value=lookup))

        # 重新组装: (_b0 << 24) | (_b1 << 16) | (_b2 << 8) | _b3
        parts = []
        for bvar, shift in zip(byte_vars, shifts):
            if shift > 0:
                parts.append(
                    MCLUnaryOp(
                        op=MCLOpType.SHL,
                        operand=MCLValue(name=bvar),
                        shift_amount=shift,
                    )
                )
            else:
                parts.append(MCLValue(name=bvar))

        # 连续 OR: ((p0 | p1) | p2) | p3
        combined = parts[0]
        for p in parts[1:]:
            combined = MCLBinaryOp(op=MCLOpType.OR, left=combined, right=p)

        stmts.append(MCLAssignment(target=MCLValue(name=dst), value=combined))
        return stmts

    def _parse_statement(self, line: str) -> Optional[MCLNode]:
        # SM4_SBOX_SUBSTITUTE input -> output（返回多条语句需要特殊处理）
        sm4_sub_match = re.match(
            r"SM4_SBOX_SUBSTITUTE\s+([A-Za-z0-9_]+)\s+->\s+([A-Za-z0-9_]+)", line
        )
        if sm4_sub_match:
            # 返回列表中的第一条，其余通过 _pending_stmts 缓存
            src, dst = sm4_sub_match.groups()
            expanded = self._expand_sm4_sbox_substitute(src, dst)
            if expanded:
                self._pending_stmts = expanded[1:]
                return expanded[0]
            return None

        # RETURN (支持多值: RETURN w0, w1, w2, w3)
        if line.startswith("RETURN"):
            expr = line[len("RETURN"):].strip()
            # 检查是否是逗号分隔的多值返回
            if "," in expr and not expr.startswith("("):
                parts = [p.strip() for p in expr.split(",") if p.strip()]
                if len(parts) > 1:
                    # 多值返回: 生成 MCLFunctionCall('_tuple', [v1,v2,...])
                    args = [self._parse_expression(p) for p in parts]
                    return MCLReturn(value=MCLFunctionCall(name='_tuple', args=args))
            return MCLReturn(value=self._parse_expression(expr))

        # ASSIGN a = b
        if line.startswith("ASSIGN "):
            content = line[len("ASSIGN ") :].strip()
            if "=" in content:
                left, right = content.split("=", 1)
                target = MCLValue(name=left.strip())
                value = self._parse_expression(right.strip())
                return MCLAssignment(target=target, value=value)

        # ROTATE_LEFT input BY n BITS -> output
        rot_match = re.match(r"ROTATE_(LEFT|RIGHT)\s+([A-Za-z0-9_]+)\s+BY\s+(-?\d+)\s+BITS\s+->\s+([A-Za-z0-9_]+)", line)
        if rot_match:
            direction, src, bits, dst = rot_match.groups()
            op = MCLOpType.ROTL if direction == "LEFT" else MCLOpType.ROTR
            value = MCLUnaryOp(op=op, operand=MCLValue(name=src), shift_amount=int(bits))
            return MCLAssignment(target=MCLValue(name=dst), value=value)

        # NOT a -> b
        not_match = re.match(r"NOT\s+([A-Za-z0-9_]+)\s+->\s+([A-Za-z0-9_]+)", line)
        if not_match:
            src, dst = not_match.groups()
            value = MCLUnaryOp(op=MCLOpType.NOT, operand=MCLValue(name=src))
            return MCLAssignment(target=MCLValue(name=dst), value=value)

        # XOR a WITH b -> c / AND / OR
        bin_match = re.match(r"(XOR|AND|OR)\s+([A-Za-z0-9_]+)\s+WITH\s+([A-Za-z0-9_]+)\s+->\s+([A-Za-z0-9_]+)", line)
        if bin_match:
            op_name, a, b, dst = bin_match.groups()
            op = {"XOR": MCLOpType.XOR, "AND": MCLOpType.AND, "OR": MCLOpType.OR}[op_name]
            value = MCLBinaryOp(op=op, left=MCLValue(name=a), right=MCLValue(name=b))
            return MCLAssignment(target=MCLValue(name=dst), value=value)

        # 通用赋值模式: target = EXPR(...)
        assign_match = re.match(r"([A-Za-z0-9_]+)\s*=\s*(.+)", line)
        if assign_match:
            dst, expr_str = assign_match.groups()
            value = self._parse_expression(expr_str.strip())
            return MCLAssignment(target=MCLValue(name=dst.strip()), value=value)

        return None

    def _is_balanced_parens(self, s: str) -> bool:
        """检查字符串中的括号是否平衡"""
        depth = 0
        for c in s:
            if c == '(':
                depth += 1
            elif c == ')':
                depth -= 1
            if depth < 0:
                return False
        return depth == 0

    def _split_args(self, args_raw: str) -> List[str]:
        """智能分割函数参数，正确处理嵌套括号"""
        args = []
        current = []
        depth = 0
        
        for char in args_raw:
            if char == '(':
                depth += 1
                current.append(char)
            elif char == ')':
                depth -= 1
                current.append(char)
            elif char == ',' and depth == 0:
                arg = ''.join(current).strip()
                if arg:
                    args.append(arg)
                current = []
            else:
                current.append(char)
        
        # 添加最后一个参数
        arg = ''.join(current).strip()
        if arg:
            args.append(arg)
        
        return args

    def _parse_expression(self, expr: str) -> MCLNode:
        expr = expr.strip()

        # 移除外层括号
        while expr.startswith('(') and expr.endswith(')') and self._is_balanced_parens(expr[1:-1]):
            expr = expr[1:-1].strip()

        # 数组下标: name[expr]
        subscript_match = re.match(r"([A-Za-z_][A-Za-z0-9_]*)\[(.+)\]$", expr)
        if subscript_match:
            array_name = subscript_match.group(1)
            index_expr = subscript_match.group(2).strip()
            index_node = self._parse_expression(index_expr)
            if "sbox" in array_name.lower():
                return MCLSboxLookup(sbox_name=array_name, index=index_node)
            from .ast_nodes import MCLArrayAccess
            return MCLArrayAccess(array=array_name, index=index_node)

        # 函数调用形式: NAME(arg1, arg2)
        call_match = re.match(r"([A-Za-z0-9_]+)\((.*)\)$", expr, re.DOTALL)
        if call_match:
            name = call_match.group(1)
            args_raw = call_match.group(2).strip()
            args = self._split_args(args_raw)
            parsed_args = [self._parse_expression(a) for a in args if a]
            mapped = self._map_call_to_op(name, parsed_args)
            if mapped:
                return mapped
            return MCLFunctionCall(name=name, args=parsed_args)

        # 字符串常量（带引号的数字，如 "15" 或 "512"）
        str_match = re.fullmatch(r'["\'](-?\d+)["\']', expr)
        if str_match:
            return MCLValue(name=f"const_{str_match.group(1)}", is_const=True, const_value=int(str_match.group(1)))
        
        # 字符串常量（带引号的十六进制）
        hex_str_match = re.fullmatch(r'["\']0x([0-9a-fA-F]+)["\']', expr)
        if hex_str_match:
            return MCLValue(name=f"const_0x{hex_str_match.group(1)}", is_const=True, const_value=int(hex_str_match.group(1), 16))

        # 常量：十六进制或十进制
        if re.fullmatch(r"0x[0-9a-fA-F]+", expr):
            return MCLValue(name=f"const_{expr}", is_const=True, const_value=int(expr, 16))
        if re.fullmatch(r"-?\d+", expr):
            return MCLValue(name=f"const_{expr}", is_const=True, const_value=int(expr))

        # 变量
        return MCLValue(name=expr)

    def _map_call_to_op(self, name: str, args: List[MCLNode]) -> Optional[MCLNode]:
        upper = name.upper()
        if upper in {"EXPR_XOR", "BITWISE_XOR", "LOGIC_XOR"} and len(args) == 2:
            return MCLBinaryOp(op=MCLOpType.XOR, left=args[0], right=args[1])
        if upper in {"EXPR_AND", "BITWISE_AND", "LOGIC_AND"} and len(args) == 2:
            return MCLBinaryOp(op=MCLOpType.AND, left=args[0], right=args[1])
        if upper in {"EXPR_OR", "BITWISE_OR", "LOGIC_OR"} and len(args) == 2:
            return MCLBinaryOp(op=MCLOpType.OR, left=args[0], right=args[1])
        if upper in {"BITWISE_NOT_32", "NOT32", "BITWISE_NOT"} and len(args) == 1:
            return MCLUnaryOp(op=MCLOpType.NOT, operand=args[0])
        if upper in {"ROTATE_LEFT_32", "ROL32"} and len(args) == 2:
            return MCLUnaryOp(op=MCLOpType.ROTL, operand=args[0], shift_amount=self._as_int(args[1]))
        if upper in {"ROTATE_RIGHT_32", "ROR32"} and len(args) == 2:
            return MCLUnaryOp(op=MCLOpType.ROTR, operand=args[0], shift_amount=self._as_int(args[1]))
        if upper in {"MATH_ADD", "ADD"} and len(args) == 2:
            return MCLBinaryOp(op=MCLOpType.ADD, left=args[0], right=args[1])
        if upper in {"MATH_SUB", "SUB"} and len(args) == 2:
            return MCLBinaryOp(op=MCLOpType.SUB, left=args[0], right=args[1])
        return None

    def _as_int(self, node: MCLNode) -> int:
        """将节点转换为整数值"""
        if isinstance(node, MCLValue):
            # 常量值
            if node.is_const and node.const_value is not None:
                if isinstance(node.const_value, int):
                    return int(node.const_value)
                if isinstance(node.const_value, str):
                    # 尝试从字符串解析
                    try:
                        return int(node.const_value)
                    except ValueError:
                        pass
            # 变量名可能是数字字符串（如从带引号的 "15" 解析出的 name）
            if node.name:
                # 尝试从名字提取数字
                num_match = re.search(r'(\d+)$', node.name)
                if num_match:
                    try:
                        return int(num_match.group(1))
                    except ValueError:
                        pass
        return 0


def parse_mcl_pseudo(mcl_code: str, main_func: str = "generate") -> MCLProgram:
    """便捷函数"""
    return MCLPseudoParser().parse(mcl_code, main_func)
