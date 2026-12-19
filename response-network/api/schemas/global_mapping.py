from typing import List, Optional
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, Field

# ---------------------------------------------------------
# Global Field Mapping
# ---------------------------------------------------------
class GlobalFieldMappingBase(BaseModel):
    raw_field: str = Field(..., min_length=1, max_length=200)
    display_name: str = Field(..., min_length=1, max_length=200)

class GlobalFieldMappingCreate(GlobalFieldMappingBase):
    pass

class GlobalFieldMappingUpdate(BaseModel):
    raw_field: Optional[str] = None
    display_name: Optional[str] = None

class GlobalFieldMappingRead(GlobalFieldMappingBase):
    id: UUID
    index_id: UUID
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

# ---------------------------------------------------------
# Global Index Mapping
# ---------------------------------------------------------
class GlobalIndexMappingBase(BaseModel):
    raw_index: str = Field(..., min_length=1, max_length=100)
    display_name: str = Field(..., min_length=1, max_length=200)

class GlobalIndexMappingCreate(GlobalIndexMappingBase):
    pass

class GlobalIndexMappingUpdate(BaseModel):
    raw_index: Optional[str] = None
    display_name: Optional[str] = None

class GlobalIndexMappingRead(GlobalIndexMappingBase):
    id: UUID
    created_at: datetime
    updated_at: datetime
    fields: List[GlobalFieldMappingRead] = []

    class Config:
        from_attributes = True
