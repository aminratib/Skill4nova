"""
SkillGapController - Endpoints REST pour Skill Gap Analysis

Endpoints :
  POST /api/v1/skill-gap-analysis - Analyser écarts
  POST /api/v1/training-requests - Créer demande formation
  GET  /api/v1/training-requests - Lister demandes
"""

from flask import Blueprint, request, jsonify, current_app
from functools import wraps
from datetime import datetime
from app.services_skill_gap import (
    SkillGapService,
    SkillGapAnalysisResult,
    validate_skill_gap_inputs
)
from app.models_complete import (
    TrainingRequest, User, Employee, Job,
    UserRole, TrainingRequestStatus, PriorityLevel
)
from app.extensions import db, jwt
import logging

logger = logging.getLogger(__name__)

# Blueprint
skill_gap_bp = Blueprint('skill_gap', __name__, url_prefix='/api/v1')


# ═══════════════════════════════════════════════════════════════════════════════
# DECORATORS
# ═══════════════════════════════════════════════════════════════════════════════

def require_role(*allowed_roles):
    """Décorateur pour vérifier le rôle de l'utilisateur"""
    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            token = request.headers.get('Authorization', '').replace('Bearer ', '')
            if not token:
                return jsonify({"error": "Missing authorization token"}), 401

            try:
                # Vérifier JWT (hypothèse: jwt.decode implémenté)
                # current_user = get_jwt_identity()
                # Pour cette démo, utiliser une approche simplifiée

                # En pratique, utiliser :
                # @jwt_required()
                # current_user_id = get_jwt_identity()
                # user = User.query.get(current_user_id)

                pass  # Implementation dépend de jwt_manager
            except Exception as e:
                return jsonify({"error": "Invalid token"}), 401

            return f(*args, **kwargs)
        return decorated_function
    return decorator


