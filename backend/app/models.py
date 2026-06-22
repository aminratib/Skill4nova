"""SQLAlchemy models — Skill4Nova domain schema."""

from __future__ import annotations

from datetime import date, datetime
from enum import Enum as PyEnum

from sqlalchemy import (
    CheckConstraint,
    ForeignKey,
    Index,
    UniqueConstraint,
    JSON,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.extensions import db


class UserRole(str, PyEnum):
    ADMIN = "ADMIN"
    HR_MANAGER = "HR_MANAGER"
    EMPLOYEE = "EMPLOYEE"
    TRAINER = "TRAINER"


class UserStatus(str, PyEnum):
    ACTIVE = "active"
    INACTIVE = "inactive"
    PENDING = "pending"


class TrainingRequestStatus(str, PyEnum):
    PENDING = "pending"
    ACCEPTED = "accepted"
    COMPLETED = "completed"
    REJECTED = "rejected"


class TrainingStatus(str, PyEnum):
    DRAFT = "draft"
    SCHEDULED = "scheduled"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class EmployeeTrainingStatus(str, PyEnum):
    NOT_STARTED = "not_started"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"


class ResourceType(str, PyEnum):
    VIDEO = "video"
    PDF = "pdf"
    QUIZ = "quiz"
    DOCUMENT = "document"
    LINK = "link"


class Company(db.Model):
    __tablename__ = "companies"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(db.String(255), nullable=False)
    industry: Mapped[str | None] = mapped_column(db.String(128))
    address: Mapped[str | None] = mapped_column(db.Text)
    city: Mapped[str | None] = mapped_column(db.String(128))
    invite_code: Mapped[str | None] = mapped_column(db.String(64), unique=True, index=True)
    created_at: Mapped[datetime] = mapped_column(
        db.DateTime, default=datetime.utcnow, nullable=False
    )

    users = relationship("User", back_populates="company")
    employees = relationship("Employee", back_populates="company")
    jobs = relationship("Job", back_populates="company")


class User(db.Model):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(db.String(255), nullable=False)
    email: Mapped[str] = mapped_column(db.String(255), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(db.String(255), nullable=False)
    role: Mapped[str] = mapped_column(db.String(32), nullable=False, index=True)
    status: Mapped[str] = mapped_column(db.String(32), default=UserStatus.ACTIVE.value)
    company_id: Mapped[int | None] = mapped_column(ForeignKey("companies.id"), index=True)
    justification_document: Mapped[str | None] = mapped_column(db.Text)
    # avatar: Mapped[str | None] = mapped_column(db.Text)
    created_at: Mapped[datetime] = mapped_column(
        db.DateTime, default=datetime.utcnow, nullable=False
    )

    company = relationship("Company", back_populates="users")
    employee_profile = relationship("Employee", back_populates="user", uselist=False)
    trainer_profile = relationship("Trainer", back_populates="user", uselist=False)


class Job(db.Model):
    __tablename__ = "jobs"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    company_id: Mapped[int] = mapped_column(ForeignKey("companies.id"), index=True)
    title: Mapped[str] = mapped_column(db.String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(db.Text)
    level: Mapped[str | None] = mapped_column(db.String(64))

    company = relationship("Company", back_populates="jobs")
    required_skills = relationship("JobSkill", back_populates="job", cascade="all, delete-orphan")
    employees = relationship("Employee", back_populates="job")


class Skill(db.Model):
    __tablename__ = "skills"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(db.String(255), nullable=False, unique=True)
    category: Mapped[str | None] = mapped_column(db.String(128))
    description: Mapped[str | None] = mapped_column(db.Text)

    job_links = relationship("JobSkill", back_populates="skill", cascade="all, delete-orphan")
    employee_links = relationship("EmployeeSkill", back_populates="skill", cascade="all, delete-orphan")


class JobSkill(db.Model):
    __tablename__ = "job_skills"

    job_id: Mapped[int] = mapped_column(ForeignKey("jobs.id", ondelete="CASCADE"), primary_key=True)
    skill_id: Mapped[int] = mapped_column(ForeignKey("skills.id", ondelete="CASCADE"), primary_key=True)
    required_level: Mapped[int] = mapped_column(db.Integer, nullable=False)

    job = relationship("Job", back_populates="required_skills")
    skill = relationship("Skill", back_populates="job_links")

    __table_args__ = (
        CheckConstraint("required_level >= 0 AND required_level <= 100", name="ck_job_skill_level"),
    )


class Employee(db.Model):
    __tablename__ = "employees"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), unique=True, nullable=False)
    company_id: Mapped[int] = mapped_column(ForeignKey("companies.id"), index=True)
    job_id: Mapped[int | None] = mapped_column(ForeignKey("jobs.id"), index=True)
    hire_date: Mapped[date | None] = mapped_column(db.Date)
    salary: Mapped[float | None] = mapped_column(db.Numeric(12, 2))
    # manager_id: Mapped[int | None] = mapped_column(ForeignKey("employees.id"), index=True)

    user = relationship("User", back_populates="employee_profile")
    company = relationship("Company", back_populates="employees")
    job = relationship("Job", back_populates="employees")
    skills = relationship("EmployeeSkill", back_populates="employee", cascade="all, delete-orphan")
    training_requests = relationship("TrainingRequest", back_populates="employee")
    trainings = relationship("EmployeeTraining", back_populates="employee")
    evaluations = relationship("Evaluation", back_populates="employee")


class EmployeeSkill(db.Model):
    __tablename__ = "employee_skills"

    employee_id: Mapped[int] = mapped_column(
        ForeignKey("employees.id", ondelete="CASCADE"), primary_key=True
    )
    skill_id: Mapped[int] = mapped_column(
        ForeignKey("skills.id", ondelete="CASCADE"), primary_key=True
    )
    current_level: Mapped[int] = mapped_column(db.Integer, nullable=False, default=0)
    last_evaluation_date: Mapped[date | None] = mapped_column(db.Date)

    employee = relationship("Employee", back_populates="skills")
    skill = relationship("Skill", back_populates="employee_links")

    __table_args__ = (
        CheckConstraint("current_level >= 0 AND current_level <= 100", name="ck_emp_skill_level"),
    )


class Trainer(db.Model):
    __tablename__ = "trainers"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), unique=True, nullable=False)
    speciality: Mapped[str | None] = mapped_column(db.String(255))
    experience_years: Mapped[int | None] = mapped_column(db.Integer)
    trainer_type: Mapped[str | None] = mapped_column(db.String(64))
    certificate_url: Mapped[str | None] = mapped_column(db.Text)

    user = relationship("User", back_populates="trainer_profile")
    trainings = relationship("Training", back_populates="trainer")
    evaluations = relationship("Evaluation", back_populates="trainer")


