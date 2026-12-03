from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services.model_registry import ModelRegistryService


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Inspect stored evaluation report for a registered Decision Tree model version."
    )
    parser.add_argument("--version", required=False, help="Model version identifier (defaults to active)")
    args = parser.parse_args()

    registry = ModelRegistryService()
    if args.version:
        entry = registry.get_model(args.version)
        if not entry:
            print(json.dumps({"error": f"Model version '{args.version}' not found."}))
            return 1
        print(json.dumps(entry["evaluation"], indent=2))
        return 0

    active = registry.get_active_model()
    if not active:
        print(json.dumps({"status": "MODEL_NOT_READY", "message": "No active model registered."}))
        return 1

    meta, _ = active
    print(json.dumps(meta["evaluation"], indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
