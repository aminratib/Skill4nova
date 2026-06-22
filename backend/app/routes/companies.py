from flask import Blueprint, jsonify, request
from marshmallow import ValidationError
from sqlalchemy import select

from app.extensions import db
from app.models import Company
from app.schemas import CompanySchema
from app.serializers import company_row
from app.utils.auth import jwt_user_required, role_required

companies_bp = Blueprint("companies", __name__)


@companies_bp.route("", methods=["GET"])
@jwt_user_required
def list_companies():
    rows = db.session.scalars(select(Company).order_by(Company.name)).all()
    return jsonify({"items": [company_row(c) for c in rows]}), 200


@companies_bp.route("/<int:company_id>", methods=["GET"])
@jwt_user_required
def get_company(company_id: int):
    c = db.session.get(Company, company_id)
    if not c:
        return jsonify({"error": "Not found"}), 404
    return jsonify(company_row(c)), 200


@companies_bp.route("", methods=["POST"])
@role_required("ADMIN", "HR_MANAGER")
def create_company():
    try:
        data = CompanySchema().load(request.get_json() or {})
    except ValidationError as err:
        return jsonify({"errors": err.messages}), 400
    c = Company(
        name=data["name"],
        industry=data.get("industry"),
        address=data.get("address"),
        city=data.get("city"),
    )
    db.session.add(c)
    db.session.commit()
    return jsonify(company_row(c)), 201


@companies_bp.route("/<int:company_id>", methods=["PATCH"])
@role_required("ADMIN", "HR_MANAGER")
def update_company(company_id: int):
    c = db.session.get(Company, company_id)
    if not c:
        return jsonify({"error": "Not found"}), 404
    try:
        data = CompanySchema(partial=True).load(request.get_json() or {})
    except ValidationError as err:
        return jsonify({"errors": err.messages}), 400
    for k, v in data.items():
        setattr(c, k, v)
    db.session.commit()
    return jsonify(company_row(c)), 200
