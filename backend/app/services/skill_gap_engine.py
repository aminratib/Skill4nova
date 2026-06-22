"""
SkillGapEngine — compare target job required skills vs employee current skills.

gap = required_level - current_level
If gap > 0 → skill is missing / needs improvement.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from app.extensions import db
from app.models import (
    Employee,
    EmployeeSkill,
    Job,
    JobSkill,
    Skill,
    TrainingRequest,
    TrainingRequestStatus,
)


@dataclass
class SkillGapItem:
    skill_id: int
    skill_name: str
    required_level: int
    current_level: int
    gap: int

    def to_dict(self) -> dict[str, Any]:
        return {
            "skill_id": self.skill_id,
            "skill_name": self.skill_name,
            "required_level": self.required_level,
            "current_level": self.current_level,
            "gap": self.gap,
        }


class SkillGapEngine:
    """Core analysis + optional auto training request creation."""

    @staticmethod
    def analyze(employee_id: int, target_job_id: int) -> dict[str, Any]:
        """
        Steps:
        1. Load job required skills (job_skills + skills).
        2. Load employee current skills (employee_skills).
        3. Compare: gap = required - current (missing skill if no row → current 0).
        """
        job = db.session.get(Job, target_job_id)
        if not job:
            raise ValueError("target_job_id not found")

        employee = db.session.get(Employee, employee_id)
        if not employee:
            raise ValueError("employee_id not found")

        job_skills: list[JobSkill] = (
            db.session.query(JobSkill)
            .filter(JobSkill.job_id == target_job_id)
            .all()
        )

        emp_skill_map: dict[int, EmployeeSkill] = {
            es.skill_id: es for es in employee.skills
        }

        skills_to_improve: list[SkillGapItem] = []
        gap_levels: list[int] = []

        for js in job_skills:
            skill = db.session.get(Skill, js.skill_id)
            if not skill:
                continue
            current = 0
            if js.skill_id in emp_skill_map:
                current = emp_skill_map[js.skill_id].current_level
            gap = js.required_level - current
            if gap > 0:
                item = SkillGapItem(
                    skill_id=skill.id,
                    skill_name=skill.name,
                    required_level=js.required_level,
                    current_level=current,
                    gap=gap,
                )
                skills_to_improve.append(item)
                gap_levels.append(gap)

        return {
            "employee_id": employee_id,
            "target_job_id": target_job_id,
            "skills_to_improve": [s.to_dict() for s in skills_to_improve],
            "gap_levels": gap_levels,
            "summary": {
                "total_gaps": len(skills_to_improve),
                "max_gap": max(gap_levels) if gap_levels else 0,
            },
        }

    @staticmethod
    def create_training_request_from_gaps(
        employee_id: int,
        target_job_id: int,
        *,
        requested_by_user_id: int | None = None,
        priority: str = "normal",
        budget: float | None = None,
        auto_commit: bool = True,
    ) -> TrainingRequest:
        """
        Run analysis and persist a TrainingRequest with missing_skills JSON
        (skills where gap > 0). Status: pending.
        """
        result = SkillGapEngine.analyze(employee_id, target_job_id)
        missing = result["skills_to_improve"]
        tr = TrainingRequest(
            employee_id=employee_id,
            target_job_id=target_job_id,
            requested_by=requested_by_user_id,
            priority=priority,
            budget=budget,
            status=TrainingRequestStatus.PENDING.value,
            missing_skills=missing,
        )
        db.session.add(tr)
        if auto_commit:
            db.session.commit()
        else:
            db.session.flush()
        return tr
