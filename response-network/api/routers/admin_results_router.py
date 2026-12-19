from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from typing import List, Optional
from sqlalchemy.orm import Session
from datetime import datetime

from auth.dependencies import get_current_user
from core.dependencies import get_db_sync
from models.user import User
from models.query_result import QueryResult
from models.incoming_request import IncomingRequest
from services.audit_service import create_audit_log

router = APIRouter(
    prefix="/admin/results",
    tags=["admin-results"],
    dependencies=[Depends(get_current_user)]
)

class ReExportRequest(BaseModel):
    request_ids: Optional[List[str]] = None
    re_export_all: bool = False

@router.post("/re-export")
def re_export_results(
    req: Request,
    payload: ReExportRequest,
    db: Session = Depends(get_db_sync),
    current_user: User = Depends(get_current_user)
):
    """
    Re-export results by setting exported_at to NULL.
    This allows the export_results Celery task to pick them up again.
    """
    if current_user.profile_type != 'admin':
        raise HTTPException(status_code=403, detail="Only admins can re-export results")

    if not payload.request_ids and not payload.re_export_all:
        raise HTTPException(status_code=400, detail="Must provide request_ids or re_export_all=True")

    query = db.query(QueryResult).join(IncomingRequest)
    
    # Only re-export results whose requests haven't failed
    query = query.filter(IncomingRequest.status != 'failed')
    query = query.filter(QueryResult.exported_at.is_not(None))

    if payload.request_ids:
        query = query.filter(QueryResult.request_id.in_(payload.request_ids))
    elif payload.re_export_all:
        # Prevent re-exporting results that were just generated
        query = query.filter(QueryResult.exported_at < datetime.utcnow())

    count = query.update({
        QueryResult.exported_at: None,
        QueryResult.export_batch_id: None
    }, synchronize_session=False)

    db.commit()

    if count > 0:
        create_audit_log(
            db=db,
            user_id=current_user.id,
            action="RE_EXPORT_RESULTS",
            entity_type="QueryResult",
            details=f"Queued {count} results for re-export (all: {payload.re_export_all})"
        )

    return {"status": "success", "message": f"Queued {count} results for re-export", "count": count}
