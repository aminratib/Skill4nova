from flask import Blueprint, jsonify, request
from marshmallow import ValidationError
from sqlalchemy import select

from app.extensions import db
from app.models import EmployeeSkill, Evaluation
from app.schemas import EvaluationSchema
from app.serializers import evaluation_row
from app.utils.auth import jwt_user_required, role_required

evaluations_bp = Blueprint("evaluations", __name__)


@evaluations_bp.route("", methods=["GET"])
@jwt_user_required
def list_evaluations():
    employee_id = request.args.get("employee_id", type=int)
    trainer_id = request.args.get("trainer_id", type=int)
    stmt = select(Evaluation).order_by(Evaluation.date.desc())
    if employee_id:
        stmt = stmt.where(Evaluation.employee_id == employee_id)
    if trainer_id:
        stmt = stmt.where(Evaluation.trainer_id == trainer_id)
    rows = db.session.scalars(stmt).all()
    return jsonify({"items": [evaluation_row(e) for e in rows]}), 200


@evaluations_bp.route("", methods=["POST"])
@role_required("TRAINER", "ADMIN", "HR_MANAGER")
def create_evaluation():
    try:
        data = EvaluationSchema().load(request.get_json() or {})
    except ValidationError as err:
        return jsonify({"errors": err.messages}), 400

    ev = Evaluation(
        employee_id=data["employee_id"],
        trainer_id=data["trainer_id"],
        score=data["score"],
        comment=data.get("comment"),
        date=data.get("date"),
    )
    db.session.add(ev)
    db.session.flush()

    # Optional: bump skill level from payload skill_id (MVP: generic score only)
    skill_id = (request.get_json() or {}).get("skill_id")
    if skill_id is not None:
        es = db.session.scalars(
            select(EmployeeSkill).where(
                EmployeeSkill.employee_id == data["employee_id"],
                EmployeeSkill.skill_id == skill_id,
            )
        ).first()
        if es:
            bump = min(100, int(float(data["score"])))
            es.current_level = bump

    db.session.commit()
    return jsonify(evaluation_row(ev)), 201