class TrainingRequest(db.Model):
    __tablename__ = "training_requests"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    employee_id: Mapped[int] = mapped_column(ForeignKey("employees.id"), index=True)
    target_job_id: Mapped[int | None] = mapped_column(ForeignKey("jobs.id"), index=True)
    requested_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    priority: Mapped[str | None] = mapped_column(db.String(32))
    budget: Mapped[float | None] = mapped_column(db.Numeric(12, 2))
    status: Mapped[str] = mapped_column(
        db.String(32), default=TrainingRequestStatus.PENDING.value, index=True
    )
    missing_skills: Mapped[list | dict | None] = mapped_column(JSON, nullable=True)

    employee = relationship("Employee", back_populates="training_requests")
    target_job = relationship("Job")
    requester = relationship("User", foreign_keys=[requested_by])
    trainings = relationship("Training", back_populates="request")


class Training(db.Model):
    __tablename__ = "trainings"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    trainer_id: Mapped[int | None] = mapped_column(ForeignKey("trainers.id"), index=True)
    request_id: Mapped[int | None] = mapped_column(ForeignKey("training_requests.id"), index=True)
    title: Mapped[str] = mapped_column(db.String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(db.Text)
    start_date: Mapped[date | None] = mapped_column(db.Date)
    end_date: Mapped[date | None] = mapped_column(db.Date)
    status: Mapped[str] = mapped_column(
        db.String(32), default=TrainingStatus.DRAFT.value, index=True
    )

    trainer = relationship("Trainer", back_populates="trainings")
    request = relationship("TrainingRequest", back_populates="trainings")
    resources = relationship("Resource", back_populates="training", cascade="all, delete-orphan")
    employee_links = relationship("EmployeeTraining", back_populates="training", cascade="all, delete-orphan")


class EmployeeTraining(db.Model):
    __tablename__ = "employee_training"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    employee_id: Mapped[int] = mapped_column(ForeignKey("employees.id"), index=True)
    training_id: Mapped[int] = mapped_column(ForeignKey("trainings.id"), index=True)
    progress: Mapped[int] = mapped_column(db.Integer, default=0)
    status: Mapped[str] = mapped_column(
        db.String(32), default=EmployeeTrainingStatus.NOT_STARTED.value
    )
    final_score: Mapped[float | None] = mapped_column(db.Numeric(5, 2))
    certified: Mapped[bool] = mapped_column(default=False)

    employee = relationship("Employee", back_populates="trainings")
    training = relationship("Training", back_populates="employee_links")

    __table_args__ = (
        UniqueConstraint("employee_id", "training_id", name="uq_employee_training"),
        CheckConstraint("progress >= 0 AND progress <= 100", name="ck_et_progress"),
    )


class Resource(db.Model):
    __tablename__ = "resources"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    training_id: Mapped[int] = mapped_column(ForeignKey("trainings.id", ondelete="CASCADE"), index=True)
    resource_type: Mapped[str] = mapped_column("type", db.String(32), nullable=False)
    url: Mapped[str | None] = mapped_column(db.Text)
    title: Mapped[str] = mapped_column(db.String(255), nullable=False)
    sort_order: Mapped[int] = mapped_column(db.Integer, default=0)

    training = relationship("Training", back_populates="resources")


class Evaluation(db.Model):
    __tablename__ = "evaluations"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    employee_id: Mapped[int] = mapped_column(ForeignKey("employees.id"), index=True)
    trainer_id: Mapped[int] = mapped_column(ForeignKey("trainers.id"), index=True)
    score: Mapped[float] = mapped_column(db.Numeric(5, 2), nullable=False)
    comment: Mapped[str | None] = mapped_column(db.Text)
    date: Mapped[date] = mapped_column(db.Date, nullable=False, default=date.today)

    employee = relationship("Employee", back_populates="evaluations")
    trainer = relationship("Trainer", back_populates="evaluations")
