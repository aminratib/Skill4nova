"""
Models - SQLAlchemy ORM Models pour Skill4Nova Backend
Architecture : Models séparés par domaine pour maintenabilité
"""

from datetime import datetime, date
from enum import Enum as PyEnum
from sqlalchemy import (
    String, Integer, Float, Boolean, DateTime, Date,
    ForeignKey, Index, UniqueConstraint, CheckConstraint,
    JSON, Numeric, Text
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.extensions import db


# ═══════════════════════════════════════════════════════════════════════════════
# ENUMERATIONS (Business Logic Constants)
# ═══════════════════════════════════════════════════════════════════════════════

class UserRole(str, PyEnum):
    """Rôles utilisateur"""
    ADMIN = "ADMIN"
    HR_MANAGER = "HR_MANAGER"
    TRAINER = "TRAINER"
    EMPLOYEE = "EMPLOYEE"


class UserStatus(str, PyEnum):
    """Statut utilisateur"""
    ACTIVE = "active"
    PENDING = "pending"
    INACTIVE = "inactive"


class TrainingRequestStatus(str, PyEnum):
    """Statut demande de formation"""
    PENDING = "pending"
    ACCEPTED = "accepted"
    REJECTED = "rejected"
    COMPLETED = "completed"


class TrainingStatus(str, PyEnum):
    """Statut formation"""
    CREATED = "created"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class EmployeeTrainingStatus(str, PyEnum):
    """Statut participation employé"""
    NOT_STARTED = "not_started"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"


class ResourceType(str, PyEnum):
    """Type ressource pédagogique"""
    VIDEO = "video"
    PDF = "pdf"
    QUIZ = "quiz"
    DOCUMENT = "document"
    LINK = "link"


class PriorityLevel(str, PyEnum):
    """Niveau de priorité"""
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    VERY_HIGH = "VERY_HIGH"


class SkillDifficulty(str, PyEnum):
    """Difficulté d'une compétence"""
    EASY = 1
    MEDIUM = 2
    CHALLENGING = 3
    DIFFICULT = 4
    VERY_DIFFICULT = 5


# ═══════════════════════════════════════════════════════════════════════════════
# DOMAIN MODELS
# ═══════════════════════════════════════════════════════════════════════════════

class Company(db.Model):
    """Modèle Entreprise"""
    __tablename__ = "companies"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    industry: Mapped[str | None] = mapped_column(String(128))
    address: Mapped[str | None] = mapped_column(Text)
    city: Mapped[str | None] = mapped_column(String(128))
    invite_code: Mapped[str | None] = mapped_column(
        String(64), unique=True, index=True
    )
    max_employees: Mapped[int | None] = mapped_column(Integer, default=100)
    subscription_tier: Mapped[str] = mapped_column(
        String(32), default="free"  # free, starter, professional, enterprise
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    # Relationships
    users = relationship("User", back_populates="company", cascade="all, delete-orphan")
    employees = relationship("Employee", back_populates="company", cascade="all, delete-orphan")
    jobs = relationship("Job", back_populates="company", cascade="all, delete-orphan")

    __table_args__ = (
        Index("idx_company_name", "name"),
        Index("idx_company_invite_code", "invite_code"),
    )

    def __repr__(self) -> str:
        return f"<Company {self.name}>"


class User(db.Model):
    """Modèle Utilisateur"""
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    email: Mapped[str] = mapped_column(
        String(255), unique=True, nullable=False, index=True
    )
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(
        String(32), nullable=False, index=True
    )  # Enum: ADMIN, HR_MANAGER, TRAINER, EMPLOYEE
    status: Mapped[str] = mapped_column(
        String(32), default=UserStatus.ACTIVE.value, index=True
    )  # Enum: ACTIVE, PENDING, INACTIVE
    company_id: Mapped[int | None] = mapped_column(
        ForeignKey("companies.id"), index=True
    )
    avatar_url: Mapped[str | None] = mapped_column(Text)
    justification_document: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    # Relationships
    company = relationship("Company", back_populates="users")
    employee_profile = relationship("Employee", back_populates="user", uselist=False)
    trainer_profile = relationship("Trainer", back_populates="user", uselist=False)
    training_requests_created = relationship(
        "TrainingRequest",
        foreign_keys="TrainingRequest.requested_by",
        back_populates="requester"
    )

    __table_args__ = (
        Index("idx_user_email", "email"),
        Index("idx_user_role", "role"),
        Index("idx_user_company_id", "company_id"),
    )

    def __repr__(self) -> str:
        return f"<User {self.email} ({self.role})>"


class Employee(db.Model):
    """Modèle Employé"""
    __tablename__ = "employees"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"), unique=True, nullable=False
    )
    company_id: Mapped[int] = mapped_column(
        ForeignKey("companies.id"), index=True, nullable=False
    )
    job_id: Mapped[int | None] = mapped_column(
        ForeignKey("jobs.id"), index=True
    )
    hire_date: Mapped[date | None] = mapped_column(Date)
    salary: Mapped[float | None] = mapped_column(
        Numeric(12, 2), comment="Salaire annuel"
    )
    department: Mapped[str | None] = mapped_column(String(128))
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    # Relationships
    user = relationship("User", back_populates="employee_profile")
    company = relationship("Company", back_populates="employees")
    job = relationship("Job", back_populates="employees")
    skills = relationship("EmployeeSkill", back_populates="employee", cascade="all, delete-orphan")
    training_requests = relationship("TrainingRequest", back_populates="employee", cascade="all, delete-orphan")
    trainings = relationship("EmployeeTraining", back_populates="employee", cascade="all, delete-orphan")
    evaluations = relationship("Evaluation", back_populates="employee", cascade="all, delete-orphan")

    __table_args__ = (
        Index("idx_employee_user_id", "user_id"),
        Index("idx_employee_company_id", "company_id"),
        Index("idx_employee_job_id", "job_id"),
    )

    def __repr__(self) -> str:
        return f"<Employee {self.user.name if self.user else 'Unknown'}>"


class Job(db.Model):
    """Modèle Poste de travail"""
    __tablename__ = "jobs"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    company_id: Mapped[int] = mapped_column(
        ForeignKey("companies.id"), index=True, nullable=False
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    level: Mapped[str | None] = mapped_column(String(64))  # Junior, Senior, Lead, etc.
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, nullable=False
    )

    # Relationships
    company = relationship("Company", back_populates="jobs")
    required_skills = relationship("JobSkill", back_populates="job", cascade="all, delete-orphan")
    employees = relationship("Employee", back_populates="job")
    training_requests = relationship("TrainingRequest", back_populates="target_job")

    __table_args__ = (
        Index("idx_job_company_id", "company_id"),
        Index("idx_job_title", "title"),
    )

    def __repr__(self) -> str:
        return f"<Job {self.title}>"


class Skill(db.Model):
    """Modèle Compétence"""
    __tablename__ = "skills"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False, unique=True, index=True)
    category: Mapped[str | None] = mapped_column(String(128), index=True)
    description: Mapped[str | None] = mapped_column(Text)
    difficulty: Mapped[int] = mapped_column(Integer, default=2)  # 1-5
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, nullable=False
    )

    # Relationships
    job_links = relationship("JobSkill", back_populates="skill", cascade="all, delete-orphan")
    employee_links = relationship("EmployeeSkill", back_populates="skill", cascade="all, delete-orphan")

    __table_args__ = (
        Index("idx_skill_name", "name"),
        Index("idx_skill_category", "category"),
    )

    def __repr__(self) -> str:
        return f"<Skill {self.name}>"


