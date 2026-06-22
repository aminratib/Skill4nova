"""
admin_routes.py — Skill4Nova
Blueprint Flask pour toutes les routes d'administration.
Utilise execute_query / fetch_one / fetch_all de app.extensions
(même pattern que le reste du projet).
"""

from flask import Blueprint, jsonify, request, g
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from app.utils.auth import jwt_user_required, role_required
from functools import wraps
from app.extensions import execute_query, fetch_one, fetch_all
import datetime
import decimal


def _serialize(v):
    if isinstance(v, (datetime.datetime, datetime.date)):
        return v.isoformat()
    if isinstance(v, decimal.Decimal):
        return float(v)
    return v

def _clean(rows):
    if rows is None:
        return []
    if isinstance(rows, dict):
        return {k: _serialize(v) for k, v in rows.items()}
    return [{k: _serialize(v) for k, v in row.items()} for row in rows]
def jwt_user_required(fn):
    """Vérifie le JWT et charge g.user depuis la base de données."""
    @wraps(fn)
    @jwt_required()
    def wrapper(*args, **kwargs):
        user_id = get_jwt_identity()
        user = fetch_one("SELECT id, name, email, role, status FROM users WHERE id = %s", (user_id,))
        if not user:
            return jsonify({"error": "Utilisateur introuvable"}), 404
        if user.get("status") == "inactive":
            return jsonify({"error": "Compte désactivé"}), 403
        g.user = user
        return fn(*args, **kwargs)
    return wrapper


def role_required(*roles):
    """Vérifie que g.user possède l'un des rôles autorisés."""
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            if not hasattr(g, "user") or g.user.get("role") not in roles:
                return jsonify({"error": "Accès refusé — rôle insuffisant"}), 403
            return fn(*args, **kwargs)
        return wrapper
    return decorator

admin_bp = Blueprint("admin", __name__)


# ══════════════════════════════════════════════════════════════
#  (Old duplicate routes removed — see sections below)
# ══════════════════════════════════════════════════════════════

# ──────────────────────────────────────────────────────────────────────────────
#  CORS — applied to all responses from this blueprint
# ──────────────────────────────────────────────────────────────────────────────
@admin_bp.after_request
def add_cors_headers(response):
    response.headers["Access-Control-Allow-Origin"]  = "http://localhost:5173"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, PATCH, DELETE, OPTIONS"
    response.headers["Access-Control-Allow-Credentials"] = "true"
    return response


# ─── Auto-init tables at first request ───────────────────────────────────────
_tables_initialized = False

def _ensure_tables():
    """Crée les tables nécessaires si elles n'existent pas encore."""
    global _tables_initialized
    if _tables_initialized:
        return
    _tables_initialized = True
    try:
        execute_query("""
            CREATE TABLE IF NOT EXISTS `activity_logs` (
              `id` int(11) NOT NULL AUTO_INCREMENT,
              `user_id` int(11) NOT NULL,
              `action` varchar(100) NOT NULL,
              `target` varchar(255) DEFAULT NULL,
              `status` varchar(20) DEFAULT 'success',
              `ip_address` varchar(45) DEFAULT NULL,
              `created_at` datetime DEFAULT current_timestamp(),
              PRIMARY KEY (`id`),
              KEY `idx_user_id` (`user_id`),
              KEY `idx_created_at` (`created_at`),
              KEY `idx_action` (`action`),
              CONSTRAINT `fk_al_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        """)
    except Exception:
        pass
    try:
        execute_query("""
            CREATE TABLE IF NOT EXISTS `app_settings` (
              `setting_key` varchar(100) NOT NULL,
              `setting_value` varchar(255) NOT NULL,
              `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
              PRIMARY KEY (`setting_key`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        """)
    except Exception:
        pass


@admin_bp.before_request
def before_request():
    _ensure_tables()


