# -*- coding: utf-8 -*-
"""
MCL AST 节点定义

定义 MCL 元密码语言的抽象语法树节点。
这些节点用于表示从 Blockly 生成的 Python 代码中提取的密码算法结构。
"""

from dataclasses import dataclass, field
from typing import List, Optional
from enum import Enum, auto


class MCLOpType(Enum):
    """MCL 操作类型枚举"""
    
    # 逻辑运算
    AND = auto()       # 与
    OR = auto()        # 或
    XOR = auto()       # 异或
    NOT = auto()       # 取反
    AND_XOR = auto()   # 与后异或
    OR_AND = auto()    # 或后与
    XOR_XOR = auto()   # 双异或
    
    # 移位运算
    SHL = auto()       # 逻辑左移
    SHR = auto()       # 逻辑右移
    ROTL = auto()      # 循环左移
    ROTR = auto()      # 循环右移
    ROTL_XOR = auto()  # 循环左移后异或
    ROTL_AND = auto()  # 循环左移后与
    
    # S盒
    SBOX = auto()      # S盒查表
    SBOX_4X4 = auto()  # 4x4 S盒
    
    # 算术运算
    ADD = auto()       # 加法 (模 2^32)
    SUB = auto()       # 减法 (模 2^32)
    MUL_MOD = auto()   # 模乘
    
    # SM3 专用函数
    SM3_P0 = auto()    # SM3 P0 变换
    SM3_P1 = auto()    # SM3 P1 变换
    SM3_FF0 = auto()   # SM3 FF0 (j < 16)
    SM3_FF1 = auto()   # SM3 FF1 (j >= 16)
    SM3_GG0 = auto()   # SM3 GG0 (j < 16)
    SM3_GG1 = auto()   # SM3 GG1 (j >= 16)
    
    # 控制流
    FOR = auto()       # 循环
    IF = auto()        # 条件
    
    # 特殊
    ASSIGN = auto()    # 赋值
    RETURN = auto()    # 返回
    FUNCTION_CALL = auto()  # 函数调用


@dataclass
class MCLNode:
    """MCL AST 基础节点"""
    pass


@dataclass
class MCLValue(MCLNode):
    """值节点 (变量或常量)"""
    name: str
    is_const: bool = False
    const_value: Optional[int] = None
    
    def __repr__(self):
        if self.is_const:
            return f"Const({self.const_value})"
        return f"Var({self.name})"


@dataclass
class MCLBinaryOp(MCLNode):
    """二元操作节点"""
    op: MCLOpType
    left: MCLNode
    right: MCLNode
    result: Optional[MCLValue] = None
    
    def __repr__(self):
        return f"BinaryOp({self.op.name}, {self.left}, {self.right})"


@dataclass
class MCLUnaryOp(MCLNode):
    """一元操作节点"""
    op: MCLOpType
    operand: MCLNode
    shift_amount: Optional[int] = None  # 用于移位操作
    result: Optional[MCLValue] = None
    
    def __repr__(self):
        if self.shift_amount is not None:
            return f"UnaryOp({self.op.name}, {self.operand}, shift={self.shift_amount})"
        return f"UnaryOp({self.op.name}, {self.operand})"


@dataclass
class MCLTernaryOp(MCLNode):
    """三元操作节点 (如 SM3 的 FF、GG 函数)"""
    op: MCLOpType
    a: MCLNode
    b: MCLNode
    c: MCLNode
    result: Optional[MCLValue] = None
    
    def __repr__(self):
        return f"TernaryOp({self.op.name}, {self.a}, {self.b}, {self.c})"


@dataclass
class MCLAssignment(MCLNode):
    """赋值节点"""
    target: MCLValue
    value: MCLNode
    
    def __repr__(self):
        return f"Assign({self.target} = {self.value})"


@dataclass
class MCLSboxLookup(MCLNode):
    """S盒查表节点"""
    sbox_name: str
    index: MCLNode
    result: Optional[MCLValue] = None
    
    def __repr__(self):
        return f"SboxLookup({self.sbox_name}[{self.index}])"


@dataclass
class MCLForLoop(MCLNode):
    """循环节点"""
    var: str
    start: int
    end: int
    body: List[MCLNode] = field(default_factory=list)
    
    def __repr__(self):
        return f"For({self.var} in {self.start}..{self.end})"


@dataclass
class MCLIfStmt(MCLNode):
    """条件语句节点"""
    condition: MCLNode
    then_body: List[MCLNode] = field(default_factory=list)
    else_body: List[MCLNode] = field(default_factory=list)
    
    def __repr__(self):
        return f"If(then={len(self.then_body)}, else={len(self.else_body)})"


@dataclass
class MCLFunctionDef(MCLNode):
    """函数定义节点"""
    name: str
    params: List[str] = field(default_factory=list)
    body: List[MCLNode] = field(default_factory=list)
    return_type: str = "mcl_u32"
    
    def __repr__(self):
        return f"Function({self.name}({', '.join(self.params)}))"


@dataclass
class MCLFunctionCall(MCLNode):
    """函数调用节点"""
    name: str
    args: List[MCLNode] = field(default_factory=list)
    result: Optional[MCLValue] = None
    
    def __repr__(self):
        return f"Call({self.name})"


@dataclass
class MCLReturn(MCLNode):
    """返回语句节点"""
    value: MCLNode
    
    def __repr__(self):
        return f"Return({self.value})"


@dataclass
class MCLArrayAccess(MCLNode):
    """数组访问节点"""
    array: str
    index: MCLNode
    
    def __repr__(self):
        return f"ArrayAccess({self.array}[{self.index}])"


@dataclass
class MCLArrayDef(MCLNode):
    """数组定义节点 (如 S盒)"""
    name: str
    size: int
    values: List[int] = field(default_factory=list)
    
    def __repr__(self):
        return f"ArrayDef({self.name}[{self.size}])"


@dataclass
class MCLProgram(MCLNode):
    """MCL 程序节点 (顶层)"""
    name: str
    arrays: List[MCLArrayDef] = field(default_factory=list)
    functions: List[MCLFunctionDef] = field(default_factory=list)
    main_function: Optional[str] = None
    output_words: int = 1  # 输出字数: 1=32bit, 4=128bit(SM4), 8=256bit(SM3)
    param_arrays: List[MCLArrayDef] = field(default_factory=list)  # 外部参数数组

    def __repr__(self):
        return f"Program({self.name}, funcs={len(self.functions)}, out_w={self.output_words})"


# 操作符到 CUDA 函数名的映射
OP_TO_CUDA_FUNC = {
    MCLOpType.AND: 'mcl_and',
    MCLOpType.OR: 'mcl_or',
    MCLOpType.XOR: 'mcl_xor',
    MCLOpType.NOT: 'mcl_not',
    MCLOpType.ROTL: 'mcl_rotl',
    MCLOpType.ROTR: 'mcl_rotr',
    MCLOpType.ADD: 'mcl_add',
    MCLOpType.SM3_P0: 'mcl_sm3_p0',
    MCLOpType.SM3_P1: 'mcl_sm3_p1',
}
