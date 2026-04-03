"""
Argument Strength Scorer

Mock mode: Rule-based scoring using lexical richness heuristics.
Production mode: RoBERTa + regression head ONNX inference.
"""

import logging
import math
import os
import re

import numpy as np

from app.core.config import get_settings
from app.ml.argmining import MinedSegment

logger = logging.getLogger(__name__)
settings = get_settings()

_ort_scorer = None
_scorer_tokenizer = None
_use_onnx_scorer: bool = False

# Hedging words lower confidence in scoring
_HEDGES = re.compile(
    r"\b(might|may|could|possibly|perhaps|somewhat|appears|seems|likely|probably)\b",
    re.IGNORECASE,
)
# Strong assertion words boost score
_STRONG = re.compile(
    r"\b(clearly|obviously|undeniably|certainly|definitely|proven|established|"
    r"demonstrates|shows|confirms|evidence|data|research|study)\b",
    re.IGNORECASE,
)


def load_scorer_model() -> None:
    global _ort_scorer, _scorer_tokenizer, _use_onnx_scorer

    model_dir = os.path.join(settings.model_path, "scorer")
    onnx_path = os.path.join(model_dir, "model.onnx")
    tokenizer_path = os.path.join(model_dir, "tokenizer")

    if os.path.exists(onnx_path) and os.path.exists(tokenizer_path):
        try:
            import onnxruntime as ort
            from transformers import AutoTokenizer

            logger.info("Loading Scorer ONNX model...")
            providers = (
                ["CUDAExecutionProvider", "CPUExecutionProvider"]
                if settings.device == "cuda"
                else ["CPUExecutionProvider"]
            )
            _ort_scorer = ort.InferenceSession(onnx_path, providers=providers)
            _scorer_tokenizer = AutoTokenizer.from_pretrained(tokenizer_path)
            _use_onnx_scorer = True
            logger.info("✅ Scorer ONNX model loaded")
        except Exception as e:
            logger.warning(f"Scorer ONNX load failed, using mock: {e}")
            _use_onnx_scorer = False
    else:
        logger.info("No scorer ONNX model found — using mock strength scoring")
        _use_onnx_scorer = False


def _onnx_score(text: str) -> float:
    enc = _scorer_tokenizer(
        text,
        return_tensors="np",
        truncation=True,
        max_length=256,
        padding="max_length",
    )
    inputs = {"input_ids": enc["input_ids"].astype(np.int64),
               "attention_mask": enc["attention_mask"].astype(np.int64)}
    out = _ort_scorer.run(None, inputs)[0]  # (1, 1)
    # sigmoid * 10 from regression head
    raw = float(out[0][0])
    return round(min(max(1.0 / (1.0 + math.exp(-raw)) * 10.0, 0.0), 10.0), 2)


def _mock_score(text: str) -> float:
    """Heuristic strength score 0–10."""
    words = text.split()
    word_count = len(words)

    # Lexical features
    hedge_count = len(_HEDGES.findall(text))
    strong_count = len(_STRONG.findall(text))

    # Length bonus (longer = more detail, up to a point)
    length_score = min(word_count / 30.0, 1.0) * 3.0

    # Evidence bonus
    evidence_score = min(strong_count * 0.8, 3.0)

    # Hedging penalty
    hedge_penalty = min(hedge_count * 0.5, 2.0)

    # Sentence complexity proxy
    comma_count = text.count(",")
    complexity = min(comma_count * 0.3, 1.5)

    raw = length_score + evidence_score + complexity - hedge_penalty + 2.0
    return round(min(max(raw, 1.0), 9.5), 2)


def score_segment(segment: MinedSegment) -> float:
    if _use_onnx_scorer:
        return _onnx_score(segment.text)
    return _mock_score(segment.text)


def score_overall(segments: list[MinedSegment], scores: list[float]) -> float:
    if not scores:
        return 0.0
    # Weighted average: claims have 2x weight
    from app.models.schemas import NodeType
    weights = [2.0 if s.type == NodeType.CLAIM else 1.0 for s in segments]
    total = sum(w * sc for w, sc in zip(weights, scores))
    return round(total / sum(weights), 2)