# ─── Helper: log activity ────────────────────────────────────────────────────
def _log_activity(user_id: int, action: str, target: str = None, status: str = "success"):
    """Enregistre une action dans activity_logs."""
    try:
        ip = request.remote_addr if request else None
        execute_query(
            "INSERT INTO activity_logs (user_id, action, target, status, ip_address) VALUES (%s, %s, %s, %s, %s)",
            (user_id, action, target, status, ip)
        )
    except Exception:
        pass


# ─── Public endpoint: log login ──────────────────────────────────────────────
@admin_bp.post("/log-login")
@jwt_user_required
def log_user_login():
    """
    Appelé par le frontend après un login réussi pour tracker la connexion.
    Peut aussi être appelé dans le endpoint /auth/login côté auth blueprint.
    """
    try:
        _log_activity(g.user["id"], "login", g.user.get("email"), "success")
        return jsonify({"message": "logged"}), 200
    except Exception:
        return jsonify({"message": "ok"}), 200


# ============================================================================
# DASHBOARD ADMIN
# ============================================================================
@admin_bp.get("/dashboard-stats")
@jwt_user_required
@role_required("ADMIN")
def dashboard_stats():
    total_users      = fetch_one("SELECT COUNT(*) AS c FROM users")["c"] or 0
    total_employees  = fetch_one("SELECT COUNT(*) AS c FROM employees")["c"] or 0
    total_trainers   = fetch_one("SELECT COUNT(*) AS c FROM trainers")["c"] or 0
    active_24h       = fetch_one(
        "SELECT COUNT(*) AS c FROM users WHERE created_at >= NOW() - INTERVAL 1 DAY"
    )["c"] or 0

    in_training = fetch_one("""
        SELECT COUNT(DISTINCT employee_id) AS c FROM employee_training
        WHERE status IN ('in_progress', 'not_started')
    """)["c"] or 0
    training_rate = round((in_training / total_employees * 100), 1) if total_employees else 0

    total_enrollments = fetch_one("SELECT COUNT(*) AS c FROM employee_training")["c"] or 0
    completed         = fetch_one(
        "SELECT COUNT(*) AS c FROM employee_training WHERE status = 'completed'"
    )["c"] or 0
    completion_rate = round((completed / total_enrollments * 100), 1) if total_enrollments else 0

    active_trainings = fetch_one(
        "SELECT COUNT(*) AS c FROM trainings WHERE status = 'active'"
    )["c"] or 0

    critical_count_row = fetch_one("""
        SELECT COUNT(*) AS c FROM (
            SELECT e.id,
                ROUND(SUM(LEAST(COALESCE(es.current_level,0),js.required_level)) /
                    NULLIF(SUM(js.required_level),0)*100,1) AS score
            FROM employees e
            JOIN jobs j ON j.id=e.job_id
            JOIN job_skills js ON js.job_id=j.id
            LEFT JOIN employee_skills es ON es.skill_id=js.skill_id AND es.employee_id=e.id
            GROUP BY e.id HAVING score < 60
        ) sub
    """)
    critical_count = critical_count_row["c"] if critical_count_row else 0
    critical_rate  = round((critical_count / total_employees * 100), 1) if total_employees else 0

    avg_score_row = fetch_one("""
        SELECT ROUND(AVG(score),1) AS avg_score FROM (
            SELECT e.id,
                ROUND(SUM(LEAST(COALESCE(es.current_level,0),js.required_level)) /
                    NULLIF(SUM(js.required_level),0)*100,1) AS score
            FROM employees e
            JOIN jobs j ON j.id=e.job_id
            JOIN job_skills js ON js.job_id=j.id
            LEFT JOIN employee_skills es ON es.skill_id=js.skill_id AND es.employee_id=e.id
            GROUP BY e.id
        ) sub
    """)
    avg_score = avg_score_row["avg_score"] if avg_score_row and avg_score_row["avg_score"] else 0

    score_by_dept = _clean(fetch_all("""
        SELECT COALESCE(jc.department,'Autre') AS department,
            COUNT(DISTINCT e.id) AS employee_count,
            ROUND(AVG(CASE WHEN total_req>0 THEN ROUND(acquired/total_req*100,1) ELSE 100 END),1) AS avg_score
        FROM employees e
        JOIN jobs j ON j.id=e.job_id
        LEFT JOIN job_categories jc ON jc.id=j.category_id
        JOIN (
            SELECT e2.id AS emp_id,
                SUM(LEAST(COALESCE(es.current_level,0),js.required_level)) AS acquired,
                SUM(js.required_level) AS total_req
            FROM employees e2
            JOIN jobs j2 ON j2.id=e2.job_id
            JOIN job_skills js ON js.job_id=j2.id
            LEFT JOIN employee_skills es ON es.skill_id=js.skill_id AND es.employee_id=e2.id
            GROUP BY e2.id
        ) scores ON scores.emp_id=e.id
        GROUP BY COALESCE(jc.department,'Autre')
        ORDER BY avg_score ASC
    """))

    critical_by_dept = _clean(fetch_all("""
        SELECT COALESCE(jc.department,'Autre') AS department,
            COUNT(DISTINCT e.id) AS total,
            SUM(CASE WHEN score<60 THEN 1 ELSE 0 END) AS critical
        FROM employees e
        JOIN jobs j ON j.id=e.job_id
        LEFT JOIN job_categories jc ON jc.id=j.category_id
        JOIN (
            SELECT e2.id AS emp_id,
                ROUND(SUM(LEAST(COALESCE(es.current_level,0),js.required_level)) /
                    NULLIF(SUM(js.required_level),0)*100,1) AS score
            FROM employees e2
            JOIN jobs j2 ON j2.id=e2.job_id
            JOIN job_skills js ON js.job_id=j2.id
            LEFT JOIN employee_skills es ON es.skill_id=js.skill_id AND es.employee_id=e2.id
            GROUP BY e2.id
        ) scores ON scores.emp_id=e.id
        GROUP BY COALESCE(jc.department,'Autre')
        ORDER BY critical DESC
    """))

    top_missing_skills = _clean(fetch_all("""
        SELECT s.name AS skill_name, s.category,
            COUNT(DISTINCT e.id) AS employees_missing,
            SUM(js.required_level - COALESCE(es.current_level,0)) AS total_gap
        FROM employees e
        JOIN jobs j ON j.id=e.job_id
        JOIN job_skills js ON js.job_id=j.id
        JOIN skills s ON s.id=js.skill_id
        LEFT JOIN employee_skills es ON es.skill_id=js.skill_id AND es.employee_id=e.id
        WHERE js.required_level > COALESCE(es.current_level,0)
        GROUP BY s.id
        ORDER BY employees_missing DESC, total_gap DESC
        LIMIT 8
    """))

    training_monthly = _clean(fetch_all("""
        SELECT DATE_FORMAT(t.created_at,'%b') AS month,
            MONTH(t.created_at) AS month_num,
            YEAR(t.created_at) AS year_num,
            COUNT(DISTINCT t.id) AS total,
            SUM(CASE WHEN t.status='active' THEN 1 ELSE 0 END) AS active,
            SUM(CASE WHEN t.status='completed' THEN 1 ELSE 0 END) AS completed_count
        FROM trainings t
        WHERE t.created_at >= NOW() - INTERVAL 6 MONTH
        GROUP BY YEAR(t.created_at), MONTH(t.created_at)
        ORDER BY year_num, month_num
    """))

    user_growth = _clean(fetch_all("""
        SELECT DATE_FORMAT(created_at,'%b') AS month,
            COUNT(*) AS nouveaux
        FROM users
        WHERE created_at >= NOW() - INTERVAL 6 MONTH
        GROUP BY YEAR(created_at), MONTH(created_at)
        ORDER BY MIN(created_at)
    """))

    users_by_role = _clean(fetch_all(
        "SELECT role, COUNT(*) AS count FROM users GROUP BY role ORDER BY count DESC"
    ))

    recent_users = _clean(fetch_all("""
        SELECT u.id, u.name, u.email, u.role, u.status, u.created_at,
            COALESCE(c.name,'N/A') AS company,
            COALESCE(on2.avatar_url, NULL) AS avatar_url
        FROM users u
        LEFT JOIN companies c ON c.id=u.company_id
        LEFT JOIN employees emp ON emp.user_id=u.id
        LEFT JOIN orgchart_nodes on2 ON on2.employee_id=emp.id
        ORDER BY u.id DESC LIMIT 8
    """))

    critical_employees_list = _clean(fetch_all("""
        SELECT u.name, u.email,
            COALESCE(j.title,'N/A') AS job_title,
            COALESCE(jc.department,'N/A') AS department,
            ROUND(SUM(LEAST(COALESCE(es.current_level,0),js.required_level)) /
                NULLIF(SUM(js.required_level),0)*100,1) AS score,
            COUNT(CASE WHEN js.required_level>COALESCE(es.current_level,0) THEN 1 END) AS gaps,
            COALESCE(on2.avatar_url, NULL) AS avatar_url
        FROM employees e
        JOIN users u ON u.id=e.user_id
        JOIN jobs j ON j.id=e.job_id
        LEFT JOIN job_categories jc ON jc.id=j.category_id
        JOIN job_skills js ON js.job_id=j.id
        LEFT JOIN employee_skills es ON es.skill_id=js.skill_id AND es.employee_id=e.id
        LEFT JOIN orgchart_nodes on2 ON on2.employee_id=e.id
        GROUP BY e.id
        HAVING score < 60
        ORDER BY score ASC
        LIMIT 10
    """))

    trainer_performance = _clean(fetch_all("""
        SELECT u.name AS trainer_name,
            COUNT(DISTINCT t.id) AS trainings_count,
            COUNT(DISTINCT et.employee_id) AS trainees,
            ROUND(AVG(ev.score),1) AS avg_eval_score,
            SUM(CASE WHEN et.status='completed' THEN 1 ELSE 0 END) AS completions,
            COALESCE(on2.avatar_url, NULL) AS avatar_url
        FROM trainers tr
        JOIN users u ON u.id=tr.user_id
        LEFT JOIN trainings t ON t.trainer_id=tr.id
        LEFT JOIN employee_training et ON et.training_id=t.id
        LEFT JOIN evaluations ev ON ev.training_id=t.id
        LEFT JOIN orgchart_nodes on2 ON on2.employee_id=tr.id
        GROUP BY tr.id
        ORDER BY avg_eval_score DESC
        LIMIT 6
    """))

    return jsonify({
        "stats": {
            "total_users":      total_users,
            "total_employees":  total_employees,
            "total_trainers":   total_trainers,
            "active_24h":       active_24h,
            "training_rate":    training_rate,
            "completion_rate":  completion_rate,
            "active_trainings": active_trainings,
            "critical_rate":    critical_rate,
            "critical_count":   critical_count,
            "avg_score":        avg_score,
            "uptime":           "99.9%",
        },
        "score_by_dept":       score_by_dept,
        "critical_by_dept":    critical_by_dept,
        "top_missing_skills":  top_missing_skills,
        "training_monthly":    training_monthly,
        "user_growth":         user_growth,
        "users_by_role":       users_by_role,
        "recent_users":        recent_users,
        "critical_employees":  critical_employees_list,
        "trainer_performance": trainer_performance,
    }), 200


