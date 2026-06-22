# =============================================================================
#  app/routes/training_requests_routes.py
#
#  Tous les endpoints de TrainingRequestsPage + MarketplacePage
#  Utilise exactement get_db_connection / fetch_one / fetch_all / execute_query
#  de app/extensions.py — aucun autre helper.
#
#  Enregistrement dans app/routes/__init__.py :
#      from .training_requests_routes import training_bp
#      app.register_blueprint(training_bp)
# =============================================================================

import json
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from mysql.connector import Error

from app.extensions import get_db_connection, fetch_one, fetch_all, execute_query

training_bp = Blueprint("training", __name__)


# ─── helpers internes ─────────────────────────────────────────────────────────

def _get_company_id(user_id: int) -> int | None:
    """Retourne le company_id de l'utilisateur connecté."""
    row = fetch_one("SELECT company_id FROM users WHERE id = %s", (user_id,))
    return row["company_id"] if row else None


def _owns_request(request_id: int, company_id: int) -> bool:
    """Vérifie que la demande appartient à l'entreprise du RH."""
    row = fetch_one("""
        SELECT tr.id
        FROM training_requests tr
        JOIN employees e ON e.id = tr.employee_id
        WHERE tr.id = %s AND e.company_id = %s
    """, (request_id, company_id))
    return row is not None


# =============================================================================
#  1. GET /hr/trainers
#     Liste des formateurs rattachés à la même entreprise que le RH connecté.
# =============================================================================
@training_bp.route("/hr/trainers", methods=["GET"])
@jwt_required()
def get_trainers():
    user_id    = get_jwt_identity()
    company_id = _get_company_id(user_id)
    if not company_id:
        return jsonify({"error": "Entreprise introuvable"}), 404

    trainers = fetch_all("""
        SELECT
            t.id,
            t.user_id,
            u.name,
            u.email,
            t.speciality,
            t.experience_years,
            t.trainer_type,
            t.certificate_url
        FROM trainers t
        JOIN users u ON u.id = t.user_id
        WHERE u.company_id = %s
        ORDER BY u.name ASC
    """, (company_id,))

    return jsonify({"trainers": trainers or []}), 200


# =============================================================================
#  2. GET /hr/training-requests
#     Toutes les demandes de l'entreprise du RH connecté.
#     ?published=true  → uniquement celles publiées sur le marketplace.
# =============================================================================
@training_bp.route("/hr/training-requests", methods=["GET"])
@jwt_required()
def get_training_requests():
    user_id    = get_jwt_identity()
    company_id = _get_company_id(user_id)
    if not company_id:
        return jsonify({"error": "Entreprise introuvable"}), 404

    published_only = request.args.get("published", "false").lower() == "true"
    pub_filter     = "AND tr.published_to_marketplace = 1" if published_only else ""

    rows = fetch_all(f"""
        SELECT
            tr.id,
            tr.title,
            tr.description,
            tr.training_type,
            tr.priority,
            tr.status,
            tr.budget,
            tr.deadline,
            tr.start_date,
            tr.end_date,
            tr.estimated_hours,
            tr.provider,
            tr.is_confidential,
            tr.published_to_marketplace,
            tr.target_job_id,
            j.title                               AS target_job,
            tr.trainer_id,
            u_tr.name                             AS trainer_name,
            DATE_FORMAT(tr.created_at, '%%d/%%m/%%Y') AS created_at,
            tr.missing_skills
        FROM training_requests tr
        JOIN employees e_main    ON e_main.id  = tr.employee_id
        LEFT JOIN jobs j         ON j.id       = tr.target_job_id
        LEFT JOIN trainers t_row ON t_row.id   = tr.trainer_id
        LEFT JOIN users u_tr     ON u_tr.id    = t_row.user_id
        WHERE e_main.company_id = %s
        {pub_filter}
        ORDER BY tr.created_at DESC
    """, (company_id,))

    if not rows:
        return jsonify({"requests": []}), 200

    result = []
    for req in rows:
        rid = req["id"]

        # Employés liés
        emps = fetch_all("""
            SELECT e.id, u.name
            FROM training_request_employees tre
            JOIN employees e ON e.id  = tre.employee_id
            JOIN users u     ON u.id  = e.user_id
            WHERE tre.training_request_id = %s
        """, (rid,)) or []

        # Compétences liées
        skills = fetch_all("""
            SELECT s.id AS skill_id, s.name AS skill_name, trs.target_level AS level
            FROM training_request_skills trs
            JOIN skills s ON s.id = trs.skill_id
            WHERE trs.training_request_id = %s
        """, (rid,)) or []

        result.append({
            **req,
            "budget":           float(req["budget"]) if req["budget"] else 0,
            "employee_ids":     [e["id"]   for e in emps],
            "employee_names":   [e["name"] for e in emps],
            "target_skills":    [{"skill_name": s["skill_name"], "level": s["level"]} for s in skills],
            "missing_skills":   json.loads(req["missing_skills"]) if req.get("missing_skills") else [],
        })

    return jsonify({"requests": result}), 200


