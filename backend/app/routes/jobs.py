from flask import Blueprint, jsonify, request
from marshmallow import ValidationError
from sqlalchemy import select

from app.extensions import db
from app.models import Job, JobSkill
from app.schemas import JobSchema, JobSkillSchema
from app.serializers import job_row, job_skill_row
from app.utils.auth import jwt_user_required, role_required

jobs_bp = Blueprint("jobs", __name__)


@jobs_bp.route("", methods=["GET"])
@jwt_user_required
def list_jobs():
    company_id = request.args.get("company_id", type=int)
    q = select(Job)
    if company_id:
        q = q.where(Job.company_id == company_id)
    rows = db.session.scalars(q.order_by(Job.title)).all()
    return jsonify({"items": [job_row(j) for j in rows]}), 200


@jobs_bp.route("/<int:job_id>", methods=["GET"])
@jwt_user_required
def get_job(job_id: int):
    j = db.session.get(Job, job_id)
    if not j:
        return jsonify({"error": "Not found"}), 404
    skills = db.session.scalars(select(JobSkill).where(JobSkill.job_id == job_id)).all()
    return jsonify({**job_row(j), "required_skills": [job_skill_row(s) for s in skills]}), 200


@jobs_bp.route("", methods=["POST"])
@role_required("ADMIN", "HR_MANAGER")
def create_job():
    try:
        data = JobSchema().load(request.get_json() or {})
    except ValidationError as err:
        return jsonify({"errors": err.messages}), 400
    j = Job(
        company_id=data["company_id"],
        title=data["title"],
        description=data.get("description"),
        level=data.get("level"),
    )
    db.session.add(j)
    db.session.commit()
    return jsonify(job_row(j)), 201


@jobs_bp.route("/<int:job_id>/skills", methods=["POST"])
@role_required("ADMIN", "HR_MANAGER")
def add_job_skill(job_id: int):
    j = db.session.get(Job, job_id)
    if not j:
        return jsonify({"error": "Job not found"}), 404
    try:
        data = JobSkillSchema().load(request.get_json() or {})
    except ValidationError as err:
        return jsonify({"errors": err.messages}), 400
    js = JobSkill(job_id=job_id, skill_id=data["skill_id"], required_level=data["required_level"])
    db.session.merge(js)
    db.session.commit()
    return jsonify(job_skill_row(js)), 200
