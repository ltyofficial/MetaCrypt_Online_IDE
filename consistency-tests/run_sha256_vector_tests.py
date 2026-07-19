from __future__ import annotations

import importlib.util
import json
import subprocess
import sys
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Iterable


ROOT = Path(__file__).resolve().parent
JS_IMPL = ROOT / "SHA256_test.js"
PY_IMPL = ROOT / "SHA256_test.py"
JS_RUNNER = ROOT / "sha256_js_batch_runner.js"
VECTOR_FILES = [
    ROOT / "SHA256ShortMsg.rsp",
    ROOT / "SHA256LongMsg.rsp",
]
REPORT_FILE = ROOT / "sha256_test_report.txt"


@dataclass(frozen=True)
class TestCase:
    case_id: str
    suite: str
    index: int
    length_bits: int
    raw_msg: str
    expected_digest: str

    @property
    def sha_input(self) -> str:
        # NIST vectors use "00" as a placeholder when Len = 0.
        return "" if self.length_bits == 0 else self.raw_msg


def parse_rsp_file(file_path: Path) -> list[TestCase]:
    cases: list[TestCase] = []
    current_len: int | None = None
    current_msg: str | None = None
    suite_name = file_path.stem

    for line in file_path.read_text(encoding="utf-8").splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or stripped.startswith("["):
            continue
        if "=" not in stripped:
            continue

        key, value = (part.strip() for part in stripped.split("=", 1))
        if key == "Len":
            current_len = int(value)
            current_msg = None
        elif key == "Msg":
            current_msg = value.lower()
        elif key == "MD":
            if current_len is None or current_msg is None:
                raise ValueError(f"向量文件格式不完整: {file_path}")
            expected = value.lower()
            validate_case(file_path, current_len, current_msg, expected)
            case_index = len(cases) + 1
            cases.append(
                TestCase(
                    case_id=f"{suite_name}-{case_index}",
                    suite=suite_name,
                    index=case_index,
                    length_bits=current_len,
                    raw_msg=current_msg,
                    expected_digest=expected,
                )
            )
            current_len = None
            current_msg = None

    return cases


def validate_case(file_path: Path, length_bits: int, raw_msg: str, expected_digest: str) -> None:
    if length_bits < 0:
        raise ValueError(f"出现负长度测试向量: {file_path}")
    if length_bits % 8 != 0:
        raise ValueError(f"当前实现只支持字节对齐输入，发现非 8 位对齐向量: {file_path}")
    if length_bits == 0:
        return
    if len(raw_msg) * 4 != length_bits:
        raise ValueError(
            f"消息长度与 Len 不一致: {file_path}, Len={length_bits}, MsgHexLen={len(raw_msg)}"
        )
    if len(expected_digest) != 64:
        raise ValueError(f"SHA-256 摘要长度异常: {file_path}")


def load_python_impl():
    spec = importlib.util.spec_from_file_location("sha256_python_impl", PY_IMPL)
    if spec is None or spec.loader is None:
        raise RuntimeError("无法加载 Python SHA256 实现")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    if not hasattr(module, "Sha256"):
        raise RuntimeError("Python 实现中未找到 Sha256 函数")
    return module


def words_to_hex(words: Iterable[int]) -> str:
    words_list = list(words)
    if len(words_list) != 8:
        raise ValueError("Sha256 返回值必须是包含 8 个 32 位字的数组")
    return "".join(f"{(int(word) & 0xFFFFFFFF):08x}" for word in words_list)


def run_python_cases(cases: list[TestCase]) -> dict[str, dict[str, str | bool]]:
    module = load_python_impl()
    results: dict[str, dict[str, str | bool]] = {}
    for case in cases:
        try:
            digest = words_to_hex(module.Sha256(case.sha_input))
            results[case.case_id] = {"ok": True, "digest": digest}
        except Exception as exc:  # noqa: BLE001
            results[case.case_id] = {"ok": False, "error": f"{type(exc).__name__}: {exc}"}
    return results


def run_js_cases(cases: list[TestCase]) -> dict[str, dict[str, str | bool]]:
    payload = [{"id": case.case_id, "input": case.sha_input} for case in cases]
    completed = subprocess.run(
        ["node", str(JS_RUNNER), str(JS_IMPL)],
        input=json.dumps(payload, ensure_ascii=True),
        capture_output=True,
        text=True,
        cwd=str(ROOT),
        check=False,
    )
    if completed.returncode != 0:
        raise RuntimeError(
            "JS 测试适配器运行失败:\n"
            f"{completed.stderr.strip() or completed.stdout.strip() or '无输出'}"
        )

    raw_results = json.loads(completed.stdout)
    return {item["id"]: item for item in raw_results}


