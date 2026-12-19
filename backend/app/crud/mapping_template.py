# app/crud/mapping_template.py

from typing import List, Optional, Dict, Any
from uuid import UUID
from sqlalchemy.orm import Session

from app.models.mapping_template import MappingTemplate
from app.schemas.mapping_template import MappingTemplateCreate


def get_templates_by_user(
    db: Session, user_id: UUID, source_key: Optional[str] = None
) -> List[MappingTemplate]:
    query = db.query(MappingTemplate).filter(MappingTemplate.user_id == user_id)
    if source_key:
        query = query.filter(MappingTemplate.source_key == source_key)
    return query.order_by(MappingTemplate.updated_at.desc()).all()


def get_template_by_id(
    db: Session, template_id: UUID, user_id: UUID
) -> Optional[MappingTemplate]:
    return (
        db.query(MappingTemplate)
        .filter(
            MappingTemplate.id == template_id,
            MappingTemplate.user_id == user_id,
        )
        .first()
    )


def create_template(
    db: Session, user_id: UUID, template_in: MappingTemplateCreate
) -> MappingTemplate:
    template = MappingTemplate(
        user_id=user_id,
        name=template_in.name,
        source_key=template_in.source_key,
        column_map=template_in.column_map,
    )
    db.add(template)
    db.commit()
    db.refresh(template)
    return template


def delete_template(db: Session, template_id: UUID, user_id: UUID) -> bool:
    template = (
        db.query(MappingTemplate)
        .filter(
            MappingTemplate.id == template_id,
            MappingTemplate.user_id == user_id,
        )
        .first()
    )
    if not template:
        return False
    db.delete(template)
    db.commit()
    return True
