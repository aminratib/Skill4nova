from flask import Blueprint, jsonify, request
from marshmallow import ValidationError
from sqlalchemy import select

from app.extensions import db
from app.models import Trainer
from app.schemas import TrainerSchema
from app.serializers import trainer_row
from app.utils.auth import jwt_user_required, role_required

trainers_bp = Blueprint("trainers", __name__)


@trainers_bp.route("", methods=["GET"])
@jwt_user_required
def list_trainers():
    rows = db.session.scalars(select(Trainer).order_by(Trainer.id)).all()
    return jsonify({"items": [trainer_row(t) for t in rows]}), 200


@trainers_bp.route("/<int:trainer_id>", methods=["GET"])
@jwt_user_required
def get_trainer(trainer_id: int):
    t = db.session.get(Trainer, trainer_id)
    if not t:
        return jsonify({"error": "Not found"}), 404
    return jsonify(trainer_row(t)), 200


@trainers_bp.route("", methods=["POST"])
@role_required("ADMIN")
def create_trainer():
    try:
        data = TrainerSchema().load(request.get_json() or {})
    except ValidationError as err:
        return jsonify({"errors": err.messages}), 400
    t = Trainer(
        user_id=data["user_id"],
        speciality=data.get("speciality"),
        experience_years=data.get("experience_years"),
        trainer_type=data.get("trainer_type"),
    )
    db.session.add(t)
    db.session.commit()
    return jsonify(trainer_row(t)), 201
