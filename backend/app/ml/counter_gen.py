"""
Counter-Argument Generator

Production: Google Gemini Flash API with chain-of-thought prompting.
Fallback: Template-based counter-argument generation (no API key needed).
"""

import json
import logging
import random
import re

from app.core.config import get_settings
from app.ml.argmining import MinedSegment
from app.models.schemas import CounterArgument, NodeType, Stance

logger = logging.getLogger(__name__)
settings = get_settings()

_gemini_client = None

SYSTEM_PROMPT = """You are an expert debate coach and critical thinker.
Given the following argument component:
TYPE: {type}
TEXT: {text}
STANCE: {stance}

Generate a counter-argument following this exact JSON schema:
{{
  "counter_text": "The counter-argument in 1-3 sentences",
  "reasoning_chain": ["Logical step 1", "Logical step 2", "Logical step 3"],
  "strength_score": <float 0-10>
}}

Rules:
- Counter must directly address the claim/premise
- Use logical fallacy identification where relevant
- Cite general knowledge, not fabricated sources
- reasoning_chain must show deductive steps
- Return ONLY valid JSON. No preamble, no markdown."""


# ── Template-based fallback ───────────────────────────────────────────────────

_COUNTER_TEMPLATES = {
    NodeType.CLAIM: [
        ("This claim overlooks the complexity of the situation. {text_ref} is an oversimplification that ignores significant counterevidence from multiple domains.",
         ["The claim makes a broad generalization", "Counterexamples exist that undermine this position", "A more nuanced view accounts for contextual factors"]),
        ("While {text_ref} seems compelling at first glance, it commits the post hoc fallacy by assuming correlation implies causation.",
         ["The claim conflates correlation with causation", "Temporal precedence does not establish causal mechanism", "Alternative explanations have not been ruled out"]),
    ],
    NodeType.PREMISE: [
        ("The premise that {text_ref} is unsubstantiated without empirical support. Anecdotal reasoning cannot substitute for systematic evidence.",
         ["Premises require independent verification", "This premise relies on unexamined assumptions", "Without supporting data, the inference chain collapses"]),
        ("This premise contains a hidden assumption: that current conditions will remain constant. This straw man ignores adaptive responses.",
         ["Premises should be examined critically", "Hidden assumptions undermine the argument's foundation", "Dynamic systems rarely conform to static premises"]),
    ],
    NodeType.EVIDENCE: [
        ("The evidence cited is selective and may suffer from publication bias. A comprehensive literature review would reveal contrary findings.",
         ["Selective evidence creates a misleading picture", "Publication bias favors positive results", "A systematic review reveals a more complex reality"]),
        ("This evidence, while valid in isolation, is taken out of context. The original study had significant methodological limitations.",
         ["Context determines the evidentiary weight", "Methodological constraints limit generalizability", "Application beyond the original scope is unwarranted"]),
    ],
    NodeType.WARRANT: [
        ("The warrant assumes that the general principle applies universally, but exceptions exist that undermine this rule's applicability here.",
         ["General principles have bounded domains of applicability", "This case exhibits distinguishing features", "Applying an inapplicable warrant constitutes a logical fallacy"]),
        ("This warrant commits the naturalistic fallacy — just because something is the case does not mean it ought to be.",
         ["Descriptive claims do not imply normative obligations", "What 'is' does not determine what 'should be'", "The is-ought gap invalidates this inferential step"]),
    ],
}


def _template_counter(segment: MinedSegment) -> CounterArgument:
    """Generate a template-based counter-argument without API calls."""
    options = _COUNTER_TEMPLATES.get(segment.type, _COUNTER_TEMPLATES[NodeType.CLAIM])
    template, reasoning = random.choice(options)

    # Truncate the segment text for embedding in template
    short_text = " ".join(segment.text.split()[:8]) + ("..." if len(segment.text.split()) > 8 else "")
    counter_text = template.replace("{text_ref}", f"'{short_text}'")

    # Strength: counter is usually slightly weaker than a strong arg, stronger vs weak args
    raw_strength = max(3.0, min(9.0, 10.0 - segment.strength_score + random.uniform(-0.5, 0.5)))

    return CounterArgument(
        target_node_id=segment.id,
        counter_text=counter_text,
        reasoning_chain=reasoning,
        strength_score=round(raw_strength, 2),
    )


# ── Gemini API ────────────────────────────────────────────────────────────────

def load_counter_gen() -> None:
    global _gemini_client
    if not settings.gemini_api_key or settings.gemini_api_key == "your_gemini_api_key_here":
        logger.info("No Gemini API key — using template counter-argument fallback")
        return
    try:
        import google.generativeai as genai
        genai.configure(api_key=settings.gemini_api_key)
        _gemini_client = genai.GenerativeModel("gemini-1.5-flash")
        logger.info("✅ Gemini Flash client initialized")
    except Exception as e:
        logger.warning(f"Gemini init failed: {e} — using template fallback")


async def generate_counter(segment: MinedSegment) -> CounterArgument:
    if _gemini_client is None:
        return _template_counter(segment)

    prompt = SYSTEM_PROMPT.format(
        type=segment.type.value,
        text=segment.text,
        stance=segment.stance.value,
    )

    try:
        response = _gemini_client.generate_content(prompt)
        raw = response.text.strip()

        # Extract JSON from response (handle wrapped markdown)
        json_match = re.search(r"\{.*\}", raw, re.DOTALL)
        if not json_match:
            raise ValueError("No JSON object in response")

        data = json.loads(json_match.group())
        return CounterArgument(
            target_node_id=segment.id,
            counter_text=data["counter_text"],
            reasoning_chain=data["reasoning_chain"],
            strength_score=float(data["strength_score"]),
        )
    except Exception as e:
        logger.warning(f"Gemini generation failed for node {segment.id}: {e}")
        return _template_counter(segment)