class JobSkill(db.Model):
    """Modèle Many-to-Many : Compétences requises pour un poste"""
    __tablename__ = "job_skills"

    job_id: Mapped[int] = mapped_column(
        ForeignKey("jobs.id", ondelete="CASCADE"), primary_key=True
    )
    skill_id: Mapped[int] = mapped_column(
        ForeignKey("skills.id", ondelete="CASCADE"), primary_key=True
    )
    required_level: Mapped[int] = mapped_column(Integer, nullable=False)
    weight: Mapped[float] = mapped_column(Numeric(3, 2), default=1.0)  # 0.0-1.0 (importance)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, nullable=False
    )

    # Relationships
    job = relationship("Job", back_populates="required_skills")
    skill = relationship("Skill", back_populates="job_links")

    __table_args__ = (
        CheckConstraint("required_level >= 0 AND required_level <= 100", name="ck_job_skill_level"),
        CheckConstraint("weight >= 0.0 AND weight <= 1.0", name="ck_job_skill_weight"),
        Index("idx_job_skill_job_id", "job_id"),
        Index("idx_job_skill_skill_id", "skill_id"),
    )

    def __repr__(self) -> str:
        return f"<JobSkill job={self.job_id} skill={self.skill_id}>"


class EmployeeSkill(db.Model):
    """Modèle Many-to-Many : Compétences actuelles de l'employé"""
    __tablename__ = "employee_skills"

    employee_id: Mapped[int] = mapped_column(
        ForeignKey("employees.id", ondelete="CASCADE"), primary_key=True
    )
    skill_id: Mapped[int] = mapped_column(
        ForeignKey("skills.id", ondelete="CASCADE"), primary_key=True
    )
    current_level: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    last_evaluation_date: Mapped[date | None] = mapped_column(Date)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    # Relationships
    employee = relationship("Employee", back_populates="skills")
    skill = relationship("Skill", back_populates="employee_links")

    __table_args__ = (
        CheckConstraint("current_level >= 0 AND current_level <= 100", name="ck_emp_skill_level"),
        Index("idx_emp_skill_employee_id", "employee_id"),
        Index("idx_emp_skill_skill_id", "skill_id"),
    )

    def __repr__(self) -> str:
        return f"<EmployeeSkill emp={self.employee_id} skill={self.skill_id} level={self.current_level}>"


