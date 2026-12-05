"""Chromium 반복 시험 로그의 누락을 포함해 95백분위 수용 기준을 검사한다."""
import json
import math
from pathlib import Path
import sys


def p95(values):
    ordered = sorted(math.inf if value is None else value for value in values)
    return ordered[math.ceil(len(ordered) * 0.95) - 1]


def main(files):
    rows = []
    failures = 0
    for name in files:
        for line in Path(name).read_text().splitlines():
            if line.startswith("VOICE_TIMING "):
                rows.append(json.loads(line.removeprefix("VOICE_TIMING ")))
            elif " ✘ " in line:
                failures += 1
    total = len(rows) + failures
    if total < 20:
        raise SystemExit("At least 20 trials required")
    first = p95([row["firstMs"] for row in rows] + [None] * failures)
    polish = p95([row["polishMs"] for row in rows] + [None] * failures)
    changed = [row["changedMs"] for row in rows if row["changed"]]
    changed_p95 = p95(changed) if changed else math.inf
    qwen = p95([row["qwenMs"] for row in rows] + [None] * failures)
    print(f"trials={total} first_p95_ms={first} polish_p95_ms={polish} "
          f"changed={len(changed)} changed_p95_ms={changed_p95} qwen_p95_ms={qwen} missing={failures + sum(row['polishMs'] is None for row in rows)}")
    return int(first > 1000 or polish > 2000 or changed_p95 > 2000)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
