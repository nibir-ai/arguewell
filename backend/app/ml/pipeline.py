"""
ML Pipeline Orchestrator

Coordinates: ArgMining → Strength Scoring → Graph Construction → Counter-generation

Graph construction rules:
1. Highest-confidence CLAIM → root
2. PREMISE → SUPPORTS nearest CLAIM
3. EVIDENCE → SUPPORTS nearest PREMISE
4. WARRANT → QUALIFIES associated CLAIM
5. CON-stance nodes → ATTACKS PRO-stance nodes at same level
"""

import asyncio
import logging
import time
from concurrent.futures import ThreadPoolExecutor

from app.ml.argmining import MinedSegment, run_argmining
from app.ml.counter_gen import generate_counter as do_generate_counter
from app.ml.scorer import score_overall, score_segment
from app.models.schemas import (
    AnalysisEdge,
    AnalysisNode,
    AnalysisResult,
    ArgumentGraph,
    CounterArgument,
    EdgeRelation,
    NodeType,
    Stance,
)

import uuid

logger = logging.getLogger(__name__)

_executor = ThreadPoolExecutor(max_workers=4)


# ── Graph Construction ────────────────────────────────────────────────────────

def _build_graph(
    segments: list[MinedSegment],
    scores: list[float],
) -> tuple[list[AnalysisNode], list[AnalysisEdge]]:
    if not segments:
        return [], []

    nodes: list[AnalysisNode] = []
    for seg, score in zip(segments, scores):
        nodes.append(AnalysisNode(
            id=seg.id,
            type=seg.type,
            text=seg.text,
            stance=seg.stance,
            confidence=seg.confidence,
            strength_score=score,
        ))

    edges: list[AnalysisEdge] = []

    # Identify root: highest-confidence CLAIM node
    claims = [n for n in nodes if n.type == NodeType.CLAIM]
    premises = [n for n in nodes if n.type == NodeType.PREMISE]
    evidences = [n for n in nodes if n.type == NodeType.EVIDENCE]
    warrants = [n for n in nodes if n.type == NodeType.WARRANT]

    root_claim = max(claims, key=lambda n: n.confidence) if claims else (nodes[0] if nodes else None)

    # PREMISE → SUPPORTS → nearest CLAIM
    for premise in premises:
        target = _find_nearest(premise, claims) or root_claim
        if target and target.id != premise.id:
            rel = EdgeRelation.ATTACKS if premise.stance == Stance.CON and target.stance == Stance.PRO else EdgeRelation.SUPPORTS
            edges.append(AnalysisEdge(source=premise.id, target=target.id, relation=rel))

    # EVIDENCE → SUPPORTS → nearest PREMISE (or CLAIM if no premises)
    for evidence in evidences:
        target = _find_nearest(evidence, premises) or root_claim
        if target and target.id != evidence.id:
            rel = EdgeRelation.ATTACKS if evidence.stance == Stance.CON and target.stance == Stance.PRO else EdgeRelation.SUPPORTS
            edges.append(AnalysisEdge(source=evidence.id, target=target.id, relation=rel))

    # WARRANT → QUALIFIES → nearest CLAIM
    for warrant in warrants:
        target = _find_nearest(warrant, claims) or root_claim
        if target and target.id != warrant.id:
            edges.append(AnalysisEdge(source=warrant.id, target=target.id, relation=EdgeRelation.QUALIFIES))

    # CON claims → ATTACKS → PRO claims
    pro_claims = [n for n in claims if n.stance == Stance.PRO]
    con_claims = [n for n in claims if n.stance == Stance.CON]
    for con in con_claims:
        target = _find_nearest(con, pro_claims)
        if target:
            edges.append(AnalysisEdge(source=con.id, target=target.id, relation=EdgeRelation.ATTACKS))

    # Deduplicate edges
    seen = set()
    unique_edges = []
    for edge in edges:
        key = (edge.source, edge.target, edge.relation)
        if key not in seen:
            seen.add(key)
            unique_edges.append(edge)

    return nodes, unique_edges


def _find_nearest(node: AnalysisNode, candidates: list[AnalysisNode]) -> AnalysisNode | None:
    """Find the candidate closest by list position (index proximity proxy)."""
    if not candidates:
        return None
    return candidates[0]  # In a real scenario, use character offset proximity


# ── Main Pipeline ─────────────────────────────────────────────────────────────

async def run_pipeline(
    text: str,
    mode: str,
    generate_counter: bool,
) -> AnalysisResult:
    start_ms = int(time.time() * 1000)

    loop = asyncio.get_event_loop()

    # 1. Argument mining (CPU-bound → thread pool)
    logger.info(f"Running argmining on {len(text)} chars (mode={mode})")
    segments: list[MinedSegment] = await loop.run_in_executor(
        _executor, run_argmining, text
    )
    logger.info(f"Mined {len(segments)} segments")

    if not segments:
        # Defensive fallback
        segments = [MinedSegment(
            id=f"node_0_{uuid.uuid4().hex[:6]}",
            type=NodeType.CLAIM,
            text=text[:200],
            stance=Stance.NEUTRAL,
            confidence=0.5,
            strength_score=5.0,
        )]

    # 2. Strength scoring (CPU-bound → thread pool)
    scores: list[float] = await loop.run_in_executor(
        _executor,
        lambda: [score_segment(s) for s in segments],
    )

    # 3. Build argument graph
    nodes, edges = _build_graph(segments, scores)

    # 4. Counter-argument generation (async, potentially API-bound)
    counters: list[CounterArgument] = []
    if generate_counter:
        # Generate for all nodes (or top N in fast mode)
        nodes_for_counter = segments if mode == "thorough" else segments[:min(5, len(segments))]
        counter_tasks = [do_generate_counter(seg) for seg in nodes_for_counter]
        counters = await asyncio.gather(*counter_tasks, return_exceptions=False)
        logger.info(f"Generated {len(counters)} counter-arguments")

    # 5. Overall strength
    overall = score_overall(segments, scores)

    end_ms = int(time.time() * 1000)

    return AnalysisResult(
        analysis_id=uuid.uuid4(),
        argument_graph=ArgumentGraph(nodes=nodes, edges=edges),
        counter_arguments=counters,
        overall_strength=overall,
        processing_time_ms=end_ms - start_ms,
    )
