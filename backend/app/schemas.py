"""Marshmallow schemas for request validation."""

from marshmallow import Schema, fields, validate


class RegisterSchema(Schema):
    name = fields.Str(required=True, validate=validate.Length(min=1, max=255))
    email = fields.Email(required=True)
    password = fields.Str(required=True, validate=validate.Length(min=8, max=128))
    role = fields.Str(
        load_default="EMPLOYEE",
        validate=validate.OneOf(["ADMIN", "HR_MANAGER", "EMPLOYEE", "TRAINER"]),
    )
    company_id = fields.Int(load_default=None)
    
    # HR Form Fields
    company_name = fields.Str(load_default=None)
    industry = fields.Str(load_default=None)
    justification_document = fields.Str(load_default=None)
    
    # Trainer Form Fields
    speciality = fields.Str(load_default=None)
    experience_years = fields.Int(load_default=None)
    certificate_url = fields.Str(load_default=None)
    
    # Employee Form Fields
    invite_code = fields.Str(load_default=None)


class LoginSchema(Schema):
    email = fields.Email(required=True)
    password = fields.Str(required=True)


class CompanySchema(Schema):
    name = fields.Str(required=True)
    industry = fields.Str(load_default=None)
    address = fields.Str(load_default=None)
    city = fields.Str(load_default=None)


class JobSchema(Schema):
    company_id = fields.Int(required=True)
    title = fields.Str(required=True)
    description = fields.Str(load_default=None)
    level = fields.Str(load_default=None)


class SkillSchema(Schema):
    name = fields.Str(required=True)
    category = fields.Str(load_default=None)
    description = fields.Str(load_default=None)


class JobSkillSchema(Schema):
    skill_id = fields.Int(required=True)
    required_level = fields.Int(required=True, validate=validate.Range(0, 100))


class EmployeeSchema(Schema):
    user_id = fields.Int(required=True)
    company_id = fields.Int(required=True)
    job_id = fields.Int(load_default=None)
    hire_date = fields.Date(load_default=None)
    salary = fields.Decimal(load_default=None)


class EmployeeSkillSchema(Schema):
    skill_id = fields.Int(required=True)
    current_level = fields.Int(required=True, validate=validate.Range(0, 100))
    last_evaluation_date = fields.Date(load_default=None)


class SkillGapAnalysisSchema(Schema):
    employee_id = fields.Int(required=True)
    target_job_id = fields.Int(required=True)
    create_request = fields.Bool(load_default=False)
    priority = fields.Str(load_default="normal")
    budget = fields.Decimal(load_default=None)


class TrainingRequestUpdateSchema(Schema):
    status = fields.Str(
        load_default=None,
        validate=validate.OneOf(["pending", "accepted", "completed", "rejected"]),
    )
    priority = fields.Str(load_default=None)
    budget = fields.Decimal(load_default=None)


class TrainingSchema(Schema):
    trainer_id = fields.Int(load_default=None)
    request_id = fields.Int(load_default=None)
    title = fields.Str(required=True)
    description = fields.Str(load_default=None)
    start_date = fields.Date(load_default=None)
    end_date = fields.Date(load_default=None)
    status = fields.Str(load_default="draft")


class ResourceSchema(Schema):
    training_id = fields.Int(required=True)
    type = fields.Str(
        required=True,
        validate=validate.OneOf(["video", "pdf", "quiz", "document", "link"]),
    )
    url = fields.Str(load_default=None)
    title = fields.Str(required=True)
    sort_order = fields.Int(load_default=0)


class EvaluationSchema(Schema):
    employee_id = fields.Int(required=True)
    trainer_id = fields.Int(required=True)
    score = fields.Decimal(required=True)
    comment = fields.Str(load_default=None)
    date = fields.Date(load_default=None)


class TrainerSchema(Schema):
    user_id = fields.Int(required=True)
    speciality = fields.Str(load_default=None)
    experience_years = fields.Int(load_default=None)
    trainer_type = fields.Str(load_default=None)
