from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from uuid import UUID

from app.auth.auth import get_current_user, get_db, require_roles
from app.models.user import User
from app.schemas.mapping_template import MappingTemplateCreate, MappingTemplateRead
from app.crud.mapping_template import (
    get_templates_by_user,
    create_template,
    get_template_by_id,
    delete_template,
)
from app.crud.audit import log_action

router = APIRouter(prefix="/api/mapping-templates", tags=["mapping-templates"])


@router.get("/", response_model=List[MappingTemplateRead])
def list_mapping_templates(
    source_key: str = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_templates_by_user(db, current_user.id, source_key)


@router.post("/", response_model=MappingTemplateRead, status_code=status.HTTP_201_CREATED)
def create_mapping_template(
    template_in: MappingTemplateCreate,
    current_user: User = Depends(require_roles("analyst", "manager")),
    db: Session = Depends(get_db),
):
    template = create_template(db, current_user.id, template_in)
    log_action(
        db,
        current_user.id,
        "mapping_template.create",
        "mapping_template",
        entity_id=str(template.id),
        details={
            "name": template.name,
            "source_key": template.source_key,
        },
    )
    return template


@router.delete("/{template_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_mapping_template(
    template_id: UUID,
    current_user: User = Depends(require_roles("analyst", "manager")),
    db: Session = Depends(get_db),
):
    deleted = delete_template(db, template_id, current_user.id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Template not found")
    log_action(
        db,
        current_user.id,
        "mapping_template.delete",
        "mapping_template",
        entity_id=str(template_id),
    )
