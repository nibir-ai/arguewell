import logging
import uuid as uuid_lib

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cache import cache_get, cache_set, make_cache_key
from app.ml.pipeline import run_pipeline
from app.models.database import Analysis, get_session
from app.models.schemas import AnalysisResult, AnalyzeRequest

logger = logging.getLogger(__name__)
router = APIRouter()


@router.post("/analyze", response_model=AnalysisResult, status_code=status.HTTP_200_OK)
async def analyze_text(
    request: AnalyzeRequest,
    session: AsyncSession = Depends(get_session),
) -> AnalysisResult:
    """
    Analyze argumentative text:
    - Mine argument structure (Claims, Premises, Evidence, Warrants)
    - Score strength of each component
    - Build argument graph with labeled edges
    - Generate counter-arguments via Gemini Flash
    """
    cache_key = make_cache_key(request.text, request.mode.value)

    # Check cache first
    cached = await cache_get(cache_key)
    if cached:
        logger.info("Returning cached result")
        return AnalysisResult(**cached)

    # Run ML pipeline
    try:
        result = await run_pipeline(
            text=request.text,
            mode=request.mode.value,
            generate_counter=request.generate_counter,
        )
    except Exception as e:
        logger.exception(f"Pipeline error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Analysis pipeline failed: {str(e)}",
        )

    result_dict = result.model_dump(mode="json")

    # Persist to PostgreSQL
    db_entry = Analysis(
        analysis_id=result.analysis_id,
        input_text=request.text,
        mode=request.mode.value,
        result_json=result_dict,
        overall_strength=result.overall_strength,
        processing_time_ms=result.processing_time_ms,
        feedback=[],
    )
    session.add(db_entry)
    await session.commit()

    # Cache result
    await cache_set(cache_key, result_dict)

    return result
