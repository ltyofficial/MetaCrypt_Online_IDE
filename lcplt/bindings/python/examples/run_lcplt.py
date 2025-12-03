#!/usr/bin/env python3
"""Minimal runnable example for the LC-PLT GPU extension."""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

import lcplt_py

SCHEME_MAP = {
    "auto": int(lcplt_py.LCPLT_SCHEME_AUTO),
    "a": int(lcplt_py.LCPLT_SCHEME_A),
    "b": int(lcplt_py.LCPLT_SCHEME_B),
}


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="LC-PLT CUDA linear complexity demo")
    parser.add_argument("file", type=Path, help="Binary stream to test (.bin/.dat/etc)")
    parser.add_argument("--block-length", "-m", type=int, default=5000, help="Block length m")
    parser.add_argument("--scheme", choices=SCHEME_MAP.keys(), default="auto", help="Kernel scheme hint")
    parser.add_argument("--bit-length", type=int, default=None, help="Effective bits, defaults to whole file")
    parser.add_argument(
        "--drop-tail",
        action="store_true",
        help="Drop trailing bits so length is divisible by block-length",
    )
    parser.add_argument("--json", action="store_true", help="Emit JSON instead of plain text")
    parser.add_argument("--repeat", type=int, default=1, help="Repeat the run for crude benchmarking")
    return parser.parse_args()


def compute_bit_length(total_bits: int, block_len: int, user_bits: int | None, drop_tail: bool) -> int:
    bit_len = user_bits if user_bits is not None else total_bits
    if bit_len > total_bits:
        raise ValueError("bit_length cannot exceed bits contained in file")
    if drop_tail:
        bit_len = (bit_len // block_len) * block_len
    if bit_len == 0 or bit_len % block_len != 0:
        raise ValueError("Bit length must be a multiple of block-length; consider --drop-tail")
    return bit_len


def main() -> None:
    args = parse_args()
    data = args.file.read_bytes()
    if not data:
        raise SystemExit("Input file is empty")

    total_bits = len(data) * 8
    bit_length = compute_bit_length(total_bits, args.block_length, args.bit_length, args.drop_tail)
    scheme_val = SCHEME_MAP[args.scheme]

    last_result = None
    start = time.perf_counter()
    for i in range(args.repeat):
        result = lcplt_py.run_bytes(data, block_length=args.block_length, scheme=scheme_val, bit_length=bit_length)
        last_result = result
    total = time.perf_counter() - start

    if last_result is None:
        raise SystemExit("Execution failed: no result produced")

    last_result["bit_length"] = bit_length
    last_result["repeat"] = args.repeat
    last_result["wall_time_sec"] = total

    if args.json:
        json.dump(last_result, sys.stdout, ensure_ascii=False, indent=2)
        sys.stdout.write("\n")
        return

    print(f"File: {args.file}")
    print(f"Bit length (effective/total): {bit_length} / {total_bits}")
    print(f"Block length m: {args.block_length}, scheme: {args.scheme}")
    print(f"P-value: {last_result['p_value']:.6f}, Q-value: {last_result['q_value']:.6f}")
    print("Histogram: [" + ", ".join(f"{v:.0f}" for v in last_result["histogram"]) + "]")
    timings = last_result["timings"]
    print(
        "GPU timings (ms): total={total:.2f} h2d={h2d:.2f} kernel={kernel:.2f} d2h={d2h:.2f}".format(
            total=timings["total_ms"],
            h2d=timings["h2d_ms"],
            kernel=timings["kernel_ms"],
            d2h=timings["d2h_ms"],
        )
    )
    if args.repeat > 1:
        print(f"Repeated {args.repeat} runs in {total:.3f}s")
if __name__ == "__main__":
    main()