@admin_bp.get("/dashboard")
@jwt_user_required
@role_required("ADMIN")
def admin_dashboard():
    return dashboard_stats()


# ============================================================================
# GESTION DES UTILISATEURS — CRUD COMPLET
# ============================================================================
@admin_bp.get("/users")
@jwt_user_required
@role_required("ADMIN")
def get_all_users():
    users = _clean(fetch_all("""
        SELECT u.id, u.name, u.email, u.role, u.status, u.created_at,
            COALESCE(c.name,'N/A') AS company_name,
            u.company_id,
            COALESCE(on2.avatar_url, NULL) AS avatar_url,
            COALESCE(e.job_id, NULL) AS job_id,
            COALESCE(j.title, NULL) AS job_title,
            COALESCE(jc.department, NULL) AS department
        FROM users u
        LEFT JOIN companies c ON c.id=u.company_id
        LEFT JOIN employees e ON e.user_id=u.id
        LEFT JOIN jobs j ON j.id=e.job_id
        LEFT JOIN job_categories jc ON jc.id=j.category_id
        LEFT JOIN orgchart_nodes on2 ON on2.employee_id=e.id
        ORDER BY u.created_at DESC
    """))
    return jsonify({"users": users}), 200


@admin_bp.get("/users/<int:user_id>")
@jwt_user_required
@role_required("ADMIN")
def get_user_details(user_id: int):
    user = _clean(fetch_one("""
        SELECT u.id, u.name, u.email, u.role, u.status, u.created_at, u.company_id,
            COALESCE(c.name,'N/A') AS company_name,
            COALESCE(on2.avatar_url, NULL) AS avatar_url
        FROM users u
        LEFT JOIN companies c ON c.id=u.company_id
        LEFT JOIN employees emp ON emp.user_id=u.id
        LEFT JOIN orgchart_nodes on2 ON on2.employee_id=emp.id
        WHERE u.id=%s
    """, (user_id,)))
    if not user:
        return jsonify({"error": "User not found"}), 404

    employee = _clean(fetch_one("""
        SELECT e.*, j.title AS job_title, jc.department,
            COALESCE(c.name,'N/A') AS company_name
        FROM employees e
        LEFT JOIN jobs j ON j.id=e.job_id
        LEFT JOIN job_categories jc ON jc.id=j.category_id
        LEFT JOIN companies c ON c.id=e.company_id
        WHERE e.user_id=%s
    """, (user_id,)))

    trainer = _clean(fetch_one("SELECT * FROM trainers WHERE user_id=%s", (user_id,)))

    skills = []
    score  = None
    trainings = []
    if employee:
        emp_id = employee["id"]
        skills = _clean(fetch_all("""
            SELECT s.name, s.category, s.type, es.current_level,
                js.required_level,
                CASE WHEN es.current_level >= js.required_level THEN 1 ELSE 0 END AS met
            FROM employee_skills es
            JOIN skills s ON s.id=es.skill_id
            LEFT JOIN job_skills js ON js.skill_id=es.skill_id AND js.job_id=(
                SELECT job_id FROM employees WHERE id=%s
            )
            WHERE es.employee_id=%s
            ORDER BY met ASC, s.category
        """, (emp_id, emp_id)))

        score_row = fetch_one("""
            SELECT ROUND(SUM(LEAST(COALESCE(es.current_level,0),js.required_level)) /
                NULLIF(SUM(js.required_level),0)*100,1) AS score
            FROM employees e
            JOIN jobs j ON j.id=e.job_id
            JOIN job_skills js ON js.job_id=j.id
            LEFT JOIN employee_skills es ON es.skill_id=js.skill_id AND es.employee_id=e.id
            WHERE e.id=%s
        """, (emp_id,))
        score = _serialize(score_row["score"]) if score_row and score_row["score"] is not None else None

        trainings = _clean(fetch_all("""
            SELECT t.title, t.status AS training_status, et.status, et.progress,
                t.start_date, t.end_date
            FROM employee_training et
            JOIN trainings t ON t.id=et.training_id
            WHERE et.employee_id=%s
            ORDER BY t.created_at DESC LIMIT 5
        """, (emp_id,)))

    certifications = _clean(fetch_all(
        "SELECT * FROM user_certifications WHERE user_id=%s ORDER BY issue_date DESC",
        (user_id,)
    ))

    return jsonify({
        "user":           user,
        "employee":       employee,
        "trainer":        trainer,
        "skills":         skills,
        "score":          score,
        "trainings":      trainings,
        "certifications": certifications,
    }), 200


