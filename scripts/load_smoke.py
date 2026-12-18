"""Lightweight concurrent HTTP load smoke benchmark for Vyora API endpoints."""
from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor
import statistics
import sys
import time
import urllib.request


def _hit(url: str) -> float:
    start = time.perf_counter()
    with urllib.request.urlopen(url, timeout=10) as resp:
        resp.read()
        if resp.status >= 400:
            raise RuntimeError(f"{url} returned {resp.status}")
    return (time.perf_counter() - start) * 1000.0


def main() -> int:
    parser = argparse.ArgumentParser(description="Concurrent latency smoke check.")
    parser.add_argument("--base-url", default="http://127.0.0.1:8000")
    parser.add_argument("--requests", type=int, default=50)
    parser.add_argument("--concurrency", type=int, default=10)
    parser.add_argument("--p95-budget-ms", type=float, default=500.0)
    args = parser.parse_args()

    target = f"{args.base_url.rstrip('/')}/api/v1/system"
    with ThreadPoolExecutor(max_workers=args.concurrency) as pool:
        latencies = list(pool.map(_hit, [target] * args.requests))

    latencies.sort()
    p95 = latencies[min(len(latencies) - 1, int(len(latencies) * 0.95))]
    mean_ms = statistics.mean(latencies)
    print(f"Load smoke ({args.requests} reqs @ {args.concurrency} workers): mean={mean_ms:.1f}ms p95={p95:.1f}ms")
    if p95 > args.p95_budget_ms:
        print(f"ERROR: p95 latency {p95:.1f}ms exceeded budget {args.p95_budget_ms:.1f}ms", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
