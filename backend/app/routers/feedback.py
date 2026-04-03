import logging

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.database import Analysis, get_session
from app.models.schemas import FeedbackRequest

logger = logging.getLogger(__name__)
router = APIRouter()


@router.post("/feedback", status_code=status.HTTP_204_NO_CONTENT)
async def submit_feedback(
    request: FeedbackRequest,
    session: AsyncSession = Depends(get_session),
) -> None:
    """Append user feedback to an analysis record (RLHF data collection)."""
    stmt = select(Analysis).where(Analysis.analysis_id == request.analysis_id)
    result = await session.execute(stmt)
    row = result.scalar_one_or_none()

    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Analysis {request.analysis_id} not found",
        )

    feedback_entry = {
        "node_id": request.node_id,
        "feedback_type": request.feedback_type.value,
        "corrected_label": request.corrected_label.value if request.corrected_label else None,
    }

    # JSONB append: create new list to trigger SQLAlchemy dirty detection
    current_feedback = list(row.feedback or [])
    current_feedback.append(feedback_entry)
    row.feedback = current_feedback

    await session.commit()
    logger.info(
        f"Feedback recorded: analysis={request.analysis_id} "
        f"node={request.node_id} type={request.feedback_type}"
    )