@admin_bp.put("/users/<int:user_id>/role")
@jwt_user_required
@role_required("ADMIN")
def update_user_role(user_id: int):
    data     = request.get_json()
    new_role = data.get("role")
    if new_role not in ["ADMIN", "HR_MANAGER", "EMPLOYEE", "TRAINER"]:
        return jsonify({"error": "Invalid role"}), 400
    user = fetch_one("SELECT id, name FROM users WHERE id=%s", (user_id,))
    if not user:
        return jsonify({"error": "User not found"}), 404
    execute_query("UPDATE users SET role=%s WHERE id=%s", (new_role, user_id))
    _log_activity(g.user["id"], "update_role", f"user:{user_id}:{user['name']} → {new_role}")
    return jsonify({"message": "Role updated", "role": new_role}), 200


@admin_bp.put("/users/<int:user_id>/status")
@jwt_user_required
@role_required("ADMIN")
def update_user_status(user_id: int):
    data   = request.get_json()
    status = data.get("status")
    if status not in ["active", "pending", "inactive"]:
        return jsonify({"error": "Invalid status"}), 400
    user = fetch_one("SELECT id, name FROM users WHERE id=%s", (user_id,))
    if not user:
        return jsonify({"error": "User not found"}), 404
    execute_query("UPDATE users SET status=%s WHERE id=%s", (status, user_id))
    _log_activity(g.user["id"], "update_status", f"user:{user_id}:{user['name']} → {status}")
    return jsonify({"message": "Status updated", "status": status}), 200


