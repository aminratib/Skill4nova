from flask import Blueprint, jsonify, request
from marshmallow import ValidationError
from sqlalchemy import select

from app.extensions import db
from app.models import Skill
from app.schemas import SkillSchema
from app.serializers import skill_row
from app.utils.auth import jwt_user_required, role_required

skills_bp = Blueprint("skills", __name__)


@skills_bp.route("", methods=["GET"])
@jwt_user_required
def list_skills():
    q = request.args.get("q", type=str)
    stmt = select(Skill).order_by(Skill.name)
    if q:
        stmt = stmt.where(Skill.name.ilike(f"%{q}%"))
    rows = db.session.scalars(stmt).all()
    return jsonify({"items": [skill_row(s) for s in rows]}), 200


@skills_bp.route("/<int:skill_id>", methods=["GET"])
@jwt_user_required
def get_skill(skill_id: int):
    s = db.session.get(Skill, skill_id)
    if not s:
        return jsonify({"error": "Not found"}), 404
    return jsonify(skill_row(s)), 200


@skills_bp.route("", methods=["POST"])
@role_required("ADMIN", "HR_MANAGER")
def create_skill():
    try:
        data = SkillSchema().load(request.get_json() or {})
    except ValidationError as err:
        return jsonify({"errors": err.messages}), 400
    s = Skill(
        name=data["name"],
        category=data.get("category"),
        description=data.get("description"),
    )
    db.session.add(s)
    db.session.commit()
    return jsonify(skill_row(s)), 201
