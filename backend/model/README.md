# Model Artifacts Directory

By default, the FastAPI backend resolves the original trained `.pkl` artifacts (`LR.pkl`, `scaler.pkl`, `columns.pkl`) and `heart.csv` directly from the project root (`MODEL_DIR`) without modifying or copying over the original files.

If you deploy `backend/` standalone, copy `LR.pkl`, `scaler.pkl`, `columns.pkl`, and `heart.csv` into this directory or set `CARDIOPREDICT_MODEL_DIR`.