def build_failures(
    impl_name: str,
    cases: list[TestCase],
    results: dict[str, dict[str, str | bool]],
) -> list[dict[str, str | int]]:
    failures: list[dict[str, str | int]] = []
    for case in cases:
        result = results.get(case.case_id)
        if result is None:
            failures.append(
                {
                    "impl": impl_name,
                    "suite": case.suite,
                    "index": case.index,
                    "len_bits": case.length_bits,
                    "reason": "缺少结果",
                    "expected": case.expected_digest,
                    "actual": "<missing>",
                }
            )
            continue

        if not bool(result.get("ok")):
            failures.append(
                {
                    "impl": impl_name,
                    "suite": case.suite,
                    "index": case.index,
                    "len_bits": case.length_bits,
                    "reason": str(result.get("error", "执行异常")),
                    "expected": case.expected_digest,
                    "actual": "<error>",
                }
            )
            continue

        actual_digest = str(result.get("digest", "")).lower()
        if actual_digest != case.expected_digest:
            failures.append(
                {
                    "impl": impl_name,
                    "suite": case.suite,
                    "index": case.index,
                    "len_bits": case.length_bits,
                    "reason": "摘要不匹配",
                    "expected": case.expected_digest,
                    "actual": actual_digest,
                }
            )
    return failures


def summarize_suite_counts(cases: list[TestCase]) -> dict[str, int]:
    counts: dict[str, int] = {}
    for case in cases:
        counts[case.suite] = counts.get(case.suite, 0) + 1
    return counts


def build_report_text(
    cases: list[TestCase],
    python_failures: list[dict[str, str | int]],
    js_failures: list[dict[str, str | int]],
) -> str:
    suite_counts = summarize_suite_counts(cases)
    total_cases = len(cases)
    python_passed = total_cases - len(python_failures)
    js_passed = total_cases - len(js_failures)
    lines: list[str] = []

    lines.append("SHA-256 Test Report")
    lines.append("=" * 60)
    lines.append(f"Generated At: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    lines.append(f"Total Test Vectors: {total_cases}")
    for suite, count in suite_counts.items():
        lines.append(f"{suite}: {count}")
    lines.append('Zero-Length Rule: Calling Sha256("") when Len = 0')
    lines.append("-" * 60)
    lines.append(
        f"Python Implementation: "
        f"{'PASS' if not python_failures else 'FAIL'} ({python_passed}/{total_cases})"
    )
    lines.append(
        f"JavaScript Implementation: "
        f"{'PASS' if not js_failures else 'FAIL'} ({js_passed}/{total_cases})"
    )
    lines.append(
        "Execution Mode: running this Python script also invokes the JavaScript tests "
        "through Node.js"
    )

    all_failures = python_failures + js_failures
    if not all_failures:
        lines.append("-" * 60)
        lines.append(
            "Conclusion: both implementations match the expected digests for all test vectors."
        )
        return "\n".join(lines) + "\n"

    lines.append("-" * 60)
    lines.append(f"Failure Count: {len(all_failures)}")
    for failure in all_failures[:20]:
        lines.append(
            f"[{failure['impl']}] {failure['suite']} #{failure['index']} "
            f"(Len={failure['len_bits']}): {failure['reason']}"
        )
        lines.append(f"  expected: {failure['expected']}")
        lines.append(f"  actual  : {failure['actual']}")

    if len(all_failures) > 20:
        lines.append(
            f"... {len(all_failures) - 20} more failures are omitted."
        )

    return "\n".join(lines) + "\n"


def write_report(report_text: str) -> None:
    REPORT_FILE.write_text(report_text, encoding="utf-8")


def main() -> int:
    cases: list[TestCase] = []
    for vector_file in VECTOR_FILES:
        cases.extend(parse_rsp_file(vector_file))

    python_results = run_python_cases(cases)
    js_results = run_js_cases(cases)

    python_failures = build_failures("Python", cases, python_results)
    js_failures = build_failures("JavaScript", cases, js_results)

    report_text = build_report_text(cases, python_failures, js_failures)
    write_report(report_text)
    print(report_text, end="")
    print(f"Report file generated: {REPORT_FILE}")
    return 0 if not python_failures and not js_failures else 1


if __name__ == "__main__":
    sys.exit(main())
