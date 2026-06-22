from flask import Blueprint, g, jsonify, request
from marshmallow import ValidationError
from sqlalchemy import select

from app.extensions import db
from app.models import Employee, EmployeeSkill
from app.schemas import EmployeeSchema, EmployeeSkillSchema
from app.serializers import employee_row, employee_skill_row
from app.utils.auth import jwt_user_required, role_required

employees_bp = Blueprint("employees", __name__)


def _scope_employee_query(stmt):
    """HR sees only their company; ADMIN sees all; EMPLOYEE sees self."""
    user = g.current_user
    if user.role == "ADMIN":
        return stmt
    if user.role == "HR_MANAGER" and user.company_id:
        return stmt.where(Employee.company_id == user.company_id)
    if user.role == "EMPLOYEE":
        emp = db.session.scalars(
            select(Employee).where(Employee.user_id == user.id)
        ).first()
        if emp:
            return stmt.where(Employee.id == emp.id)
    if user.role == "TRAINER":
        return stmt.where(Employee.id == -1)
    return stmt.where(Employee.id == -1)


@employees_bp.route("", methods=["GET"])
@jwt_user_required
def list_employees():
    stmt = select(Employee).order_by(Employee.id)
    stmt = _scope_employee_query(stmt)
    rows = db.session.scalars(stmt).all()
    return jsonify({"items": [employee_row(e) for e in rows]}), 200


@employees_bp.route("/<int:employee_id>", methods=["GET"])
@jwt_user_required
def get_employee(employee_id: int):
    stmt = select(Employee).where(Employee.id == employee_id)
    stmt = _scope_employee_query(stmt)
    e = db.session.scalars(stmt).first()
    if not e:
        return jsonify({"error": "Not found"}), 404
    skills = db.session.scalars(
        select(EmployeeSkill).where(EmployeeSkill.employee_id == employee_id)
    ).all()
    return jsonify(
        {**employee_row(e), "skills": [employee_skill_row(s) for s in skills]}
    ), 200


@employees_bp.route("", methods=["POST"])
@role_required("ADMIN", "HR_MANAGER")
def create_employee():
    try:
        data = EmployeeSchema().load(request.get_json() or {})
    except ValidationError as err:
        return jsonify({"errors": err.messages}), 400
    e = Employee(
        user_id=data["user_id"],
        company_id=data["company_id"],
        job_id=data.get("job_id"),
        hire_date=data.get("hire_date"),
        salary=data.get("salary"),
    )
    db.session.add(e)
    db.session.commit()
    return jsonify(employee_row(e)), 201


@employees_bp.route("/<int:employee_id>/skills", methods=["POST"])
@role_required("ADMIN", "HR_MANAGER")
def upsert_employee_skill(employee_id: int):
    e = db.session.get(Employee, employee_id)
    if not e:
        return jsonify({"error": "Employee not found"}), 404
    try:
        data = EmployeeSkillSchema().load(request.get_json() or {})
    except ValidationError as err:
        return jsonify({"errors": err.messages}), 400
    es = EmployeeSkill(
        employee_id=employee_id,
        skill_id=data["skill_id"],
        current_level=data["current_level"],
        last_evaluation_date=data.get("last_evaluation_date"),
    )
    db.session.merge(es)
    db.session.commit()
    return jsonify(employee_skill_row(es)), 200
