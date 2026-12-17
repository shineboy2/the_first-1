"""
Direct Request Router — ثبت و مشاهده درخواست‌ها توسط کاربران تراست
بدون FTP — مستقیماً در incoming_requests ذخیره می‌شود
"""
import uuid
from datetime import datetime
from typing import List, Optional, Annotated

from fastapi import APIRouter, Depends, HTTPException, status, Query, Request as FastAPIRequest
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from core.dependencies import get_db
from auth.dependencies import get_current_active_user, check_user_limits
from models.user import User
from models.incoming_request import IncomingRequest
from models.query_result import QueryResult
from models.request_type import RequestType
from models.request_access import UserRequestAccess
from models.profile_type_request_access import ProfileTypeRequestAccess
from models.constants import RequestState
from schemas.direct_request import (
    DirectRequestCreate,
    DirectRequestResponse,
    DirectRequestDetailed,
    DirectRequestResultResponse,
)
from services.audit_service import create_audit_log

router = APIRouter(prefix="/direct-requests", tags=["Direct Requests (Trust)"])


async def _check_request_type_access(
    user: User, query_type: str, db: AsyncSession
) -> RequestType:
    """بررسی اینکه کاربر به این نوع درخواست دسترسی دارد"""
    # 1. RequestType وجود دارد؟
    result = await db.execute(
        select(RequestType).where(
            RequestType.name == query_type,
            RequestType.is_active == True,
        )
    )
    request_type = result.scalar_one_or_none()
    if not request_type:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"نوع درخواست '{query_type}' وجود ندارد یا غیرفعال است",
        )

    # 2. بررسی دسترسی بر اساس Profile Type
    profile_access = await db.execute(
        select(ProfileTypeRequestAccess).where(
            ProfileTypeRequestAccess.profile_type_id == user.profile_type,
            ProfileTypeRequestAccess.request_type_id == request_type.id,
            ProfileTypeRequestAccess.is_active == True,
        )
    )
    # 3. بررسی دسترسی بر اساس User
    user_access = await db.execute(
        select(UserRequestAccess).where(
            UserRequestAccess.user_id == user.id,
            UserRequestAccess.request_type_id == request_type.id,
            UserRequestAccess.is_active == True,
        )
    )

    has_profile_access = profile_access.scalar_one_or_none() is not None
    has_user_access = user_access.scalar_one_or_none() is not None

    # ادمین‌ها همیشه دسترسی دارند
    if user.profile_type == "admin":
        return request_type

    if not has_profile_access and not has_user_access:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"دسترسی به نوع درخواست '{query_type}' مجاز نیست",
        )
    
    return request_type


@router.post("/", status_code=status.HTTP_201_CREATED, response_model=DirectRequestResponse)
async def submit_direct_request(
    request: FastAPIRequest,
    request_data: DirectRequestCreate,
    current_user: User = Depends(check_user_limits),  # Rate limit + Auth
    db: AsyncSession = Depends(get_db),
):
    """
    ثبت درخواست مستقیم از کاربر شبکه تراست.
    """
    # 1. بررسی دسترسی
    request_type = await _check_request_type_access(
        current_user, request_data.query_type, db
    )

    # 2. بررسی نام تکراری
    if request_data.name:
        existing = await db.execute(
            select(IncomingRequest).where(
                IncomingRequest.name == request_data.name,
                IncomingRequest.source == "direct",
            )
        )
        if existing.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"درخواستی با نام '{request_data.name}' قبلاً ثبت شده",
            )

    # 3. ایجاد درخواست
    request_id = uuid.uuid4()
    new_request = IncomingRequest(
        id=request_id,
        original_request_id=request_id,  # Self-referencing UUID
        user_id=current_user.id,
        name=request_data.name,
        query_type=request_data.query_type,
        query_params=request_data.query_params or {},
        priority=current_user.priority,
        status=RequestState.PENDING.value,
        source="direct",
        imported_at=datetime.utcnow(),
    )
    db.add(new_request)
    await db.commit()
    await db.refresh(new_request)

    # 4. Audit Log
    await create_audit_log(
        db, "DIRECT_REQUEST_SUBMITTED", request,
        user_id=current_user.id,
        resource_type="IncomingRequest",
        resource_id=str(request_id),
        meta={"query_type": request_data.query_type, "source": "direct"},
    )

    return new_request


@router.get("/", response_model=List[DirectRequestResponse])
async def list_my_direct_requests(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
    status_filter: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
):
    """لیست درخواست‌های مستقیم کاربر فعلی"""
    query = select(IncomingRequest).where(
        IncomingRequest.source == "direct",
    )

    # ادمین همه را می‌بیند، بقیه فقط مال خودشان
    if current_user.profile_type != "admin":
        query = query.where(IncomingRequest.user_id == current_user.id)

    if status_filter:
        query = query.where(IncomingRequest.status == status_filter)

    query = query.order_by(IncomingRequest.created_at.desc())
    query = query.offset((page - 1) * size).limit(size)

    result = await db.execute(query)
    return result.scalars().all()


@router.get("/{request_id}", response_model=DirectRequestDetailed)
async def get_direct_request(
    request_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """مشاهده جزئیات یک درخواست مستقیم"""
    query = select(IncomingRequest).where(
        IncomingRequest.id == request_id,
        IncomingRequest.source == "direct",
    )
    if current_user.profile_type != "admin":
        query = query.where(IncomingRequest.user_id == current_user.id)

    result = await db.execute(query)
    req = result.scalar_one_or_none()
    if not req:
        raise HTTPException(status_code=404, detail="درخواست یافت نشد")
    return req


@router.get("/{request_id}/response", response_model=DirectRequestResultResponse)
async def get_direct_request_response(
    request_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """
    مشاهده پاسخ کامل درخواست
    """
    # 1. بررسی مالکیت
    req_result = await db.execute(
        select(IncomingRequest).where(
            IncomingRequest.id == request_id,
            IncomingRequest.source == "direct",
        )
    )
    req = req_result.scalar_one_or_none()
    if not req:
        raise HTTPException(status_code=404, detail="درخواست یافت نشد")
    if current_user.profile_type != "admin" and req.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="دسترسی غیرمجاز")

    # 2. دریافت پاسخ
    result = await db.execute(
        select(QueryResult).where(QueryResult.request_id == request_id)
    )
    query_result = result.scalar_one_or_none()
    if not query_result:
        raise HTTPException(
            status_code=404,
            detail="پاسخ هنوز آماده نیست — درخواست در حال پردازش است",
        )
    return query_result
