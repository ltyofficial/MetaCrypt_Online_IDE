# -*- coding: utf-8 -*-
"""
MCL AST 定义

定义 MCL 元密码语言的抽象语法树节点。
这些节点用于表示从 Blockly 生成的 Python 代码中提取的密码算法结构。
"""

from dataclasses import dataclass, field
from typing import List, Optional, Union, Any
from enum import Enum, auto


class MCLOpType(Enum):
    """MCL 操作类型"""
    # 逻辑运算
    AND = auto()
    OR = auto()
    XOR = auto()
    NOT = auto()
    AND_XOR = auto()
    OR_AND = auto()
    XOR_XOR = auto()
    
    # 移位运算
    SHL = auto()      # 逻辑左移
    SHR = auto()      # 逻辑右移
    ROTL = auto()     # 循环左移
    ROTR = auto()     # 循环右移
    ROTL_XOR = auto() # 循环左移后异或
    ROTL_AND = auto() # 循环左移后与
    
    # S盒
    SBOX = auto()
    SBOX_4X4 = auto()
    
    # 算术
    ADD = auto()
    SUB = auto()
    MUL_MOD = auto()
    
    # SM3 专用
    SM3_P0 = auto()
    SM3_P1 = auto()
    SM3_FF0 = auto()
    SM3_FF1 = auto()
    SM3_GG0 = auto()
    SM3_GG1 = auto()
    
    # 控制流
    FOR = auto()
    IF = auto()
    
    # 特殊
    ASSIGN = auto()
    RETURN = auto()
    FUNCTION_CALL = auto()


@dataclass
class MCLNode:
    """MCL AST 基础节点"""
    pass


@dataclass
class MCLValue(MCLNode):
    """值节点：变量或常量"""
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
    """三元操作节点（如 SM3 的 FF、GG 函数）"""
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
        return f"For({self.var} in {self.start}..{self.end}, body={len(self.body)} stmts)"


@dataclass
class MCLIfStmt(MCLNode):
    """条件语句节点"""
    condition: MCLNode
    then_body: List[MCLNode] = field(default_factory=list)
    else_body: List[MCLNode] = field(default_factory=list)
    
    def __repr__(self):
        return f"If(cond={self.condition}, then={len(self.then_body)}, else={len(self.else_body)})"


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
        return f"Call({self.name}({', '.join(str(a) for a in self.args)}))"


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
    """数组定义节点（如 S盒）"""
    name: str
    size: int
    values: List[int] = field(default_factory=list)
    
    def __repr__(self):
        return f"ArrayDef({self.name}[{self.size}])"


@dataclass
class MCLProgram(MCLNode):
    """MCL 程序节点（顶层）"""
    name: str
    arrays: List[MCLArrayDef] = field(default_factory=list)
    functions: List[MCLFunctionDef] = field(default_factory=list)
    main_function: Optional[str] = None
    
    def __repr__(self):
        return f"Program({self.name}, arrays={len(self.arrays)}, funcs={len(self.functions)})"


# 操作符到 CUDA 函数名的映射
OP_TO_CUDA_FUNC = {
    MCLOpType.AND: 'mcl_and',
    MCLOpType.OR: 'mcl_or',
    MCLOpType.XOR: 'mcl_xor',
    MCLOpType.NOT: 'mcl_not',
    MCLOpType.AND_XOR: 'mcl_and_xor',
    MCLOpType.OR_AND: 'mcl_or_and',
    MCLOpType.XOR_XOR: 'mcl_xor_xor',
    MCLOpType.SHL: 'mcl_shl',
    MCLOpType.SHR: 'mcl_shr',
    MCLOpType.ROTL: 'mcl_rotl',
    MCLOpType.ROTR: 'mcl_rotr',
    MCLOpType.ROTL_XOR: 'mcl_rotl_xor',
    MCLOpType.ROTL_AND: 'mcl_rotl_and',
    MCLOpType.SBOX: 'mcl_sbox_lookup',
    MCLOpType.SBOX_4X4: 'mcl_sbox_4x4',
    MCLOpType.ADD: 'mcl_add',
    MCLOpType.SUB: 'mcl_sub',
    MCLOpType.MUL_MOD: 'mcl_mul_mod',
    MCLOpType.SM3_P0: 'mcl_sm3_p0',
    MCLOpType.SM3_P1: 'mcl_sm3_p1',
    MCLOpType.SM3_FF0: 'mcl_sm3_ff0',
    MCLOpType.SM3_FF1: 'mcl_sm3_ff1',
    MCLOpType.SM3_GG0: 'mcl_sm3_gg0',
    MCLOpType.SM3_GG1: 'mcl_sm3_gg1',
}

# CUDA 函数名到需要的 primitive 名称
CUDA_FUNC_TO_PRIMITIVE = {
    'mcl_and': 'and',
    'mcl_or': 'or',
    'mcl_xor': 'xor',
    'mcl_not': 'not',
    'mcl_and_xor': 'and_xor',
    'mcl_or_and': 'or_and',
    'mcl_xor_xor': 'xor_xor',
    'mcl_shl': 'shl',
    'mcl_shr': 'shr',
    'mcl_rotl': 'rotl',
    'mcl_rotr': 'rotr',
    'mcl_rotl_xor': 'rotl_xor',
    'mcl_rotl_and': 'rotl_and',
    'mcl_sbox_lookup': 'sbox',
    'mcl_sbox_4x4': 'sbox_4x4',
    'mcl_add': 'add',
    'mcl_sub': 'sub',
    'mcl_mul_mod': 'mul_mod',
    'mcl_sm3_p0': 'sm3_p0',
    'mcl_sm3_p1': 'sm3_p1',
    'mcl_sm3_ff0': 'sm3_ff0',
    'mcl_sm3_ff1': 'sm3_ff1',
    'mcl_sm3_gg0': 'sm3_gg0',
    'mcl_sm3_gg1': 'sm3_gg1',
}
