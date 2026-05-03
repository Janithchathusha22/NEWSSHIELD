import os
os.environ['TF_CPP_MIN_LOG_LEVEL'] = '2'

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import tensorflow as tf
import pickle
import numpy as np
from lime.lime_text import LimeTextExplainer
from utils import clean_text, detect_scam, detect_absurdity   # ← UPDATED

app = FastAPI(title="NewsAgent Fake News Detector")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Artifacts Load ──────────────────────────────────────────
try:
    model = tf.keras.models.load_model('model/saved_model.h5')
    with open('model/tokenizer.pickle', 'rb') as f:
        tokenizer = pickle.load(f)
    print("✅ Model and Tokenizer loaded successfully!")
except Exception as e:
    print(f"❌ Error loading files: {e}")
    raise

# WELFake Dataset: 0 = Fake, 1 = Real
explainer = LimeTextExplainer(class_names=['Fake', 'Real'])

MAX_LEN = 300


class NewsInput(BaseModel):
    text: str


def predictor(texts: list) -> np.ndarray:
    """
    LIME predictor function.
    [P(Fake), P(Real)] array return කරනවා — shape: (N, 2)
    """
    sequences = tokenizer.texts_to_sequences(texts)
    padded = tf.keras.preprocessing.sequence.pad_sequences(
        sequences, maxlen=MAX_LEN
    )
    preds = model.predict(padded, verbose=0)   # shape: (N, 1)
    p_real = preds.flatten()
    p_fake = 1.0 - p_real
    return np.column_stack((p_fake, p_real))   # shape: (N, 2)


def hybrid_predict(ml_prob_real: float, combined_score: float, rule_count: int = 0) -> dict:
    """
    Tiered hybrid decision — rule_count ද consider කරනවා.

    High   (score >= 0.40) OR (3+ rules fired) → Rule-based wins, ML ignore
    Medium (score >= 0.20) OR (2 rules fired)  → 70/30 blend (rules heavy)
    Low    (score <  0.20) AND (0-1 rules)     → Pure ML
    """
    # 3+ rules fired = strong signal, ML override
    is_high   = combined_score >= 0.40 or rule_count >= 3
    is_medium = (combined_score >= 0.20 or rule_count >= 2) and not is_high

    if is_high:
        label = "Fake"
        confidence = max(combined_score, 0.75)   # min 75% confidence when high
        combined_real = 1.0 - confidence

    elif is_medium:
        # 70% weight to rules, 30% to ML
        combined_fake = 0.70 * combined_score + 0.30 * (1.0 - ml_prob_real)
        combined_real = 1.0 - combined_fake
        label = "Real" if combined_real > 0.5 else "Fake"
        confidence = combined_real if label == "Real" else combined_fake

    else:
        combined_real = ml_prob_real
        label = "Real" if combined_real > 0.5 else "Fake"
        confidence = combined_real if label == "Real" else (1.0 - combined_real)

    return {
        "label": label,
        "confidence": confidence,
        "ml_prob_real": ml_prob_real,
        "combined_real_prob": combined_real,
    }


@app.post("/predict")
async def predict_news(input_data: NewsInput):
    original_text = input_data.text
    cleaned = clean_text(original_text)

    # ── 1. ML Prediction ──────────────────────────────────
    seq = tokenizer.texts_to_sequences([cleaned])
    padded = tf.keras.preprocessing.sequence.pad_sequences(
        seq, maxlen=MAX_LEN
    )
    ml_prob_real = float(model.predict(padded, verbose=0)[0][0])

    # ── 2. Scam + Absurdity Detection ─────────────────────
    scam_result      = detect_scam(original_text)
    absurdity_result = detect_absurdity(original_text)   # ← NEW

    # Highest risk score wins + total rule count
    combined_score = max(scam_result["score"], absurdity_result["score"])
    total_rules    = len(scam_result["matched_rules"]) + len(absurdity_result["matched_rules"])

    # ── 3. Hybrid Decision ────────────────────────────────
    hybrid = hybrid_predict(ml_prob_real, combined_score, rule_count=total_rules)

    # ── 4. LIME Explanation ───────────────────────────────
    exp = explainer.explain_instance(
        cleaned,
        predictor,
        num_features=6,
        labels=[0, 1]
    )

    predicted_label_idx = 1 if hybrid["label"] == "Real" else 0
    lime_features = exp.as_list(label=predicted_label_idx)

    # Merge triggered rules from both detectors
    all_triggered_rules = scam_result["matched_rules"] + [
        f"[absurdity] {r}" for r in absurdity_result["matched_rules"]
    ]

    return {
        "prediction": hybrid["label"],
        "confidence": f"{hybrid['confidence']:.2%}",

        "analysis": {
            "ml_model": {
                "raw_prob_real": f"{ml_prob_real:.4f}",
                "verdict": "Real" if ml_prob_real > 0.5 else "Fake",
                "note": "WELFake political news model"
            },
            "scam_detector": {
                "score": scam_result["score"],
                "risk_level": scam_result["risk_level"],
                "triggered_rules": scam_result["matched_rules"]
            },
            "absurdity_detector": {                          # ← NEW block
                "score": absurdity_result["score"],
                "risk_level": absurdity_result["risk_level"],
                "triggered_rules": absurdity_result["matched_rules"]
            },
            "combined_score": round(combined_score, 4),     # ← NEW
            "hybrid_prob_real": f"{hybrid['combined_real_prob']:.4f}"
        },

        "explanation": lime_features,
        "explanation_note": (
            f"LIME shows which words pushed the ML model toward '{hybrid['label']}'. "
            f"Rule-based detectors also contributed — see analysis block."
        )
    }


@app.get("/health")
async def health():
    return {"status": "ok"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)