from typing import List
from uuid import UUID

from sqlalchemy import String, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID as PGUUID

from shared.database.base import BaseModel, UUIDMixin, TimestampMixin


class GlobalIndexMapping(BaseModel, UUIDMixin, TimestampMixin):
    __tablename__ = "global_index_mappings"

    raw_index: Mapped[str] = mapped_column(String(100), nullable=False, unique=True, index=True)
    display_name: Mapped[str] = mapped_column(String(200), nullable=False)
    
    # Relationships
    fields: Mapped[List["GlobalFieldMapping"]] = relationship(
        "GlobalFieldMapping", back_populates="index", cascade="all, delete-orphan"
    )


class GlobalFieldMapping(BaseModel, UUIDMixin, TimestampMixin):
    __tablename__ = "global_field_mappings"

    index_id: Mapped[UUID] = mapped_column(PGUUID, ForeignKey("global_index_mappings.id"), nullable=False)
    raw_field: Mapped[str] = mapped_column(String(200), nullable=False)
    display_name: Mapped[str] = mapped_column(String(200), nullable=False)

    # Relationships
    index: Mapped["GlobalIndexMapping"] = relationship("GlobalIndexMapping", back_populates="fields")
