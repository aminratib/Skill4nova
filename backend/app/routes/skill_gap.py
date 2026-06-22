from flask import Blueprint, g, jsonify, request
from marshmallow import ValidationError

from app.schemas import SkillGapAnalysisSchema
from app.services.skill_gap_engine import SkillGapEngine
from app.utils.auth import jwt_user_required, role_required

skill_gap_bp = Blueprint("skill_gap", __name__)


@skill_gap_bp.route("", methods=["POST"])
@role_required("ADMIN", "HR_MANAGER", "EMPLOYEE")
def analyze():
    try:
        data = SkillGapAnalysisSchema().load(request.get_json() or {})
    except ValidationError as err:
        return jsonify({"errors": err.messages}), 400

    try:
        result = SkillGapEngine.analyze(data["employee_id"], data["target_job_id"])
    except ValueError as e:
        return jsonify({"error": str(e)}), 400

    if data.get("create_request"):
        tr = SkillGapEngine.create_training_request_from_gaps(
            data["employee_id"],
            data["target_job_id"],
            requested_by_user_id=g.current_user.id,
            priority=data.get("priority") or "normal",
            budget=data.get("budget"),
            auto_commit=True,
        )
        result["training_request_id"] = tr.id

    return jsonify(result), 200
