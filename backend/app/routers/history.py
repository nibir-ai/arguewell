import logging
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.database import Analysis, get_session
from app.models.schemas import AnalysisSummary, AnalysisResult

logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("/analysis/{analysis_id}", response_model=AnalysisResult)
async def get_analysis(
    analysis_id: uuid.UUID,
    session: AsyncSession = Depends(get_session),
) -> AnalysisResult:
    """Retrieve a stored analysis by UUID."""
    stmt = select(Analysis).where(Analysis.analysis_id == analysis_id)
    result = await session.execute(stmt)
    row = result.scalar_one_or_none()

    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Analysis {analysis_id} not found",
        )

    return AnalysisResult(**row.result_json)


@router.get("/history", response_model=list[AnalysisSummary])
async def get_history(
    limit: int = 20,
    offset: int = 0,
    session: AsyncSession = Depends(get_session),
) -> list[AnalysisSummary]:
    """List recent analyses (newest first)."""
    stmt = (
        select(Analysis)
        .order_by(Analysis.created_at.desc())
        .limit(limit)
        .offset(offset)
    )
    result = await session.execute(stmt)
    rows = result.scalars().all()

    return [
        AnalysisSummary(
            analysis_id=row.analysis_id,
            preview=row.input_text[:120] + ("..." if len(row.input_text) > 120 else ""),
            overall_strength=row.overall_strength,
            mode=row.mode,
            created_at=row.created_at.isoformat(),
        )
        for row in rows
    ]