# =============================================================================
#  3. POST /hr/training-requests
#     Crée une nouvelle demande de formation.
#
#  Body JSON :
#  {
#    "title":           "Formation React",
#    "description":     "...",
#    "training_type":   "mobilite_verticale|mobilite_horizontale|baisse_performance",
#    "priority":        "LOW|MEDIUM|HIGH|VERY_HIGH",
#    "budget":          4500,
#    "deadline":        "2026-05-30",
#    "start_date":      "2026-05-01",
#    "end_date":        "2026-06-30",
#    "estimated_hours": 40,
#    "provider":        "Udemy",
#    "is_confidential": false,
#    "trainer_id":      3,          (null = prestataire externe)
#    "target_job_id":   5,          (optionnel)
#    "employee_ids":    [1, 2, 3],
#    "target_skills":   [{"skill_id": 10, "skill_name": "React", "level": 4}]
#  }
# =============================================================================
@training_bp.route("/hr/training-requests", methods=["POST"])
@jwt_required()
def create_training_request():
    user_id    = get_jwt_identity()
    company_id = _get_company_id(user_id)
    if not company_id:
        return jsonify({"error": "Entreprise introuvable"}), 404

    data = request.get_json(force=True) or {}

    # ── Validation minimale ──────────────────────────────────────────────────
    if not data.get("title", "").strip():
        return jsonify({"error": "Le titre est obligatoire"}), 400

    employee_ids = data.get("employee_ids", [])
    if not employee_ids:
        return jsonify({"error": "Au moins un employé est requis"}), 400

    valid_types = ("mobilite_verticale", "mobilite_horizontale", "baisse_performance")
    if data.get("training_type") not in valid_types:
        return jsonify({"error": f"training_type invalide. Valeurs : {valid_types}"}), 400

    # ── Vérifier que l'employé principal appartient à l'entreprise ──────────
    primary_emp_id = employee_ids[0]
    emp_check = fetch_one(
        "SELECT id FROM employees WHERE id = %s AND company_id = %s",
        (primary_emp_id, company_id)
    )
    if not emp_check:
        return jsonify({"error": "Employé introuvable dans votre entreprise"}), 403

    # ── Insérer la demande principale ────────────────────────────────────────
    conn = get_db_connection()
    cur  = conn.cursor(dictionary=True)
    try:
        cur.execute("""
            INSERT INTO training_requests (
                employee_id, target_job_id, requested_by,
                title, description, training_type,
                priority, status, budget, deadline,
                start_date, end_date, estimated_hours, provider,
                is_confidential, trainer_id,
                published_to_marketplace, missing_skills
            ) VALUES (
                %s, %s, %s,
                %s, %s, %s,
                %s, %s, %s, %s,
                %s, %s, %s, %s,
                %s, %s,
                0, %s
            )
        """, (
            primary_emp_id,
            data.get("target_job_id"),
            user_id,
            data["title"].strip(),
            data.get("description", ""),
            data["training_type"],
            data.get("priority", "MEDIUM"),
            "pending",
            data.get("budget", 0),
            data.get("deadline")      or None,
            data.get("start_date")    or None,
            data.get("end_date")      or None,
            data.get("estimated_hours", 0),
            data.get("provider", ""),
            1 if data.get("is_confidential") else 0,
            data.get("trainer_id"),
            json.dumps(data.get("target_skills", [])),
        ))
        conn.commit()
        new_id = cur.lastrowid

        # ── Employés liés ────────────────────────────────────────────────────
        for emp_id in employee_ids:
            check = fetch_one(
                "SELECT id FROM employees WHERE id = %s AND company_id = %s",
                (emp_id, company_id)
            )
            if check:
                cur.execute("""
                    INSERT IGNORE INTO training_request_employees
                        (training_request_id, employee_id)
                    VALUES (%s, %s)
                """, (new_id, emp_id))

        # ── Compétences liées ────────────────────────────────────────────────
        for skill in data.get("target_skills", []):
            if skill.get("skill_id"):
                cur.execute("""
                    INSERT IGNORE INTO training_request_skills
                        (training_request_id, skill_id, target_level)
                    VALUES (%s, %s, %s)
                """, (new_id, skill["skill_id"], skill.get("level", 3)))

        conn.commit()

    except Error as e:
        conn.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        cur.close()
        conn.close()

    return jsonify({"id": new_id, "message": "Demande créée avec succès"}), 201


