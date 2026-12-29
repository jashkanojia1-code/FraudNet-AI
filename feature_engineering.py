"""Top-level Member 3 entrypoint re-exporting account feature engineering."""

from __future__ import annotations

import json
import sys

from intelligence.ml_engine.feature_engineering import (
    DESCRIPTIVE_FEATURE_COLUMNS,
    FeatureConfig,
    MODEL_FEATURE_COLUMNS,
    build_feature_table,
    extract_account_features,
    select_model_features,
)

__all__ = [
    "FeatureConfig",
    "MODEL_FEATURE_COLUMNS",
    "DESCRIPTIVE_FEATURE_COLUMNS",
    "extract_account_features",
    "build_feature_table",
    "select_model_features",
]


def _cli() -> int:
    """Quick CLI check: pass a CSV path to print extracted account features summary."""
    if len(sys.argv) < 2:
        print(
            json.dumps(
                {
                    "module": "feature_engineering",
                    "model_feature_count": len(MODEL_FEATURE_COLUMNS),
                    "model_features": list(MODEL_FEATURE_COLUMNS),
                },
                indent=2,
            )
        )
        return 0

    import pandas as pd

    csv_path = sys.argv[1]
    tx_df = pd.read_csv(csv_path)
    feat_df = extract_account_features(tx_df)
    print(feat_df.to_json(orient="records", indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(_cli())