@admin_bp.put("/users/<int:user_id>")
@jwt_user_required
@role_required("ADMIN")
def update_user(user_id: int):
    """Mise à jour complète d'un utilisateur (nom, email, rôle, statut, entreprise)."""
    data = request.get_json()
    allowed = ["name", "email", "role", "status", "company_id"]
    updates = {k: v for k, v in data.items() if k in allowed}
    if not updates:
        return jsonify({"error": "No valid fields"}), 400

    if "role" in updates and updates["role"] not in ["ADMIN","HR_MANAGER","EMPLOYEE","TRAINER"]:
        return jsonify({"error": "Invalid role"}), 400
    if "status" in updates and updates["status"] not in ["active","pending","inactive"]:
        return jsonify({"error": "Invalid status"}), 400

    user = fetch_one("SELECT id, name FROM users WHERE id=%s", (user_id,))
    if not user:
        return jsonify({"error": "User not found"}), 404

    set_clause = ", ".join(f"{k}=%s" for k in updates)
    values     = list(updates.values()) + [user_id]
    execute_query(f"UPDATE users SET {set_clause} WHERE id=%s", values)
    _log_activity(g.user["id"], "update_user", f"user:{user_id}:{user['name']}")
    return jsonify({"message": "User updated"}), 200


@admin_bp.delete("/users/<int:user_id>")
@jwt_user_required
@role_required("ADMIN")
def delete_user(user_id: int):
    """Suppression complète d'un utilisateur et de ses données liées."""
    if g.user["id"] == user_id:
        return jsonify({"error": "Cannot delete yourself"}), 403

    user = fetch_one("SELECT id, name FROM users WHERE id=%s", (user_id,))
    if not user:
        return jsonify({"error": "User not found"}), 404

    employee = fetch_one("SELECT id FROM employees WHERE user_id=%s", (user_id,))
    if employee:
        emp_id = employee["id"]
        execute_query("DELETE FROM employee_skills WHERE employee_id=%s",    (emp_id,))
        execute_query("DELETE FROM employee_training WHERE employee_id=%s",  (emp_id,))
        execute_query("DELETE FROM evaluations WHERE employee_id=%s",        (emp_id,))
        execute_query("DELETE FROM orgchart_nodes WHERE employee_id=%s",     (emp_id,))
        execute_query("DELETE FROM employees WHERE id=%s",                   (emp_id,))

    trainer = fetch_one("SELECT id FROM trainers WHERE user_id=%s", (user_id,))
    if trainer:
        execute_query("DELETE FROM trainers WHERE id=%s", (trainer["id"],))

    execute_query("DELETE FROM user_certifications WHERE user_id=%s", (user_id,))
    execute_query("DELETE FROM user_education WHERE user_id=%s",      (user_id,))
    execute_query("DELETE FROM notification_settings WHERE user_id=%s",(user_id,))
    # Supprimer les logs de l'utilisateur (la FK ON DELETE CASCADE gère déjà ça,
    # mais on le fait manuellement au cas où la FK n'est pas active)
    try:
        execute_query("DELETE FROM activity_logs WHERE user_id=%s", (user_id,))
    except Exception:
        pass
    execute_query("DELETE FROM users WHERE id=%s", (user_id,))

    _log_activity(g.user["id"], "delete", f"user:{user_id}:{user['name']}")
    return jsonify({"message": "User deleted"}), 200