def handle_errors(f):
    """Décorateur pour gérer les erreurs"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        try:
            return f(*args, **kwargs)
        except ValueError as e:
            logger.error(f"Validation error: {str(e)}")
            return jsonify({"error": str(e)}), 400
        except Exception as e:
            logger.error(f"Unexpected error: {str(e)}")
            return jsonify({"error": "Internal server error"}), 500
    return decorated_function


# ═══════════════════════════════════════════════════════════════════════════════
# ENDPOINTS
# ═══════════════════════════════════════════════════════════════════════════════

@skill_gap_bp.route('/skill-gap-analysis', methods=['POST'])
@handle_errors
# @jwt_required()  # En production
def analyze_skill_gap():
    """
    Analyser les écarts de compétences (Skill Gap Analysis)

    Request Body:
    {
        "employee_id": 1,
        "target_job_id": 5,
        "hourly_rate": 40  # optionnel
    }

    Response 200:
    {
        "employee_id": 1,
        "target_job_id": 5,
        "current_job_id": 3,
        "missing_skills": [
            {
                "skill_id": 2,
                "skill_name": "Team Management",
                "category": "Leadership",
                "current_level": 1,
                "required_level": 3,
                "gap": 2,
                "priority_score": 1.80,
                "priority": "VERY_HIGH",
                "difficulty": 3,
                "estimated_hours": 60,
                "estimated_cost": 2400,
                "weight": 0.90
            },
            ...
        ],
        "fulfilled_skills": [
            {
                "skill_id": 1,
                "skill_name": "Python",
                "current_level": 3,
                "required_level": 3,
                "status": "SUFFICIENT"
            }
        ],
        "overall_gap_score": 5.65,
        "estimated_total_hours": 230,
        "estimated_cost": 9200,
        "currency": "EUR",
        "hourly_rate": 40,
        "recommendation": "Prioritiser Team Management et Architecture",
        "analyzed_at": "2024-04-21T10:30:00Z"
    }
    """

    data = request.get_json()

    # Validation
    if not data:
        return jsonify({"error": "Request body required"}), 400

    employee_id = data.get('employee_id')
    target_job_id = data.get('target_job_id')
    hourly_rate = data.get('hourly_rate', SkillGapService.HOURLY_RATE)

    if not employee_id or not target_job_id:
        return jsonify({"error": "employee_id and target_job_id required"}), 400

    # Valider inputs
    is_valid, message = validate_skill_gap_inputs(employee_id, target_job_id)
    if not is_valid:
        return jsonify({"error": message}), 404

    # Analyser
    logger.info(f"Analyzing skill gap for employee {employee_id} -> job {target_job_id}")

    result = SkillGapService.analyze_skill_gap(
        employee_id=employee_id,
        target_job_id=target_job_id,
        hourly_rate=hourly_rate
    )

    # Retourner résultat
    return jsonify(result.to_dict()), 200


@skill_gap_bp.route('/training-requests', methods=['POST'])
@handle_errors
# @jwt_required()
def create_training_request():
    """
    Créer une demande de formation (basée sur Skill Gap Analysis)

    Request Body:
    {
        "employee_id": 1,
        "target_job_id": 5,
        "missing_skills": [
            {"skill_id": 2, "gap": 2, "priority": "VERY_HIGH"},
            ...
        ],
        "priority": "VERY_HIGH",
        "budget": 9200,
        "requested_by": 10,  # User ID du RH
        "notes": "Préparation pour promotion"
    }

    Response 201:
    {
        "request_id": 100,
        "employee_id": 1,
        "target_job_id": 5,
        "status": "PENDING",
        "priority": "VERY_HIGH",
        "missing_skills": [...],
        "budget": 9200,
        "created_by": "Sophie RH",
        "created_at": "2024-04-21T10:35:00Z"
    }
    """

    data = request.get_json()

    # Validation
    required_fields = ['employee_id', 'target_job_id', 'requested_by']
    for field in required_fields:
        if field not in data:
            return jsonify({"error": f"Missing required field: {field}"}), 400

    employee_id = data['employee_id']
    target_job_id = data['target_job_id']
    requested_by = data['requested_by']
    budget = data.get('budget')
    notes = data.get('notes')
    missing_skills = data.get('missing_skills', [])
    priority = data.get('priority', PriorityLevel.MEDIUM.value)

    # Vérifier que l'utilisateur existe et est RH
    requester = User.query.get(requested_by)
    if not requester or requester.role not in [UserRole.HR_MANAGER.value, UserRole.ADMIN.value]:
        return jsonify({"error": "Requester must be HR_MANAGER or ADMIN"}), 403

    # Vérifier employee et job
    employee = Employee.query.get(employee_id)
    if not employee:
        return jsonify({"error": f"Employee {employee_id} not found"}), 404

    job = Job.query.get(target_job_id)
    if not job:
        return jsonify({"error": f"Job {target_job_id} not found"}), 404

    # Créer TrainingRequest
    try:
        training_request = TrainingRequest(
            employee_id=employee_id,
            target_job_id=target_job_id,
            requested_by=requested_by,
            status=TrainingRequestStatus.PENDING.value,
            priority=priority,
            budget=budget,
            missing_skills=missing_skills,
            notes=notes
        )

        db.session.add(training_request)
        db.session.commit()

        logger.info(f"TrainingRequest {training_request.id} created")

        return jsonify({
            "request_id": training_request.id,
            "employee_id": training_request.employee_id,
            "target_job_id": training_request.target_job_id,
            "status": training_request.status,
            "priority": training_request.priority,
            "missing_skills": training_request.missing_skills,
            "budget": float(training_request.budget) if training_request.budget else None,
            "created_by": requester.name,
            "created_at": training_request.created_at.isoformat()
        }), 201

    except Exception as e:
        db.session.rollback()
        logger.error(f"Error creating training request: {str(e)}")
        return jsonify({"error": "Failed to create training request"}), 500


@skill_gap_bp.route('/training-requests', methods=['GET'])
@handle_errors
# @jwt_required()
def list_training_requests():
    """
    Lister les demandes de formation (avec filtres)

    Query Parameters:
    ?status=PENDING
    &priority=VERY_HIGH
    &skill_id=2
    &employee_id=1
    &company_id=1
    &page=1
    &limit=20

    Response 200:
    {
        "requests": [
            {
                "request_id": 100,
                "employee_id": 1,
                "employee_name": "Jean Dupont",
                "target_job": "Lead Developer",
                "status": "PENDING",
                "priority": "VERY_HIGH",
                "missing_skills_count": 4,
                "budget": 9200,
                "created_at": "2024-04-21T10:35:00Z"
            },
            ...
        ],
        "pagination": {
            "page": 1,
            "limit": 20,
            "total": 45,
            "pages": 3
        }
    }
    """

    # Filtres
    status = request.args.get('status')
    priority = request.args.get('priority')
    employee_id = request.args.get('employee_id', type=int)
    target_job_id = request.args.get('target_job_id', type=int)
    company_id = request.args.get('company_id', type=int)
    page = request.args.get('page', 1, type=int)
    limit = request.args.get('limit', 20, type=int)

    # Vérifier limit maximum
    limit = min(limit, 100)

    # Query de base
    query = TrainingRequest.query

    # Appliquer filtres
    if status:
        query = query.filter(TrainingRequest.status == status)
    if priority:
        query = query.filter(TrainingRequest.priority == priority)
    if employee_id:
        query = query.filter(TrainingRequest.employee_id == employee_id)
    if target_job_id:
        query = query.filter(TrainingRequest.target_job_id == target_job_id)
    if company_id:
        # Filtrer par companyId de l'employé
        query = query.join(Employee).filter(Employee.company_id == company_id)

    # Pagination
    total = query.count()
    pages = (total + limit - 1) // limit

    requests = query.offset((page - 1) * limit).limit(limit).all()

    # Sérialiser
    requests_data = [
        {
            "request_id": r.id,
            "employee_id": r.employee_id,
            "employee_name": r.employee.user.name,
            "target_job": r.target_job.title if r.target_job else None,
            "status": r.status,
            "priority": r.priority,
            "missing_skills_count": len(r.missing_skills) if r.missing_skills else 0,
            "budget": float(r.budget) if r.budget else None,
            "created_at": r.created_at.isoformat()
        }
        for r in requests
    ]

    return jsonify({
        "requests": requests_data,
        "pagination": {
            "page": page,
            "limit": limit,
            "total": total,
            "pages": pages
        }
    }), 200


@skill_gap_bp.route('/training-requests/<int:request_id>', methods=['GET'])
@handle_errors
# @jwt_required()
def get_training_request(request_id: int):
    """
    Récupérer détail d'une demande de formation

    Response 200: Détail complet
    """

    tr = TrainingRequest.query.get(request_id)
    if not tr:
        return jsonify({"error": f"Training request {request_id} not found"}), 404

    return jsonify({
        "request_id": tr.id,
        "employee_id": tr.employee_id,
        "employee_name": tr.employee.user.name,
        "target_job_id": tr.target_job_id,
        "target_job": tr.target_job.title if tr.target_job else None,
        "status": tr.status,
        "priority": tr.priority,
        "missing_skills": tr.missing_skills,
        "budget": float(tr.budget) if tr.budget else None,
        "notes": tr.notes,
        "created_by": tr.requester.name if tr.requester else None,
        "created_at": tr.created_at.isoformat(),
        "updated_at": tr.updated_at.isoformat(),
        "completed_at": tr.completed_at.isoformat() if tr.completed_at else None
    }), 200


@skill_gap_bp.route('/training-requests/<int:request_id>/status', methods=['PUT'])
@handle_errors
# @jwt_required()
def update_training_request_status(request_id: int):
    """
    Mettre à jour le statut d'une demande

    Request Body:
    {
        "status": "ACCEPTED"  # ou REJECTED, COMPLETED
    }
    """

    data = request.get_json()
    new_status = data.get('status')

    if not new_status:
        return jsonify({"error": "status required"}), 400

    # Valider status
    valid_statuses = [s.value for s in TrainingRequestStatus]
    if new_status not in valid_statuses:
        return jsonify({"error": f"Invalid status. Must be one of: {valid_statuses}"}), 400

    tr = TrainingRequest.query.get(request_id)
    if not tr:
        return jsonify({"error": f"Training request {request_id} not found"}), 404

    try:
        tr.status = new_status
        if new_status == TrainingRequestStatus.COMPLETED.value:
            tr.completed_at = datetime.utcnow()
        tr.updated_at = datetime.utcnow()

        db.session.commit()

        logger.info(f"TrainingRequest {request_id} status updated to {new_status}")

        return jsonify({
            "request_id": tr.id,
            "status": tr.status,
            "updated_at": tr.updated_at.isoformat()
        }), 200

    except Exception as e:
        db.session.rollback()
        logger.error(f"Error updating training request: {str(e)}")
        return jsonify({"error": "Failed to update training request"}), 500


# ═══════════════════════════════════════════════════════════════════════════════
# EXPORT
# ═══════════════════════════════════════════════════════════════════════════════

__all__ = ['skill_gap_bp']
