# -*- coding: utf-8 -*-

import csv


def _parse_csv_report(csv_path: str):
    """解析 rddetector 生成的 CSV 报告为结构化结果（纯辅助函数，无框架依赖）"""
    tests = []
    rows = []
    with open(csv_path, 'r', encoding='utf-8') as f:
        reader = csv.reader(f)
        for row in reader:
            rows.append(row)
    if not rows or len(rows) < 2:
        raise RuntimeError('CSV 报告内容不足')
    header = rows[0]
    data_row = rows[1]

    i = 1
    test_index = 1
    while i < len(header) - 1:
        name_p = header[i]
        name_q = header[i + 1] if i + 1 < len(header) else ''

        def _clean(n: str):
            n = (n or '').strip()
            if 'P ' in n:
                n = n.split('P ', 1)[1]
            if 'Q ' in n:
                n = n.split('Q ', 1)[1]
            if n.startswith('['):
                try:
                    idx_end = n.index(']')
                    n = n[idx_end + 1:].strip()
                except Exception:
                    pass
            return n

        test_name = _clean(name_p) or _clean(name_q) or f'Test {test_index}'
        p_value = None
        q_value = None
        try:
            p_value = float(data_row[i]) if data_row[i] not in (None, '') else None
        except Exception:
            p_value = None
        try:
            q_value = float(data_row[i + 1]) if i + 1 < len(data_row) and data_row[i + 1] not in (None, '') else None
        except Exception:
            q_value = None

        tests.append({ 'name': test_name, 'p': p_value, 'q': q_value })
        i += 2
        test_index += 1

    alpha = 0.01
    p_values = [t['p'] for t in tests if t['p'] is not None]
    q_values = [t['q'] for t in tests if t['q'] is not None]
    failed = sum(1 for t in tests if t['p'] is not None and t['p'] < alpha)
    overall_pass = failed == 0

    def _stats(vals):
        if not vals:
            return { 'min': None, 'max': None, 'mean': None }
        return {
            'min': min(vals),
            'max': max(vals),
            'mean': sum(vals) / len(vals)
        }

    summary = {
        'alpha': alpha,
        'failed': failed,
        'pass': overall_pass,
        'totalTests': len(tests),
        'evaluated': len(p_values),
        'passRate': ((len(p_values) - failed) / len(p_values)) if len(p_values) > 0 else None,
        'p': _stats(p_values),
        'q': _stats(q_values)
    }

    return {
        'tests': tests,
        'summary': summary
    }