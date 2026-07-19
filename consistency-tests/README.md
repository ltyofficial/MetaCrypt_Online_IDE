# SHA-256 Test Guide

This directory contains two SHA-256 implementations and their validation materials:

- `SHA256_test.py`: Python implementation
- `SHA256_test.js`: JavaScript implementation
- `SHA256ShortMsg.rsp`: short-message test vectors
- `SHA256LongMsg.rsp`: long-message test vectors
- `run_sha256_vector_tests.py`: main test driver
- `sha256_js_batch_runner.js`: JavaScript batch adapter used by the Python driver

## Purpose

The goal of this test package is to validate both the Python and JavaScript SHA-256 implementations against the official test vectors in `SHA256ShortMsg.rsp` and `SHA256LongMsg.rsp`, and to check whether every produced digest matches the expected value.

The short- and long-message vector files were downloaded from the NIST Cryptographic Algorithm Validation Program secure hashing page:

`https://csrc.nist.gov/projects/cryptographic-algorithm-validation-program/secure-hashing`

## Special Handling For Zero-Length Input

The vector set contains a case with `Len = 0`. Although the vector file shows `Msg = 00`, this test package treats it as an empty message and calls:

```python
Sha256("")
```

This matches the interface of the provided implementation.

## Environment

- Python 3.10 or above
- Node.js 18 or above

## How To Run

Open a terminal in this directory and run:

```bash
python .\run_sha256_vector_tests.py
```

Only this Python command is needed. The script automatically:

- runs the Python implementation directly
- invokes Node.js internally to run the JavaScript implementation
- compares both outputs against all test vectors

## Outputs

After execution, the script produces:

- a console report
- a saved report file: `sha256_test_report.txt`

The generated report includes:

- total number of test vectors
- per-file vector counts
- the `Len = 0` handling rule
- Python implementation result
- JavaScript implementation result
- overall conclusion
- failure details if any mismatch occurs

## Current Verification Result

Under the current environment, the full validation has already been completed:

- total vectors: `129`
- `SHA256ShortMsg`: `65`
- `SHA256LongMsg`: `64`
- Python implementation: `PASS (129/129)`
- JavaScript implementation: `PASS (129/129)`

Conclusion: both implementations match the expected outputs for all test vectors.

---

# SHA-256 测试说明

本目录包含两种语言版本的 SHA-256 实现及其测试程序：

- `SHA256_test.py`：Python 实现
- `SHA256_test.js`：JavaScript 实现
- `SHA256ShortMsg.rsp`：短消息测试向量
- `SHA256LongMsg.rsp`：长消息测试向量
- `run_sha256_vector_tests.py`：主测试脚本
- `sha256_js_batch_runner.js`：由 Python 主脚本调用的 JavaScript 批量测试适配器

## 测试目的

使用 `SHA256ShortMsg.rsp` 和 `SHA256LongMsg.rsp` 两份测试向量，对 Python 与 JavaScript 两个 SHA-256 实现进行逐条验证，判断输出结果是否与测试向量中的期望摘要一致。

上述短消息与长消息测试向量下载自 NIST Cryptographic Algorithm Validation Program 的 secure hashing 页面：

`https://csrc.nist.gov/projects/cryptographic-algorithm-validation-program/secure-hashing`

## 特殊处理说明

测试向量中存在 `Len = 0` 的情况。此时虽然向量文件中显示 `Msg = 00`，但本测试程序会按空消息处理，实际调用方式为：

```python
Sha256("")
```

这样与实现接口要求保持一致。

## 运行环境

- Python 3.10 及以上
- Node.js 18 及以上

## 运行方法

在当前目录打开终端后执行：

```bash
python .\run_sha256_vector_tests.py
```

只需要运行这一条 Python 命令即可。该脚本会自动：

- 直接测试 Python 实现
- 在内部通过 Node.js 调用 JavaScript 实现
- 将两种实现的输出与全部测试向量逐条比对

## 运行结果

脚本运行后会产生两类输出：

- 终端中打印测试报告
- 在当前目录生成报告文件 `sha256_test_report.txt`

报告内容包括：

- 测试向量总数
- 两份向量文件各自的样例数量
- `Len = 0` 的特殊分支说明
- Python 实现测试结果
- JavaScript 实现测试结果
- 总体结论
- 若存在失败样例，则列出失败明细

## 当前验证结论

在当前环境下，本测试程序已完成全量验证：

- 总样例数：`129`
- `SHA256ShortMsg`：`65`
- `SHA256LongMsg`：`64`
- Python 实现：`PASS (129/129)`
- JavaScript 实现：`PASS (129/129)`

结论：两种语言实现对全部参试样例的输出均与测试向量预期一致。
