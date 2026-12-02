#!/usr/bin/env python3
"""
Run every backend check in sequence and print a summary.

    pip install -r requirements-dev.txt
    python scripts/check_all.py
"""
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
CHECKS = [
    ("Optimize sample-data validation (solver + scenarios)", "validate_optimize.py"),
    ("Analytics sample-data verification (clean + ML + forecast)", "verify_analytics.py"),
    ("Merged-app HTTP smoke test (both demos + CORS)", "smoke_test.py"),
    ("Frontend <-> backend route contract (static)", "check_contract.py"),
]

results = []
for title, script in CHECKS:
    print(f"\n{'#' * 72}\n# {title}\n{'#' * 72}", flush=True)
    code = subprocess.run([sys.executable, str(HERE / script)]).returncode
    results.append((title, code == 0))

print("\n" + "=" * 72)
for title, ok in results:
    print(f"  {'PASS' if ok else 'FAIL'}  {title}")
print("=" * 72)
sys.exit(0 if all(ok for _, ok in results) else 1)