# =============================================================================
#  4. DELETE /hr/training-requests/<id>
# =============================================================================
@training_bp.route("/hr/training-requests/<int:request_id>", methods=["DELETE"])
@jwt_required()
def delete_training_request(request_id):
    user_id    = get_jwt_identity()
    company_id = _get_company_id(user_id)
    if not company_id:
        return jsonify({"error": "Entreprise introuvable"}), 404

    if not _owns_request(request_id, company_id):
        return jsonify({"error": "Demande introuvable"}), 404

    result = execute_query(
        "DELETE FROM training_requests WHERE id = %s",
        (request_id,)
    )
    if not result["success"]:
        return jsonify({"error": result.get("error")}), 500

    return jsonify({"message": "Demande supprimée"}), 200


# =============================================================================
#  5. POST /hr/training-requests/<id>/publish
#     Publie la demande sur le marketplace.
# =============================================================================
@training_bp.route("/hr/training-requests/<int:request_id>/publish", methods=["POST"])
@jwt_required()
def publish_training_request(request_id):
    user_id    = get_jwt_identity()
    company_id = _get_company_id(user_id)
    if not company_id:
        return jsonify({"error": "Entreprise introuvable"}), 404

    if not _owns_request(request_id, company_id):
        return jsonify({"error": "Demande introuvable"}), 404

    result = execute_query("""
        UPDATE training_requests
        SET published_to_marketplace = 1
        WHERE id = %s
    """, (request_id,))

    if not result["success"]:
        return jsonify({"error": result.get("error")}), 500

    return jsonify({"message": "Formation publiée sur le marketplace"}), 200


# =============================================================================
#  6. GET /marketplace/missions
#     Toutes les formations publiées — vue formateur.
#     Filtres optionnels : ?type=mobilite_verticale  &priority=HIGH
# =============================================================================
@training_bp.route("/marketplace/missions", methods=["GET"])
@jwt_required()
def get_marketplace_missions():
    type_filter     = request.args.get("type")
    priority_filter = request.args.get("priority")

    where  = ["tr.published_to_marketplace = 1"]
    params = []

    if type_filter:
        where.append("tr.training_type = %s")
        params.append(type_filter)
    if priority_filter:
        where.append("tr.priority = %s")
        params.append(priority_filter)

    rows = fetch_all(f"""
        SELECT
            tr.id,
            tr.title,
            tr.description,
            tr.training_type,
            tr.priority,
            tr.status,
            tr.budget,
            tr.deadline,
            tr.estimated_hours,
            tr.published_to_marketplace,
            DATE_FORMAT(tr.created_at, '%%d/%%m/%%Y') AS posted_at,
            tr.trainer_id,
            u_tr.name   AS trainer_name,
            c.name      AS company_name,
            tr.missing_skills,
            (
                SELECT COUNT(*)
                FROM training_request_employees tre
                WHERE tre.training_request_id = tr.id
            ) AS employee_count
        FROM training_requests tr
        JOIN employees e_main    ON e_main.id = tr.employee_id
        JOIN companies c         ON c.id      = e_main.company_id
        LEFT JOIN trainers t_row ON t_row.id  = tr.trainer_id
        LEFT JOIN users u_tr     ON u_tr.id   = t_row.user_id
        WHERE {" AND ".join(where)}
        ORDER BY tr.created_at DESC
    """, params or None)

    if not rows:
        return jsonify({"missions": []}), 200

    missions = []
    for m in rows:
        skills = fetch_all("""
            SELECT s.name AS skill_name
            FROM training_request_skills trs
            JOIN skills s ON s.id = trs.skill_id
            WHERE trs.training_request_id = %s
        """, (m["id"],)) or []

        missions.append({
            **m,
            "budget":          float(m["budget"]) if m["budget"] else 0,
            "required_skills": [s["skill_name"] for s in skills],
            "missing_skills":  json.loads(m["missing_skills"]) if m.get("missing_skills") else [],
        })

    return jsonify({"missions": missions}), 200


# =============================================================================
#  7. POST /marketplace/missions/<id>/propose
#     Un formateur soumet une offre pour une mission.
# =============================================================================
@training_bp.route("/marketplace/missions/<int:mission_id>/propose", methods=["POST"])
@jwt_required()
def propose_mission(mission_id):
    user_id = get_jwt_identity()

    # Vérifier que la mission est publiée
    mission = fetch_one("""
        SELECT id FROM training_requests
        WHERE id = %s AND published_to_marketplace = 1
    """, (mission_id,))
    if not mission:
        return jsonify({"error": "Mission introuvable ou non publiée"}), 404

    # Vérifier que c'est bien un formateur
    trainer = fetch_one(
        "SELECT id FROM trainers WHERE user_id = %s", (user_id,)
    )
    if not trainer:
        return jsonify({"error": "Seuls les formateurs peuvent soumettre une offre"}), 403

    # Assigner le formateur si aucun n'est encore assigné
    execute_query("""
        UPDATE training_requests
        SET trainer_id = %s
        WHERE id = %s AND trainer_id IS NULL
    """, (trainer["id"], mission_id))

    return jsonify({"message": "Offre soumise avec succès"}), 200