class Trainer(db.Model):
    """Modèle Formateur"""
    __tablename__ = "trainers"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"), unique=True, nullable=False
    )
    speciality: Mapped[str | None] = mapped_column(String(255))  # Spécialité principale
    experience_years: Mapped[int | None] = mapped_column(Integer)
    trainer_type: Mapped[str | None] = mapped_column(String(64))  # Internal, External
    certificate_url: Mapped[str | None] = mapped_column(Text)
    hourly_rate: Mapped[float | None] = mapped_column(Numeric(8, 2))  # Tarif horaire
    bio: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    # Relationships
    user = relationship("User", back_populates="trainer_profile")
    trainings = relationship("Training", back_populates="trainer")
    evaluations = relationship("Evaluation", back_populates="trainer", cascade="all, delete-orphan")

    def __repr__(self) -> str:
        return f"<Trainer {self.user.name if self.user else 'Unknown'}>"


class TrainingRequest(db.Model):
    """Modèle Demande de Formation (créée après Skill Gap Analysis)"""
    __tablename__ = "training_requests"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    employee_id: Mapped[int] = mapped_column(
        ForeignKey("employees.id"), index=True, nullable=False
    )
    target_job_id: Mapped[int | None] = mapped_column(
        ForeignKey("jobs.id"), index=True
    )
    requested_by: Mapped[int | None] = mapped_column(
        ForeignKey("users.id"), comment="RH qui a créé la demande"
    )
    priority: Mapped[str] = mapped_column(
        String(32), default=PriorityLevel.MEDIUM.value, index=True
    )  # LOW, MEDIUM, HIGH, VERY_HIGH
    budget: Mapped[float | None] = mapped_column(Numeric(12, 2))
    status: Mapped[str] = mapped_column(
        String(32), default=TrainingRequestStatus.PENDING.value, index=True
    )  # PENDING, ACCEPTED, REJECTED, COMPLETED
    missing_skills: Mapped[dict | None] = mapped_column(
        JSON, comment="Résultat Skill Gap Analysis"
    )
    notes: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )
    completed_at: Mapped[datetime | None] = mapped_column(DateTime)

    # Relationships
    employee = relationship("Employee", back_populates="training_requests")
    target_job = relationship("Job", back_populates="training_requests")
    requester = relationship("User", foreign_keys=[requested_by], back_populates="training_requests_created")
    trainings = relationship("Training", back_populates="request")

    __table_args__ = (
        Index("idx_training_request_employee_id", "employee_id"),
        Index("idx_training_request_status", "status"),
        Index("idx_training_request_priority", "priority"),
    )

    def __repr__(self) -> str:
        return f"<TrainingRequest id={self.id} emp={self.employee_id} status={self.status}>"


