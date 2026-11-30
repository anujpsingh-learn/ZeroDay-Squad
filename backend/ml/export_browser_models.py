"""Export trained Scikit-learn URL and Message models to compact JSON
for zero-network, 100% on-device inference in the Browser PWA and Chrome Extension.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import joblib

ROOT_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = ROOT_DIR.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app.services.url_analyzer import OFFLINE_THREAT_CACHE, TRUSTED_SAFE_DOMAINS  # noqa: E402
from app.services.url_features import (  # noqa: E402
    SHORTENER_DOMAINS,
    SUSPICIOUS_KEYWORDS,
    SUSPICIOUS_TLDS,
    TRUSTED_BRANDS,
    URL_FEATURE_NAMES,
)

ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"
FRONTEND_OUT = REPO_ROOT / "frontend" / "src" / "engine" / "model_weights.js"
EXTENSION_OUT = REPO_ROOT / "extension" / "model_weights.json"


def _export_tree(estimator) -> dict:
    tree = estimator.tree_
    return {
        "children_left": tree.children_left.tolist(),
        "children_right": tree.children_right.tolist(),
        "feature": tree.feature.tolist(),
        "threshold": [round(float(x), 6) for x in tree.threshold.tolist()],
        "prob_pos": [
            round(float(v[0][1] / max(v[0][0] + v[0][1], 1e-9)), 6)
            for v in tree.value.tolist()
        ],
    }


def export_models() -> dict:
    url_path = ARTIFACTS_DIR / "url_model.joblib"
    msg_path = ARTIFACTS_DIR / "message_model.joblib"
    if not url_path.exists() or not msg_path.exists():
        from ml.train_models import train_and_save_models

        train_and_save_models()

    url_model = joblib.load(url_path)
    msg_model = joblib.load(msg_path)

    vec = msg_model.named_steps["tfidf"]
    clf = msg_model.named_steps["clf"]

    vocab = {str(term): int(idx) for term, idx in vec.vocabulary_.items()}
    idf = [round(float(x), 6) for x in vec.idf_.tolist()]
    coef = [round(float(x), 6) for x in clf.coef_[0].tolist()]
    intercept = round(float(clf.intercept_[0]), 6)

    bundle = {
        "engine_version": "v4.2-ondevice-js",
        "url_model": {
            "feature_names": URL_FEATURE_NAMES,
            "trees": [_export_tree(est) for est in url_model.estimators_],
            "suspicious_tlds": sorted(SUSPICIOUS_TLDS),
            "suspicious_keywords": SUSPICIOUS_KEYWORDS,
            "shortener_domains": sorted(SHORTENER_DOMAINS),
            "trusted_brands": TRUSTED_BRANDS,
            "trusted_safe_domains": sorted(TRUSTED_SAFE_DOMAINS),
            "offline_threat_cache": OFFLINE_THREAT_CACHE,
        },
        "message_model": {
            "vocabulary": vocab,
            "idf": idf,
            "coef": coef,
            "intercept": intercept,
            "sublinear_tf": True,
            "ngram_range": [1, 2],
        },
    }

    payload = json.dumps(bundle, separators=(",", ":"))
    FRONTEND_OUT.parent.mkdir(parents=True, exist_ok=True)
    FRONTEND_OUT.write_text(f"export default {payload};\n", encoding="utf-8")

    EXTENSION_OUT.parent.mkdir(parents=True, exist_ok=True)
    EXTENSION_OUT.write_text(payload, encoding="utf-8")

    return {
        "frontend_bytes": FRONTEND_OUT.stat().st_size,
        "extension_bytes": EXTENSION_OUT.stat().st_size,
        "url_trees": len(bundle["url_model"]["trees"]),
        "msg_vocab_size": len(vocab),
    }


if __name__ == "__main__":
    info = export_models()
    print(json.dumps(info, indent=2))