# ============================================================================
# ACTIVITY LOGS
# ============================================================================
@admin_bp.get("/activity")
@jwt_user_required
@role_required("ADMIN")
def get_activity_logs():
    """Retourne les logs d'activité réels depuis activity_logs."""
    page     = request.args.get("page", 1, type=int)
    per_page = request.args.get("per_page", 200, type=int)
    action   = request.args.get("action")
    role     = request.args.get("role")
    status   = request.args.get("status")

    where_clauses = []
    params = []
    if action and action != "ALL":
        where_clauses.append("al.action = %s")
        params.append(action)
    if role and role != "ALL":
        where_clauses.append("u.role = %s")
        params.append(role)
    if status and status != "ALL":
        where_clauses.append("al.status = %s")
        params.append(status)

    where_sql = ("WHERE " + " AND ".join(where_clauses)) if where_clauses else ""

    try:
        # Count total
        count_row = fetch_one(f"""
            SELECT COUNT(*) AS c FROM activity_logs al
            JOIN users u ON u.id=al.user_id
            {where_sql}
        """, params if params else None)
        total = count_row["c"] if count_row else 0

        logs = _clean(fetch_all(f"""
            SELECT al.id, u.name AS user_name, u.email AS user_email,
                u.role, al.action, al.target, al.created_at, al.status,
                al.ip_address,
                COALESCE(on2.avatar_url, NULL) AS avatar_url
            FROM activity_logs al
            JOIN users u ON u.id=al.user_id
            LEFT JOIN employees emp ON emp.user_id=u.id
            LEFT JOIN orgchart_nodes on2 ON on2.employee_id=emp.id
            {where_sql}
            ORDER BY al.created_at DESC
            LIMIT %s OFFSET %s
        """, (params + [per_page, (page - 1) * per_page]) if params else [per_page, (page - 1) * per_page]))

        return jsonify({"logs": logs, "total": total, "page": page, "per_page": per_page}), 200

    except Exception as e:
        # Table manquante ou autre erreur DB
        return jsonify({"logs": [], "total": 0, "error": str(e)}), 200


