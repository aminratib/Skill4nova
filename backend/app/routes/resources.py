from flask import Blueprint, jsonify, request
from marshmallow import ValidationError
from sqlalchemy import select

from app.extensions import db
from app.models import Resource
from app.schemas import ResourceSchema
from app.serializers import resource_row
from app.utils.auth import jwt_user_required, role_required

resources_bp = Blueprint("resources", __name__)


@resources_bp.route("", methods=["GET"])
@jwt_user_required
def list_resources():
    training_id = request.args.get("training_id", type=int)
    stmt = select(Resource).order_by(Resource.training_id, Resource.sort_order, Resource.id)
    if training_id:
        stmt = stmt.where(Resource.training_id == training_id)
    rows = db.session.scalars(stmt).all()
    return jsonify({"items": [resource_row(r) for r in rows]}), 200


@resources_bp.route("/<int:resource_id>", methods=["GET"])
@jwt_user_required
def get_resource(resource_id: int):
    r = db.session.get(Resource, resource_id)
    if not r:
        return jsonify({"error": "Not found"}), 404
    return jsonify(resource_row(r)), 200


@resources_bp.route("", methods=["POST"])
@role_required("ADMIN", "TRAINER")
def create_resource():
    try:
        data = ResourceSchema().load(request.get_json() or {})
    except ValidationError as err:
        return jsonify({"errors": err.messages}), 400
    r = Resource(
        training_id=data["training_id"],
        resource_type=data["type"],
        url=data.get("url"),
        title=data["title"],
        sort_order=data.get("sort_order") or 0,
    )
    db.session.add(r)
    db.session.commit()
    return jsonify(resource_row(r)), 201
