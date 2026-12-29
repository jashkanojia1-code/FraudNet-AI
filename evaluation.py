"""Top-level Member 3 entrypoint for synthetic benchmark and evaluation."""

from __future__ import annotations

import json
import sys

from intelligence.ml_engine.evaluation import (
    EvalConfig,
    compute_classification_metrics,
    evaluate_minimum_test_matrix,
    evaluate_predictions,
    run_time_aware_benchmark,
    save_benchmark_artifacts,
)

__all__ = [
    "EvalConfig",
    "compute_classification_metrics",
    "evaluate_minimum_test_matrix",
    "evaluate_predictions",
    "run_time_aware_benchmark",
    "save_benchmark_artifacts",
]


def _cli() -> int:
    report = run_time_aware_benchmark()
    if "--save" in sys.argv:
        saved = save_benchmark_artifacts(report)
        report["saved_artifacts"] = saved
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(_cli())
