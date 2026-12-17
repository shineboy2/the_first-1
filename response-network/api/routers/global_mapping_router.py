import uuid
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from models.user import User
from models.global_mapping import GlobalIndexMapping, GlobalFieldMapping
from schemas.global_mapping import (
    GlobalIndexMappingCreate,
    GlobalIndexMappingRead,
    GlobalIndexMappingUpdate,
    GlobalFieldMappingCreate,
    GlobalFieldMappingRead,
    GlobalFieldMappingUpdate
)
from core.dependencies import get_db
from auth.dependencies import get_current_user

router = APIRouter(prefix="/admin/global-mappings", tags=["Global Mappings"])

# -------------------------------------------------------------------------
# Index Mappings
# -------------------------------------------------------------------------

@router.get("/indices", response_model=List[GlobalIndexMappingRead])
async def get_index_mappings(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get all global index mappings."""
    if not current_user.is_admin:
        raise HTTPException(status_code=403, detail="Not authorized")
    result = await db.execute(select(GlobalIndexMapping))
    return result.scalars().all()


@router.post("/indices", response_model=GlobalIndexMappingRead, status_code=status.HTTP_201_CREATED)
async def create_index_mapping(
    mapping_in: GlobalIndexMappingCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a new global index mapping."""
    if not current_user.is_admin:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    # Check if raw_index already exists
    result = await db.execute(select(GlobalIndexMapping).filter(GlobalIndexMapping.raw_index == mapping_in.raw_index))
    existing = result.scalars().first()
    if existing:
        raise HTTPException(status_code=400, detail="Index mapping with this raw_index already exists.")
        
    db_mapping = GlobalIndexMapping(
        id=uuid.uuid4(),
        raw_index=mapping_in.raw_index,
        display_name=mapping_in.display_name
    )
    db.add(db_mapping)
    await db.commit()
    await db.refresh(db_mapping)
    return db_mapping


@router.put("/indices/{mapping_id}", response_model=GlobalIndexMappingRead)
async def update_index_mapping(
    mapping_id: uuid.UUID,
    mapping_in: GlobalIndexMappingUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update a global index mapping."""
    if not current_user.is_admin:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    result = await db.execute(select(GlobalIndexMapping).filter(GlobalIndexMapping.id == mapping_id))
    db_mapping = result.scalars().first()
    if not db_mapping:
        raise HTTPException(status_code=404, detail="Index mapping not found")
        
    if mapping_in.raw_index is not None:
        # Check uniqueness
        result_existing = await db.execute(select(GlobalIndexMapping).filter(
            GlobalIndexMapping.raw_index == mapping_in.raw_index,
            GlobalIndexMapping.id != mapping_id
        ))
        existing = result_existing.scalars().first()
        if existing:
            raise HTTPException(status_code=400, detail="Another mapping with this raw_index already exists.")
        db_mapping.raw_index = mapping_in.raw_index
        
    if mapping_in.display_name is not None:
        db_mapping.display_name = mapping_in.display_name
        
    await db.commit()
    await db.refresh(db_mapping)
    return db_mapping


@router.delete("/indices/{mapping_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_index_mapping(
    mapping_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete a global index mapping and its fields."""
    if not current_user.is_admin:
        raise HTTPException(status_code=403, detail="Not authorized")
        
    result = await db.execute(select(GlobalIndexMapping).filter(GlobalIndexMapping.id == mapping_id))
    db_mapping = result.scalars().first()
    if not db_mapping:
        raise HTTPException(status_code=404, detail="Index mapping not found")
        
    await db.delete(db_mapping)
    await db.commit()


# -------------------------------------------------------------------------
# Field Mappings
# -------------------------------------------------------------------------

@router.post("/indices/{index_id}/fields", response_model=GlobalFieldMappingRead, status_code=status.HTTP_201_CREATED)
async def add_field_mapping(
    index_id: uuid.UUID,
    field_in: GlobalFieldMappingCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Add a field mapping to an index."""
    if not current_user.is_admin:
        raise HTTPException(status_code=403, detail="Not authorized")
        
    result_index = await db.execute(select(GlobalIndexMapping).filter(GlobalIndexMapping.id == index_id))
    db_index = result_index.scalars().first()
    if not db_index:
        raise HTTPException(status_code=404, detail="Index mapping not found")
        
    # Check if field already mapped for this index
    result_existing = await db.execute(select(GlobalFieldMapping).filter(
        GlobalFieldMapping.index_id == index_id,
        GlobalFieldMapping.raw_field == field_in.raw_field
    ))
    existing = result_existing.scalars().first()
    if existing:
        raise HTTPException(status_code=400, detail="Field mapping for this raw_field already exists in this index.")
        
    db_field = GlobalFieldMapping(
        id=uuid.uuid4(),
        index_id=index_id,
        raw_field=field_in.raw_field,
        display_name=field_in.display_name
    )
    db.add(db_field)
    await db.commit()
    await db.refresh(db_field)
    return db_field


@router.put("/fields/{field_id}", response_model=GlobalFieldMappingRead)
async def update_field_mapping(
    field_id: uuid.UUID,
    field_in: GlobalFieldMappingUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update a field mapping."""
    if not current_user.is_admin:
        raise HTTPException(status_code=403, detail="Not authorized")
        
    result_field = await db.execute(select(GlobalFieldMapping).filter(GlobalFieldMapping.id == field_id))
    db_field = result_field.scalars().first()
    if not db_field:
        raise HTTPException(status_code=404, detail="Field mapping not found")
        
    if field_in.raw_field is not None:
        # Check uniqueness in the same index
        result_existing = await db.execute(select(GlobalFieldMapping).filter(
            GlobalFieldMapping.index_id == db_field.index_id,
            GlobalFieldMapping.raw_field == field_in.raw_field,
            GlobalFieldMapping.id != field_id
        ))
        existing = result_existing.scalars().first()
        if existing:
            raise HTTPException(status_code=400, detail="Another mapping with this raw_field already exists in this index.")
        db_field.raw_field = field_in.raw_field
        
    if field_in.display_name is not None:
        db_field.display_name = field_in.display_name
        
    await db.commit()
    await db.refresh(db_field)
    return db_field


@router.delete("/fields/{field_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_field_mapping(
    field_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete a field mapping."""
    if not current_user.is_admin:
        raise HTTPException(status_code=403, detail="Not authorized")
        
    result_field = await db.execute(select(GlobalFieldMapping).filter(GlobalFieldMapping.id == field_id))
    db_field = result_field.scalars().first()
    if not db_field:
        raise HTTPException(status_code=404, detail="Field mapping not found")
        
    await db.delete(db_field)
    await db.commit()
