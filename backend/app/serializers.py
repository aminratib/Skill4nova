"""Model → JSON-serializable dict helpers."""

from __future__ import annotations

from typing import Any

from app.models import (
    Company,
    Employee,
    EmployeeSkill,
    EmployeeTraining,
    Evaluation,
    Job,
    JobSkill,
    Resource,
    Skill,
    Trainer,
    Training,
    TrainingRequest,
    User,
)


def user_public(u: User) -> dict[str, Any]:
    return {
        "id": u.id,
        "name": u.name,
        "email": u.email,
        "role": u.role,
        "status": u.status,
        "company_id": u.company_id,
        "justification_document": u.justification_document,
        "created_at": u.created_at.isoformat() if u.created_at else None,
    }


def company_row(c: Company) -> dict[str, Any]:
    return {
        "id": c.id,
        "name": c.name,
        "industry": c.industry,
        "address": c.address,
        "city": c.city,
        "invite_code": c.invite_code,
        "created_at": c.created_at.isoformat() if c.created_at else None,
    }


def skill_row(s: Skill) -> dict[str, Any]:
    return {
        "id": s.id,
        "name": s.name,
        "category": s.category,
        "description": s.description,
    }


def job_row(j: Job) -> dict[str, Any]:
    return {
        "id": j.id,
        "company_id": j.company_id,
        "title": j.title,
        "description": j.description,
        "level": j.level,
    }


def job_skill_row(js: JobSkill) -> dict[str, Any]:
    return {
        "job_id": js.job_id,
        "skill_id": js.skill_id,
        "required_level": js.required_level,
    }


def employee_row(e: Employee) -> dict[str, Any]:
    return {
        "id": e.id,
        "user_id": e.user_id,
        "company_id": e.company_id,
        "job_id": e.job_id,
        "hire_date": e.hire_date.isoformat() if e.hire_date else None,
        "salary": float(e.salary) if e.salary is not None else None,
    }


def employee_skill_row(es: EmployeeSkill) -> dict[str, Any]:
    return {
        "employee_id": es.employee_id,
        "skill_id": es.skill_id,
        "current_level": es.current_level,
        "last_evaluation_date": (
            es.last_evaluation_date.isoformat() if es.last_evaluation_date else None
        ),
    }


def trainer_row(t: Trainer) -> dict[str, Any]:
    return {
        "id": t.id,
        "user_id": t.user_id,
        "speciality": t.speciality,
        "experience_years": t.experience_years,
        "trainer_type": t.trainer_type,
        "certificate_url": t.certificate_url,
    }


def training_request_row(tr: TrainingRequest) -> dict[str, Any]:
    return {
        "id": tr.id,
        "employee_id": tr.employee_id,
        "target_job_id": tr.target_job_id,
        "requested_by": tr.requested_by,
        "priority": tr.priority,
        "budget": float(tr.budget) if tr.budget is not None else None,
        "status": tr.status,
        "missing_skills": tr.missing_skills,
    }


def training_row(t: Training) -> dict[str, Any]:
    return {
        "id": t.id,
        "trainer_id": t.trainer_id,
        "request_id": t.request_id,
        "title": t.title,
        "description": t.description,
        "start_date": t.start_date.isoformat() if t.start_date else None,
        "end_date": t.end_date.isoformat() if t.end_date else None,
        "status": t.status,
    }


def employee_training_row(et: EmployeeTraining) -> dict[str, Any]:
    return {
        "id": et.id,
        "employee_id": et.employee_id,
        "training_id": et.training_id,
        "progress": et.progress,
        "status": et.status,
        "final_score": float(et.final_score) if et.final_score is not None else None,
        "certified": et.certified,
    }


def resource_row(r: Resource) -> dict[str, Any]:
    return {
        "id": r.id,
        "training_id": r.training_id,
        "type": r.resource_type,
        "url": r.url,
        "title": r.title,
        "sort_order": r.sort_order,
    }


def evaluation_row(ev: Evaluation) -> dict[str, Any]:
    return {
        "id": ev.id,
        "employee_id": ev.employee_id,
        "trainer_id": ev.trainer_id,
        "score": float(ev.score),
        "comment": ev.comment,
        "date": ev.date.isoformat() if ev.date else None,
    }