class Training(db.Model):
    """Modèle Formation"""
    __tablename__ = "trainings"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    trainer_id: Mapped[int | None] = mapped_column(
        ForeignKey("trainers.id"), index=True
    )
    request_id: Mapped[int | None] = mapped_column(
        ForeignKey("training_requests.id"), index=True
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    start_date: Mapped[date | None] = mapped_column(Date)
    end_date: Mapped[date | None] = mapped_column(Date)
    status: Mapped[str] = mapped_column(
        String(32), default=TrainingStatus.CREATED.value, index=True
    )  # CREATED, IN_PROGRESS, COMPLETED, CANCELLED
    price: Mapped[float | None] = mapped_column(Numeric(10, 2))
    estimated_duration_hours: Mapped[int | None] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    # Relationships
    trainer = relationship("Trainer", back_populates="trainings")
    request = relationship("TrainingRequest", back_populates="trainings")
    resources = relationship("Resource", back_populates="training", cascade="all, delete-orphan")
    employee_links = relationship("EmployeeTraining", back_populates="training", cascade="all, delete-orphan")

    __table_args__ = (
        Index("idx_training_trainer_id", "trainer_id"),
        Index("idx_training_request_id", "request_id"),
        Index("idx_training_status", "status"),
    )

    def __repr__(self) -> str:
        return f"<Training {self.title} ({self.status})>"


class EmployeeTraining(db.Model):
    """Modèle Many-to-Many : Participation employé à formation"""
    __tablename__ = "employee_training"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    employee_id: Mapped[int] = mapped_column(
        ForeignKey("employees.id"), index=True, nullable=False
    )
    training_id: Mapped[int] = mapped_column(
        ForeignKey("trainings.id"), index=True, nullable=False
    )
    progress: Mapped[int] = mapped_column(Integer, default=0)  # 0-100%
    status: Mapped[str] = mapped_column(
        String(32), default=EmployeeTrainingStatus.NOT_STARTED.value
    )  # NOT_STARTED, IN_PROGRESS, COMPLETED
    final_score: Mapped[float | None] = mapped_column(Numeric(5, 2))  # Note finale
    certified: Mapped[bool] = mapped_column(Boolean, default=False)  # Certificat reçu
    started_at: Mapped[datetime | None] = mapped_column(DateTime)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    # Relationships
    employee = relationship("Employee", back_populates="trainings")
    training = relationship("Training", back_populates="employee_links")

    __table_args__ = (
        UniqueConstraint("employee_id", "training_id", name="uq_employee_training"),
        CheckConstraint("progress >= 0 AND progress <= 100", name="ck_et_progress"),
        Index("idx_employee_training_employee_id", "employee_id"),
        Index("idx_employee_training_training_id", "training_id"),
    )

    def __repr__(self) -> str:
        return f"<EmployeeTraining emp={self.employee_id} training={self.training_id} progress={self.progress}%>"


class Resource(db.Model):
    """Modèle Ressource pédagogique (Vidéo, PDF, Quiz, etc.)"""
    __tablename__ = "resources"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    training_id: Mapped[int] = mapped_column(
        ForeignKey("trainings.id", ondelete="CASCADE"), index=True, nullable=False
    )
    type: Mapped[str] = mapped_column(String(32), nullable=False)  # VIDEO, PDF, QUIZ, DOCUMENT, LINK
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    url: Mapped[str | None] = mapped_column(Text)
    description: Mapped[str | None] = mapped_column(Text)
    duration_minutes: Mapped[int | None] = mapped_column(Integer)
    passing_score: Mapped[int | None] = mapped_column(Integer)  # Pour les quiz
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, nullable=False
    )

    # Relationships
    training = relationship("Training", back_populates="resources")

    __table_args__ = (
        Index("idx_resource_training_id", "training_id"),
        Index("idx_resource_type", "type"),
    )

    def __repr__(self) -> str:
        return f"<Resource {self.title} ({self.type})>"


class Evaluation(db.Model):
    """Modèle Évaluation (après formation)"""
    __tablename__ = "evaluations"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    employee_id: Mapped[int] = mapped_column(
        ForeignKey("employees.id"), index=True, nullable=False
    )
    trainer_id: Mapped[int] = mapped_column(
        ForeignKey("trainers.id"), index=True, nullable=False
    )
    training_id: Mapped[int] = mapped_column(
        ForeignKey("trainings.id"), index=True, nullable=False
    )
    score: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False)  # 0-100
    comment: Mapped[str | None] = mapped_column(Text)
    passed: Mapped[bool] = mapped_column(Boolean, default=False)  # Score >= 70
    certificate_url: Mapped[str | None] = mapped_column(Text)  # Lien certificat PDF
    date: Mapped[date] = mapped_column(Date, nullable=False, default=date.today)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, nullable=False
    )

    # Relationships
    employee = relationship("Employee", back_populates="evaluations")
    trainer = relationship("Trainer", back_populates="evaluations")

    __table_args__ = (
        CheckConstraint("score >= 0 AND score <= 100", name="ck_evaluation_score"),
        Index("idx_evaluation_employee_id", "employee_id"),
        Index("idx_evaluation_trainer_id", "trainer_id"),
        Index("idx_evaluation_date", "date"),
    )

    def __repr__(self) -> str:
        return f"<Evaluation emp={self.employee_id} score={self.score} passed={self.passed}>"


# ═══════════════════════════════════════════════════════════════════════════════
# FIN MODELS
# ═══════════════════════════════════════════════════════════════════════════════
