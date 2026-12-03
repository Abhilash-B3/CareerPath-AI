from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.schemas.training import DatasetProvenance, DecisionTreeConfig, TrainModelRequest
from app.services.training_service import run_training_pipeline


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Validate and train CareerPath AI Decision Tree model on an authorized dataset."
    )
    parser.add_argument("--dataset", required=True, help="Path to CSV or JSON training dataset")
    parser.add_argument("--dataset-id", required=True, help="Unique dataset identifier")
    parser.add_argument("--dataset-version", default="1.0.0", help="Dataset semantic version")
    parser.add_argument("--source-name", required=True, help="Authoritative source name")
    parser.add_argument(
        "--source-type",
        choices=[
            "institutional_outcomes",
            "licensed_public_dataset",
            "curated_authorized_dataset",
        ],
        required=True,
        help="Authorized dataset provenance type",
    )
    parser.add_argument("--license", required=True, help="License or authorization note")
    parser.add_argument("--occupational-proxy", action="store_true", help="Flag if occupational benchmark proxy")
    parser.add_argument("--max-depth", type=int, default=5)
    parser.add_argument("--min-samples-leaf", type=int, default=2)
    parser.add_argument("--tune", action="store_true", help="Run GridSearchCV on training fold")
    args = parser.parse_args()

    req = TrainModelRequest(
        provenance=DatasetProvenance(
            dataset_identifier=args.dataset_id,
            dataset_version=args.dataset_version,
            source_name=args.source_name,
            source_type=args.source_type,
            license_or_permission=args.license,
            is_occupational_proxy=args.occupational_proxy,
        ),
        dataset_path=args.dataset,
        config=DecisionTreeConfig(
            max_depth=args.max_depth,
            min_samples_leaf=args.min_samples_leaf,
            tune_hyperparameters=args.tune,
        ),
        allow_synthetic_test_fixture=False,
    )

    result = run_training_pipeline(req)
    print(json.dumps(result.model_dump(), indent=2))
    return 0 if result.status == "completed" else 1


if __name__ == "__main__":
    raise SystemExit(main())
