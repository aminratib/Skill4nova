from flask import Blueprint, jsonify, request
from marshmallow import ValidationError
from sqlalchemy import select

from app.extensions import db
from app.models import EmployeeTraining, Training
from app.schemas import TrainingSchema
from app.serializers import employee_training_row, training_row
from app.utils.auth import jwt_user_required, role_required

trainings_bp = Blueprint("trainings", __name__)


@trainings_bp.route("", methods=["GET"])
@jwt_user_required
def list_trainings():
    trainer_id = request.args.get("trainer_id", type=int)
    stmt = select(Training).order_by(Training.id.desc())
    if trainer_id:
        stmt = stmt.where(Training.trainer_id == trainer_id)
    rows = db.session.scalars(stmt).all()
    return jsonify({"items": [training_row(t) for t in rows]}), 200


@trainings_bp.route("/<int:training_id>", methods=["GET"])
@jwt_user_required
def get_training(training_id: int):
    t = db.session.get(Training, training_id)
    if not t:
        return jsonify({"error": "Not found"}), 404
    enrollments = db.session.scalars(
        select(EmployeeTraining).where(EmployeeTraining.training_id == training_id)
    ).all()
    return jsonify(
        {
            **training_row(t),
            "enrollments": [employee_training_row(e) for e in enrollments],
        }
    ), 200


@trainings_bp.route("", methods=["POST"])
@role_required("ADMIN", "TRAINER", "HR_MANAGER")
def create_training():
    try:
        data = TrainingSchema().load(request.get_json() or {})
    except ValidationError as err:
        return jsonify({"errors": err.messages}), 400
    t = Training(
        trainer_id=data.get("trainer_id"),
        request_id=data.get("request_id"),
        title=data["title"],
        description=data.get("description"),
        start_date=data.get("start_date"),
        end_date=data.get("end_date"),
        status=data.get("status") or "draft",
    )
    db.session.add(t)
    db.session.commit()
    return jsonify(training_row(t)), 201


@trainings_bp.route("/<int:training_id>/enroll", methods=["POST"])
@role_required("ADMIN", "HR_MANAGER", "TRAINER")
def enroll(training_id: int):
    t = db.session.get(Training, training_id)
    if not t:
        return jsonify({"error": "Training not found"}), 404
    employee_id = (request.get_json() or {}).get("employee_id")
    if not employee_id:
        return jsonify({"error": "employee_id required"}), 400
    et = EmployeeTraining(
        employee_id=employee_id,
        training_id=training_id,
        progress=0,
        status="not_started",
    )
    db.session.add(et)
    db.session.commit()
    return jsonify(employee_training_row(et)), 201


@trainings_bp.route("/<int:training_id>/progress", methods=["PATCH"])
@jwt_user_required
def update_progress(training_id: int):
    """Employee / trainer updates completion %."""
    body = request.get_json() or {}
    employee_id = body.get("employee_id")
    progress = body.get("progress")
    if employee_id is None or progress is None:
        return jsonify({"error": "employee_id and progress required"}), 400
    et = db.session.scalars(
        select(EmployeeTraining).where(
            EmployeeTraining.training_id == training_id,
            EmployeeTraining.employee_id == employee_id,
        )
    ).first()
    if not et:
        return jsonify({"error": "Enrollment not found"}), 404
    et.progress = min(100, max(0, int(progress)))
    if et.progress >= 100:
        et.status = "completed"
    else:
        et.status = "in_progress"
    db.session.commit()
    return jsonify(employee_training_row(et)), 200
