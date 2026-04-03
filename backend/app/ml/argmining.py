"""
Argument Mining Inference Wrapper

Mock mode: Deterministic sentence-level B-I-O tagging using seeded heuristics.
Production mode: ONNX Runtime inference with fine-tuned RoBERTa.

To switch to production:
  1. Place model files at $MODEL_PATH/argmining/model.onnx and tokenizer/
  2. Set DEVICE=cpu or DEVICE=cuda in .env
  3. Restart the backend — the loader auto-detects ONNX files.
"""

import logging
import os
import re
import uuid
from dataclasses import dataclass
from typing import Optional

import numpy as np

from app.core.config import get_settings
from app.models.schemas import NodeType, Stance

logger = logging.getLogger(__name__)
settings = get_settings()

# B-I-O label set (indices)
LABEL2ID = {
    "O": 0,
    "B-CLAIM": 1, "I-CLAIM": 2,
    "B-PREMISE": 3, "I-PREMISE": 4,
    "B-EVIDENCE": 5, "I-EVIDENCE": 6,
    "B-WARRANT": 7, "I-WARRANT": 8,
}
ID2LABEL = {v: k for k, v in LABEL2ID.items()}

# Priority order for type assignment
TYPE_PRIORITY = [NodeType.CLAIM, NodeType.WARRANT, NodeType.PREMISE, NodeType.EVIDENCE]


@dataclass
class MinedSegment:
    id: str
    type: NodeType
    text: str
    stance: Stance
    confidence: float
    strength_score: float  # raw, pre-scorer


# ── ONNX Loader ──────────────────────────────────────────────────────────────

_ort_session = None
_tokenizer = None
_use_onnx: bool = False


def load_argmining_model() -> None:
    global _ort_session, _tokenizer, _use_onnx

    model_dir = os.path.join(settings.model_path, "argmining")
    onnx_path = os.path.join(model_dir, "model.onnx")
    tokenizer_path = os.path.join(model_dir, "tokenizer")

    if os.path.exists(onnx_path) and os.path.exists(tokenizer_path):
        try:
            import onnxruntime as ort
            from transformers import AutoTokenizer

            logger.info("Loading ArgMining ONNX model...")
            providers = ["CUDAExecutionProvider", "CPUExecutionProvider"] if settings.device == "cuda" else ["CPUExecutionProvider"]
            _ort_session = ort.InferenceSession(onnx_path, providers=providers)
            _tokenizer = AutoTokenizer.from_pretrained(tokenizer_path)
            _use_onnx = True
            logger.info("✅ ArgMining ONNX model loaded")
        except Exception as e:
            logger.warning(f"ONNX load failed, falling back to mock: {e}")
            _use_onnx = False
    else:
        logger.info("No ONNX model found — using mock ArgMining inference")
        _use_onnx = False


# ── ONNX Inference ────────────────────────────────────────────────────────────

def _onnx_infer(text: str) -> list[MinedSegment]:
    """Run real ONNX inference on the input text."""
    encoding = _tokenizer(
        text,
        return_tensors="np",
        truncation=True,
        max_length=512,
        padding="max_length",
    )
    inputs = {
        "input_ids": encoding["input_ids"].astype(np.int64),
        "attention_mask": encoding["attention_mask"].astype(np.int64),
    }
    if "token_type_ids" in encoding:
        inputs["token_type_ids"] = encoding["token_type_ids"].astype(np.int64)

    logits = _ort_session.run(["logits"], inputs)[0]  # (1, seq_len, num_labels)
    probs = _softmax(logits[0])  # (seq_len, num_labels)
    pred_ids = np.argmax(probs, axis=-1)

    tokens = _tokenizer.convert_ids_to_tokens(encoding["input_ids"][0])
    return _bio_to_segments(tokens, pred_ids, probs, encoding["attention_mask"][0])


def _softmax(x: np.ndarray) -> np.ndarray:
    e = np.exp(x - np.max(x, axis=-1, keepdims=True))
    return e / e.sum(axis=-1, keepdims=True)


