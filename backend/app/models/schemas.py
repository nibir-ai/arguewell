from __future__ import annotations

import uuid
from enum import Enum
from typing import Optional

from pydantic import BaseModel, Field, field_validator


# ── Enums ────────────────────────────────────────────────────────────────────

class NodeType(str, Enum):
    CLAIM = "CLAIM"
    PREMISE = "PREMISE"
    EVIDENCE = "EVIDENCE"
    WARRANT = "WARRANT"


class Stance(str, Enum):
    PRO = "PRO"
    CON = "CON"
    NEUTRAL = "NEUTRAL"


class EdgeRelation(str, Enum):
    SUPPORTS = "SUPPORTS"
    ATTACKS = "ATTACKS"
    QUALIFIES = "QUALIFIES"


class AnalysisMode(str, Enum):
    FAST = "fast"
    THOROUGH = "thorough"


class FeedbackType(str, Enum):
    CORRECT = "CORRECT"
    INCORRECT = "INCORRECT"
    PARTIAL = "PARTIAL"


# ── Request Schemas ───────────────────────────────────────────────────────────

class AnalyzeRequest(BaseModel):
    text: str = Field(..., min_length=50, max_length=5000, description="Argumentative text to analyze")
    mode: AnalysisMode = Field(default=AnalysisMode.FAST, description="Analysis depth")
    generate_counter: bool = Field(default=True, description="Whether to generate counter-arguments")

    @field_validator("text")
    @classmethod
    def strip_text(cls, v: str) -> str:
        return v.strip()


class FeedbackRequest(BaseModel):
    analysis_id: uuid.UUID
    node_id: str
    feedback_type: FeedbackType
    corrected_label: Optional[NodeType] = None


# ── Graph Schemas ─────────────────────────────────────────────────────────────

class AnalysisNode(BaseModel):
    id: str
    type: NodeType
    text: str
    stance: Stance
    confidence: float = Field(..., ge=0.0, le=1.0)
    strength_score: float = Field(..., ge=0.0, le=10.0)


class AnalysisEdge(BaseModel):
    source: str
    target: str
    relation: EdgeRelation


class ArgumentGraph(BaseModel):
    nodes: list[AnalysisNode]
    edges: list[AnalysisEdge]


# ── Counter-Argument Schema ───────────────────────────────────────────────────

class CounterArgument(BaseModel):
    target_node_id: str
    counter_text: str
    reasoning_chain: list[str] = Field(..., min_length=1, max_length=5)
    strength_score: float = Field(..., ge=0.0, le=10.0)


# ── Response Schema ───────────────────────────────────────────────────────────

class AnalysisResult(BaseModel):
    analysis_id: uuid.UUID
    argument_graph: ArgumentGraph
    counter_arguments: list[CounterArgument]
    overall_strength: float = Field(..., ge=0.0, le=10.0)
    processing_time_ms: int


# ── Health Schema ─────────────────────────────────────────────────────────────

class HealthResponse(BaseModel):
    status: str
    environment: str
    device: str
    models_loaded: dict[str, bool]
    redis_ok: bool
    db_ok: bool


# ── History Schema ────────────────────────────────────────────────────────────

class AnalysisSummary(BaseModel):
    analysis_id: uuid.UUID
    preview: str
    overall_strength: float
    mode: str
    created_at: str
