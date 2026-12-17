from datetime import datetime
from typing import Optional
from uuid import UUID
from pydantic import BaseModel, Field


class DirectRequestCreate(BaseModel):
    name: Optional[str] = Field(None, max_length=100, description="نام درخواست")
    query_type: str = Field(..., max_length=50, description="نوع درخواست")
    query_params: dict = Field(default_factory=dict, description="پارامترهای کوئری")


class DirectRequestResponse(BaseModel):
    id: UUID
    original_request_id: UUID
    name: Optional[str] = None
    query_type: str
    status: str
    source: str
    priority: int
    created_at: Optional[datetime] = None
    
    model_config = {"from_attributes": True}


class DirectRequestDetailed(DirectRequestResponse):
    query_params: dict = {}
    user_id: UUID
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    last_error: Optional[str] = None
    attempt_count: int = 0


class DirectRequestResultResponse(BaseModel):
    id: UUID
    request_id: UUID
    result_data: Optional[dict] = None
    result_count: Optional[int] = None
    execution_time_ms: Optional[int] = None
    elasticsearch_took_ms: Optional[int] = None
    executed_at: Optional[datetime] = None
    
    model_config = {"from_attributes": True}