@admin_bp.delete("/activity")
@jwt_user_required
@role_required("ADMIN")
def clear_activity_logs():
    """Vide tous les logs d'activité (action irréversible)."""
    try:
        execute_query("DELETE FROM activity_logs")
        _log_activity(g.user["id"], "clear_logs", "activity_logs")
        return jsonify({"message": "Logs cleared"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ============================================================================
# STATISTIQUES SYSTÈME
# ============================================================================
@admin_bp.get("/system-stats")
@jwt_user_required
@role_required("ADMIN")
def system_stats():
    role_stats   = _clean(fetch_all("SELECT role, COUNT(*) AS count FROM users GROUP BY role"))
    status_stats = _clean(fetch_all("SELECT status, COUNT(*) AS count FROM users GROUP BY status"))
    company_stats = _clean(fetch_all("""
        SELECT c.name, COUNT(u.id) AS user_count
        FROM companies c
        LEFT JOIN users u ON u.company_id=c.id
        GROUP BY c.id ORDER BY user_count DESC LIMIT 10
    """))

    # Activity stats from real logs
    activity_stats = {}
    try:
        action_counts = _clean(fetch_all("""
            SELECT action, COUNT(*) AS count
            FROM activity_logs
            WHERE created_at >= NOW() - INTERVAL 30 DAY
            GROUP BY action
            ORDER BY count DESC
        """))
        activity_stats = {r["action"]: r["count"] for r in action_counts}
    except Exception:
        pass

    return jsonify({
        "role_stats":      role_stats,
        "status_stats":    status_stats,
        "company_stats":   company_stats,
        "activity_stats":  activity_stats,
    }), 200


# ============================================================================
# PARAMÈTRES SYSTÈME
# ============================================================================
DEFAULT_SETTINGS = {
    "maintenanceMode":    False,
    "emailNotifications": True,
    "autoApproveUsers":   False,
    "debugMode":          False,
    "corsStrict":         True,
    "auditLogs":          True,
    "twoFactor":          False,
    "rateLimiting":       True,
    "backupEnabled":      True,
    "analyticsTracking":  True,
}

@admin_bp.get("/settings")
@jwt_user_required
@role_required("ADMIN")
def get_settings():
    """Retourne les paramètres système depuis la table app_settings."""
    try:
        rows = fetch_all("SELECT setting_key, setting_value FROM app_settings")
        settings = dict(DEFAULT_SETTINGS)
        if rows:
            for row in rows:
                key = row["setting_key"]
                val = row["setting_value"]
                if key in settings:
                    settings[key] = val.lower() == "true" if isinstance(val, str) else bool(val)
        return jsonify({"settings": settings}), 200
    except Exception:
        return jsonify({"settings": DEFAULT_SETTINGS}), 200


@admin_bp.post("/settings")
@jwt_user_required
@role_required("ADMIN")
def save_settings():
    """Sauvegarde les paramètres système dans la table app_settings."""
    data = request.get_json()
    if not data:
        return jsonify({"error": "No data"}), 400

    allowed_keys = set(DEFAULT_SETTINGS.keys())

    try:
        for key, value in data.items():
            if key not in allowed_keys:
                continue
            str_value = "true" if value else "false"
            execute_query(
                "INSERT INTO app_settings (setting_key, setting_value) VALUES (%s, %s) "
                "ON DUPLICATE KEY UPDATE setting_value=%s",
                (key, str_value, str_value)
            )

        _log_activity(g.user["id"], "settings", "system_settings")
        return jsonify({"message": "Settings saved"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ============================================================================
# COMPANIES
# ============================================================================
@admin_bp.get("/companies")
@jwt_user_required
@role_required("ADMIN")
def get_companies():
    companies = _clean(fetch_all("""
        SELECT c.*, COUNT(u.id) AS user_count
        FROM companies c
        LEFT JOIN users u ON u.company_id=c.id
        GROUP BY c.id ORDER BY c.name
    """))
    return jsonify({"companies": companies}), 200


# ============================================================================
# INIT — Appeler dans app.py au démarrage
# ============================================================================
def init_admin_tables(app):
    """
    Appeler dans app.py :
        from app.routes.admin import admin_bp, init_admin_tables
        init_admin_tables(app)
    """
    with app.app_context():
        _ensure_tables()