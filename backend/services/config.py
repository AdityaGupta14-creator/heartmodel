from __future__ import annotations

import os
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
PROJECT_ROOT = BACKEND_DIR.parent


def resolve_artifact_path(filename: str) -> Path:
    """Resolve an existing ML or dataset file without modifying originals.

    Search order:
    1. Explicit `CARDIOPREDICT_MODEL_DIR` environment variable
    2. `backend/model/<filename>` (for standalone backend deployments)
    3. Project root `<PROJECT_ROOT>/<filename>`
    """
    env_dir = os.getenv("CARDIOPREDICT_MODEL_DIR")
    if env_dir:
        candidate = Path(env_dir) / filename
        if candidate.exists():
            return candidate

    local_model_candidate = BACKEND_DIR / "model" / filename
    if local_model_candidate.exists():
        return local_model_candidate

    root_candidate = PROJECT_ROOT / filename
    if root_candidate.exists():
        return root_candidate

    raise FileNotFoundError(f"Required artifact '{filename}' could not be located.")


def get_cors_origins() -> list[str]:
    raw = os.getenv(
        "CARDIOPREDICT_CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173,http://localhost:3000",
    )
    return [origin.strip().rstrip("/") for origin in raw.split(",") if origin.strip()]