def _bio_to_segments(
    tokens: list[str],
    pred_ids: np.ndarray,
    probs: np.ndarray,
    attention_mask: np.ndarray,
) -> list[MinedSegment]:
    segments: list[MinedSegment] = []
    current_type: Optional[str] = None
    current_tokens: list[str] = []
    current_confs: list[float] = []

    def flush():
        if current_type and current_tokens:
            text = _tokens_to_text(current_tokens)
            node_type = NodeType(current_type.split("-")[1])
            conf = float(np.mean(current_confs))
            segments.append(MinedSegment(
                id=f"node_{len(segments)}_{uuid.uuid4().hex[:6]}",
                type=node_type,
                text=text,
                stance=_infer_stance(text),
                confidence=conf,
                strength_score=min(conf * 10.0, 9.5),
            ))

    for i, (tid, pid) in enumerate(zip(tokens, pred_ids)):
        if not attention_mask[i] or tid in ["[CLS]", "[SEP]", "<s>", "</s>"]:
            continue
        label = ID2LABEL[pid]
        conf = float(probs[i][pid])

        if label.startswith("B-"):
            flush()
            current_type = label
            current_tokens = [tid]
            current_confs = [conf]
        elif label.startswith("I-") and current_type:
            current_tokens.append(tid)
            current_confs.append(conf)
        else:
            flush()
            current_type = None
            current_tokens = []
            current_confs = []

    flush()
    return segments


def _tokens_to_text(tokens: list[str]) -> str:
    return "".join(t.replace("▁", " ").replace("Ġ", " ") for t in tokens).strip()


# ── Mock Inference ────────────────────────────────────────────────────────────

# Heuristic keyword patterns
_CLAIM_PATTERNS = re.compile(
    r"\b(therefore|thus|hence|conclude|argue|claim|assert|believe|think|"
    r"maintain|contend|is|are|should|must|will)\b",
    re.IGNORECASE,
)
_EVIDENCE_PATTERNS = re.compile(
    r"\b(study|research|data|according|shows|found|percent|reported|"
    r"statistics|survey|experiment|analysis|published)\b",
    re.IGNORECASE,
)
_WARRANT_PATTERNS = re.compile(
    r"\b(because|since|given that|as|assuming|if|when|principle|rule|norm|"
    r"generally|typically|usually|it follows)\b",
    re.IGNORECASE,
)

_STANCE_PRO = re.compile(
    r"\b(support|positive|benefit|advantage|good|effective|improve|success|"
    r"right|correct|valid|true|agree)\b",
    re.IGNORECASE,
)
_STANCE_CON = re.compile(
    r"\b(oppose|negative|harm|disadvantage|bad|ineffective|worsen|failure|"
    r"wrong|incorrect|invalid|false|disagree|however|but|yet|despite|although)\b",
    re.IGNORECASE,
)

_TYPE_ORDER = [NodeType.CLAIM, NodeType.EVIDENCE, NodeType.WARRANT, NodeType.PREMISE]


def _classify_sentence(sentence: str, index: int) -> tuple[NodeType, float]:
    """Heuristic classification with a confidence spread."""
    scores = {
        NodeType.CLAIM: len(_CLAIM_PATTERNS.findall(sentence)) * 0.25,
        NodeType.EVIDENCE: len(_EVIDENCE_PATTERNS.findall(sentence)) * 0.30,
        NodeType.WARRANT: len(_WARRANT_PATTERNS.findall(sentence)) * 0.28,
        NodeType.PREMISE: 0.15,  # fallback baseline
    }
    # First sentence is often the claim
    if index == 0:
        scores[NodeType.CLAIM] += 0.3

    best_type = max(scores, key=lambda k: scores[k])
    raw_score = max(scores.values())
    confidence = min(0.55 + raw_score + (0.01 * index % 5), 0.97)
    return best_type, round(confidence, 4)


def _infer_stance(text: str) -> Stance:
    pro = len(_STANCE_PRO.findall(text))
    con = len(_STANCE_CON.findall(text))
    if con > pro:
        return Stance.CON
    elif pro > con:
        return Stance.PRO
    return Stance.NEUTRAL


def _mock_infer(text: str) -> list[MinedSegment]:
    """Deterministic mock inference: splits into sentences, assigns types."""
    # Split on sentence boundaries
    raw_sentences = re.split(r"(?<=[.!?])\s+", text.strip())
    sentences = [s.strip() for s in raw_sentences if len(s.strip()) > 20]

    if not sentences:
        sentences = [text]

    segments: list[MinedSegment] = []
    for i, sentence in enumerate(sentences[:12]):  # max 12 nodes
        node_type, confidence = _classify_sentence(sentence, i)
        stance = _infer_stance(sentence)
        segments.append(MinedSegment(
            id=f"node_{i}_{uuid.uuid4().hex[:6]}",
            type=node_type,
            text=sentence,
            stance=stance,
            confidence=confidence,
            strength_score=round(confidence * 9.5, 2),
        ))

    return segments


# ── Public API ────────────────────────────────────────────────────────────────

def run_argmining(text: str) -> list[MinedSegment]:
    """Entry point. Dispatches to ONNX or mock depending on loaded state."""
    if _use_onnx:
        return _onnx_infer(text)
    return _mock_infer(text)
