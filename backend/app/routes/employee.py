"""
Blueprint « employee » — Espace employé de Skill4Nova
Endpoints REST pour le dashboard, compétences, formations,
demandes de formation, analyse de poste, sessions et évaluations.

Schéma SQL utilisé :
  users, employees, employee_skills, employee_training,
  skills, skill_tasks, job_skills, jobs, job_categories,
  trainings, training_requests, training_request_skills,
  training_sessions, training_attendances,
  resources, evaluations,
  user_profiles, user_certifications, user_experiences, user_education
"""

from datetime import date, datetime
from flask import Blueprint, g, jsonify, request
import logging

from app.extensions import execute_query, fetch_all, fetch_one
from app.utils.auth import jwt_user_required, role_required

logger = logging.getLogger(__name__)

employee_bp = Blueprint("employee", __name__)


# ─── Helpers internes ─────────────────────────────────────────────────────────

def _get_employee(user_id: int) -> dict | None:
    """Retourne la ligne employees + infos job pour user_id."""
    return fetch_one(
        """SELECT e.id, e.user_id, e.company_id, e.job_id, e.hire_date,
                  j.title AS job_title, j.level AS job_level,
                  jc.name AS category_name, jc.department
           FROM employees e
           LEFT JOIN jobs j        ON j.id  = e.job_id
           LEFT JOIN job_categories jc ON jc.id = j.category_id
           WHERE e.user_id = %s
           LIMIT 1""",
        (user_id,),
    )


def _compliance_score(employee_id: int, job_id: int) -> float:
    """Calcule le score de conformité (%) de l'employé vs son poste."""
    row = fetch_one(
        """SELECT
               SUM(js.required_level)                                        AS total_req,
               SUM(LEAST(COALESCE(es.current_level, 0), js.required_level)) AS total_got
           FROM job_skills js
           LEFT JOIN employee_skills es
               ON es.skill_id = js.skill_id AND es.employee_id = %s
           WHERE js.job_id = %s""",
        (employee_id, job_id),
    )
    if not row or not row["total_req"]:
        return 0.0
    return round(float(row["total_got"]) / float(row["total_req"]) * 100, 1)


def _seniority_months(hire_date) -> int | None:
    """Retourne l'ancienneté en mois depuis hire_date."""
    if not hire_date:
        return None
    try:
        if isinstance(hire_date, (date, datetime)):
            hd = hire_date if isinstance(hire_date, date) else hire_date.date()
        else:
            hd = datetime.strptime(str(hire_date), "%Y-%m-%d").date()
        today = date.today()
        return (today.year - hd.year) * 12 + (today.month - hd.month)
    except Exception:
        return None


# ══════════════════════════════════════════════════════════════════════════════
# 1. DASHBOARD — /employee/dashboard-stats
# ══════════════════════════════════════════════════════════════════════════════

@employee_bp.get("/dashboard-stats")
@jwt_user_required
@role_required("EMPLOYEE")
def dashboard_stats():
    """
    Toutes les métriques personnalisées pour le tableau de bord :
    profil, score de conformité, analyse compétences, formations,
    activité mensuelle, streak, formations recommandées.
    """
    user_id = g.current_user.get("user_id") or g.current_user.get("id")

    # ── Profil complet ─────────────────────────────────────────────────────────
    user = fetch_one(
        """SELECT u.id, u.name, u.email, u.status, u.created_at,
                  c.name  AS company,
                  e.id    AS employee_id,
                  e.job_id, e.hire_date,
                  j.title AS position, j.level,
                  jc.name AS category, jc.department,
                  up.avatar_url, up.bio, up.location, up.phone
           FROM users u
           LEFT JOIN employees      e  ON e.user_id  = u.id
           LEFT JOIN companies      c  ON c.id        = u.company_id
           LEFT JOIN jobs           j  ON j.id        = e.job_id
           LEFT JOIN job_categories jc ON jc.id       = j.category_id
           LEFT JOIN user_profiles  up ON up.user_id  = u.id
           WHERE u.id = %s""",
        (user_id,),
    )
    if not user:
        return jsonify({"error": "User not found"}), 404

    employee_id = user.get("employee_id")
    job_id      = user.get("job_id")

    seniority_m = _seniority_months(user.get("hire_date"))
    profile = {
        "name":       user["name"],
        "email":      user["email"],
        "position":   user.get("position") or "Non assigné",
        "level":      user.get("level") or "—",
        "department": user.get("department") or user.get("category") or "—",
        "company":    user.get("company") or "—",
        "experience": f"{seniority_m or 0} mois",
        "hire_date":  str(user["hire_date"]) if user.get("hire_date") else None,
        "avatar_url": user.get("avatar_url"),
        "bio":        user.get("bio"),
        "location":   user.get("location"),
    }

    target_position = {
        "title":      user.get("position") or "Non assigné",
        "level":      user.get("level") or "—",
        "department": user.get("department") or "—",
        "category":   user.get("category") or "—",
    }

    # ── Score de conformité ────────────────────────────────────────────────────
    radial_score = 0.0
    if employee_id and job_id:
        radial_score = _compliance_score(employee_id, job_id)

    # ── Analyse d'écarts compétences ──────────────────────────────────────────
    skills_gap: list = []
    if employee_id and job_id:
        rows = fetch_all(
            """SELECT
                   s.id AS skill_id, s.name AS skill_name,
                   COALESCE(s.category, 'Autre') AS skill_category,
                   js.required_level,
                   COALESCE(es.current_level, 0) AS current_level
               FROM job_skills js
               JOIN  skills s ON s.id = js.skill_id
               LEFT JOIN employee_skills es
                   ON es.skill_id = js.skill_id AND es.employee_id = %s
               WHERE js.job_id = %s
               ORDER BY (js.required_level - COALESCE(es.current_level, 0)) DESC, s.name""",
            (employee_id, job_id),
        ) or []
        for r in rows:
            gap = int(r["required_level"]) - int(r["current_level"])
            pct = (int(r["current_level"]) / int(r["required_level"]) * 100) if r["required_level"] else 100
            if pct >= 100:   status = "mastered"
            elif pct >= 75:  status = "good"
            elif pct >= 50:  status = "medium"
            else:            status = "critical"
            skills_gap.append({**r, "gap": max(0, gap), "gap_status": status})

    total_skills_required = len(skills_gap)
    skills_mastered       = sum(1 for s in skills_gap if s["gap_status"] == "mastered")
    skills_to_develop     = sum(1 for s in skills_gap if s["gap"] > 0)

    # ── Formations (employee_training) ────────────────────────────────────────
    ongoing_courses:   list = []
    completed_courses: list = []
    if employee_id:
        rows = fetch_all(
            """SELECT t.id AS training_id, t.title,
                      t.start_date, t.end_date,
                      et.progress, et.status,
                      u_tr.name AS instructor_name,
                      (SELECT COUNT(*) FROM resources r WHERE r.training_id = t.id) AS total_modules
               FROM employee_training et
               JOIN trainings t ON t.id = et.training_id
               LEFT JOIN trainers  tr   ON tr.id   = t.trainer_id
               LEFT JOIN users     u_tr ON u_tr.id = tr.user_id
               WHERE et.employee_id = %s
               ORDER BY et.id DESC""",
            (employee_id,),
        ) or []
        for tr in rows:
            if tr["status"] == "completed":
                completed_courses.append({
                    "training_id":     tr["training_id"],
                    "title":           tr["title"],
                    "completed_at":    str(tr["end_date"]) if tr.get("end_date") else None,
                    "completion_date": str(tr["end_date"]) if tr.get("end_date") else None,
                    "certificate_url": None,
                })
            else:
                ongoing_courses.append({
                    "training_id":      tr["training_id"],
                    "title":            tr["title"],
                    "progress":         tr["progress"] or 0,
                    "start_date":       str(tr["start_date"]) if tr.get("start_date") else None,
                    "status":           tr["status"],
                    "completed_modules": 0,
                    "total_modules":    tr["total_modules"] or 0,
                    "instructor_name":  tr.get("instructor_name"),
                })

    # ── Recommandations (formations non encore suivies) ────────────────────────
    recommended_courses: list = []
    if employee_id:
        recommended_courses = fetch_all(
            """SELECT t.id, t.title,
                      COALESCE(t.description, '') AS description,
                      t.status, u_tr.name AS instructor_name,
                      0 AS skill_match
               FROM trainings t
               LEFT JOIN trainers  tr   ON tr.id   = t.trainer_id
               LEFT JOIN users     u_tr ON u_tr.id = tr.user_id
               WHERE t.id NOT IN (
                   SELECT training_id FROM employee_training WHERE employee_id = %s
               )
               ORDER BY t.id DESC LIMIT 6""",
            (employee_id,),
        ) or []

    # ── Activité mensuelle (6 derniers mois) ───────────────────────────────────
    training_activity: list = []
    if employee_id:
        training_activity = fetch_all(
            """SELECT DATE_FORMAT(tr.created_at, '%%b') AS month,
                      COUNT(*) AS count,
                      SUM(CASE WHEN tr.status = 'approved' THEN 1 ELSE 0 END) AS completed
               FROM training_requests tr
               WHERE tr.employee_id = %s
                 AND tr.created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
               GROUP BY DATE_FORMAT(tr.created_at, '%%Y-%%m')
               ORDER BY MIN(tr.created_at)""",
            (employee_id,),
        ) or []

    # ── Streak (jours actifs cette semaine avec formations) ────────────────────
    streak_days = 0
    streak_week: list = []
    day_labels = ["D", "L", "M", "M", "J", "V", "S"]
    if employee_id:
        week_rows = fetch_all(
            """SELECT DAYOFWEEK(t.start_date) AS dow
               FROM employee_training et
               JOIN trainings t ON t.id = et.training_id
               WHERE et.employee_id = %s
                 AND t.start_date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
               GROUP BY DAYOFWEEK(t.start_date)""",
            (employee_id,),
        ) or []
        active_dows = {int(r["dow"]) for r in week_rows}
        streak_week = [{"label": day_labels[i], "active": (i + 1) in active_dows} for i in range(7)]
        streak_days = len(active_dows)

    # ── Stats globales ─────────────────────────────────────────────────────────
    total_t         = len(ongoing_courses) + len(completed_courses)
    completed_count = len(completed_courses)
    in_progress_cnt = len(ongoing_courses)
    avg_progress    = (
        round(sum(c["progress"] for c in ongoing_courses) / len(ongoing_courses))
        if ongoing_courses else 0
    )
    completion_rate = round(completed_count / total_t * 100) if total_t else 0

    return jsonify({
        "profile":               profile,
        "target_position":       target_position,
        "radial_score":          radial_score,
        "skills_gap":            skills_gap,
        "total_skills_required": total_skills_required,
        "skills_mastered":       skills_mastered,
        "skills_to_develop":     skills_to_develop,
        "ongoing_courses":       ongoing_courses,
        "completed_courses":     completed_courses,
        "completed_count":       completed_count,
        "in_progress_count":     in_progress_cnt,
        "recommended_courses":   recommended_courses,
        "streak_days":           streak_days,
        "streak_week":           streak_week,
        "training_activity":     training_activity,
        "stats": {
            "total_trainings": total_t,
            "completion_rate": completion_rate,
            "avg_progress":    avg_progress,
        },
        "employee_id": employee_id,
        "last_updated": datetime.utcnow().isoformat(),
    }), 200


# ══════════════════════════════════════════════════════════════════════════════
# 2. DASHBOARD SIMPLIFIÉ — /employee/dashboard  (pour EmployeeProgressionPage)
# ══════════════════════════════════════════════════════════════════════════════

@employee_bp.get("/dashboard")
@jwt_user_required
@role_required("EMPLOYEE")
def employee_dashboard():
    """Vue allégée : employee, my_skills, required_skills, my_trainings, stats."""
    user_id = g.current_user.get("user_id") or g.current_user.get("id")

    emp = fetch_one(
        """SELECT e.id, e.job_id, e.hire_date,
                  u.name, u.email, u.status AS user_status,
                  j.title AS job_title, j.level AS job_level,
                  c.name  AS company_name
           FROM employees e
           JOIN users u    ON u.id = e.user_id
           LEFT JOIN jobs j ON j.id = e.job_id
           LEFT JOIN companies c ON c.id = e.company_id
           WHERE e.user_id = %s""",
        (user_id,),
    )
    if not emp:
        return jsonify({"error": "Employee not found"}), 404

    employee_id = emp["id"]
    job_id      = emp.get("job_id")

    my_skills = fetch_all(
        """SELECT es.skill_id, s.name AS skill_name,
                  COALESCE(s.category,'Autre') AS skill_category,
                  s.type, es.current_level, es.updated_at
           FROM employee_skills es
           JOIN skills s ON s.id = es.skill_id
           WHERE es.employee_id = %s
           ORDER BY s.category, s.name""",
        (employee_id,),
    ) or []

    required_skills: list = []
    if job_id:
        required_skills = fetch_all(
            """SELECT s.id AS skill_id, s.name AS skill_name,
                      COALESCE(s.category,'Autre') AS skill_category,
                      js.required_level,
                      COALESCE(es.current_level, 0) AS current_level,
                      (js.required_level - COALESCE(es.current_level, 0)) AS gap
               FROM job_skills js
               JOIN skills s ON s.id = js.skill_id
               LEFT JOIN employee_skills es
                   ON es.skill_id = js.skill_id AND es.employee_id = %s
               WHERE js.job_id = %s
               ORDER BY gap DESC, s.name""",
            (employee_id, job_id),
        ) or []

    my_trainings = fetch_all(
        """SELECT t.id, t.title, t.description, t.status,
                  t.start_date, t.end_date,
                  et.progress, et.status AS enrollment_status,
                  u_tr.name AS trainer_name
           FROM employee_training et
           JOIN trainings t ON t.id = et.training_id
           LEFT JOIN trainers  tr   ON tr.id   = t.trainer_id
           LEFT JOIN users     u_tr ON u_tr.id = tr.user_id
           WHERE et.employee_id = %s
           ORDER BY t.start_date DESC""",
        (employee_id,),
    ) or []

    total_req = sum(s["required_level"] for s in required_skills)
    total_got = sum(s["current_level"]  for s in required_skills)
    compliance_score = round(total_got / total_req * 100, 1) if total_req else 0
    skills_to_develop = [s for s in required_skills if s["gap"] > 0]

    return jsonify({
        "employee": {
            "id":           emp["id"],
            "name":         emp["name"],
            "email":        emp["email"],
            "job_title":    emp.get("job_title"),
            "job_level":    emp.get("job_level"),
            "company_name": emp.get("company_name"),
            "hire_date":    str(emp["hire_date"]) if emp.get("hire_date") else None,
        },
        "my_skills":       my_skills,
        "required_skills": required_skills,
        "my_trainings":    my_trainings,
        "stats": {
            "skills_count":          len(my_skills),
            "required_skills_count": len(required_skills),
            "skills_to_develop":     len(skills_to_develop),
            "compliance_score":      compliance_score,
            "trainings_in_progress": sum(1 for t in my_trainings if t["enrollment_status"] == "in_progress"),
            "trainings_completed":   sum(1 for t in my_trainings if t["enrollment_status"] == "completed"),
        },
    }), 200


# ══════════════════════════════════════════════════════════════════════════════
# 3. COMPÉTENCES — /employee/skills
# ══════════════════════════════════════════════════════════════════════════════

@employee_bp.get("/skills")
@jwt_user_required
@role_required("EMPLOYEE")
def my_skills():
    """Liste les compétences de l'employé avec niveau actuel."""
    user_id = g.current_user.get("user_id") or g.current_user.get("id")
    emp = fetch_one("SELECT id FROM employees WHERE user_id = %s", (user_id,))
    if not emp:
        return jsonify({"skills": []}), 200

    skills = fetch_all(
        """SELECT es.skill_id, s.name AS skill_name,
                  COALESCE(s.category,'Autre') AS skill_category,
                  s.type, s.description, es.current_level, es.updated_at
           FROM employee_skills es
           JOIN skills s ON s.id = es.skill_id
           WHERE es.employee_id = %s
           ORDER BY s.category, s.name""",
        (emp["id"],),
    ) or []

    return jsonify({"skills": skills}), 200


# ══════════════════════════════════════════════════════════════════════════════
# 4. FORMATIONS — /employee/trainings  &  /employee/trainings/<id>
# ══════════════════════════════════════════════════════════════════════════════

@employee_bp.get("/trainings")
@jwt_user_required
@role_required("EMPLOYEE")
def my_trainings():
    """Liste toutes les formations assignées à l'employé."""
    user_id = g.current_user.get("user_id") or g.current_user.get("id")
    emp = fetch_one("SELECT id FROM employees WHERE user_id = %s", (user_id,))
    if not emp:
        return jsonify({"trainings": []}), 200

    trainings = fetch_all(
        """SELECT t.id, t.title, t.description, t.status,
                  t.start_date, t.end_date,
                  et.progress, et.status AS enrollment_status,
                  u_tr.name AS trainer_name, tr.speciality AS trainer_speciality
           FROM employee_training et
           JOIN trainings t ON t.id = et.training_id
           LEFT JOIN trainers  tr   ON tr.id   = t.trainer_id
           LEFT JOIN users     u_tr ON u_tr.id = tr.user_id
           WHERE et.employee_id = %s
           ORDER BY et.status ASC, t.start_date DESC""",
        (emp["id"],),
    ) or []

    return jsonify({
        "trainings": trainings,
        "summary": {
            "total":       len(trainings),
            "completed":   sum(1 for t in trainings if t["enrollment_status"] == "completed"),
            "in_progress": sum(1 for t in trainings if t["enrollment_status"] == "in_progress"),
            "not_started": sum(1 for t in trainings if t["enrollment_status"] == "not_started"),
        },
    }), 200


@employee_bp.get("/trainings/<int:training_id>")
@jwt_user_required
@role_required("EMPLOYEE")
def training_detail(training_id: int):
    """Détails d'une formation + ressources + évaluation."""
    user_id = g.current_user.get("user_id") or g.current_user.get("id")
    emp = fetch_one("SELECT id FROM employees WHERE user_id = %s", (user_id,))
    if not emp:
        return jsonify({"error": "Employee not found"}), 404

    training = fetch_one(
        """SELECT t.id, t.title, t.description, t.status,
                  t.start_date, t.end_date,
                  et.progress, et.status AS enrollment_status,
                  u_tr.name AS trainer_name, tr.speciality
           FROM employee_training et
           JOIN trainings t ON t.id = et.training_id
           LEFT JOIN trainers  tr   ON tr.id   = t.trainer_id
           LEFT JOIN users     u_tr ON u_tr.id = tr.user_id
           WHERE t.id = %s AND et.employee_id = %s""",
        (training_id, emp["id"]),
    )
    if not training:
        return jsonify({"error": "Training not found or not enrolled"}), 404

    resources = fetch_all(
        "SELECT id, title, type, url FROM resources WHERE training_id = %s ORDER BY id",
        (training_id,),
    ) or []

    evaluation = fetch_one(
        """SELECT score, comment, date FROM evaluations
           WHERE employee_id = %s AND training_id = %s
           ORDER BY created_at DESC LIMIT 1""",
        (emp["id"], training_id),
    )

    return jsonify({"training": training, "resources": resources, "evaluation": evaluation}), 200


# ══════════════════════════════════════════════════════════════════════════════
# 5. DEMANDES DE FORMATION — /employee/training-requests
# ══════════════════════════════════════════════════════════════════════════════

@employee_bp.get("/training-requests")
@jwt_user_required
@role_required("EMPLOYEE")
def my_training_requests():
    """Liste les demandes de formation de l'employé."""
    user_id = g.current_user.get("user_id") or g.current_user.get("id")
    emp = fetch_one("SELECT id FROM employees WHERE user_id = %s", (user_id,))
    if not emp:
        return jsonify({"requests": []}), 200

    reqs = fetch_all(
        """SELECT tr.id, tr.title, tr.priority, tr.status,
                  tr.deadline, tr.created_at, tr.budget,
                  j.title AS target_job_title
           FROM training_requests tr
           LEFT JOIN jobs j ON j.id = tr.target_job_id
           WHERE tr.employee_id = %s
           ORDER BY tr.created_at DESC""",
        (emp["id"],),
    ) or []

    for req in reqs:
        req["skills"] = fetch_all(
            """SELECT trs.skill_id, s.name AS skill_name, trs.target_level
               FROM training_request_skills trs
               JOIN skills s ON s.id = trs.skill_id
               WHERE trs.training_request_id = %s""",
            (req["id"],),
        ) or []

    return jsonify({"requests": reqs}), 200


@employee_bp.post("/training-requests")
@jwt_user_required
@role_required("EMPLOYEE")
def create_training_request():
    """Crée une demande de formation."""
    user_id = g.current_user.get("user_id") or g.current_user.get("id")
    data    = request.get_json() or {}

    emp = fetch_one("SELECT id FROM employees WHERE user_id = %s", (user_id,))
    if not emp:
        return jsonify({"error": "Employee not found"}), 404
    if not data.get("title"):
        return jsonify({"error": "title is required"}), 400

    priority = data.get("priority", "MEDIUM")
    if priority not in ("LOW", "MEDIUM", "HIGH", "CRITICAL"):
        priority = "MEDIUM"

    result = execute_query(
        """INSERT INTO training_requests
               (employee_id, target_job_id, requested_by, title, priority, deadline, missing_skills)
           VALUES (%s, %s, %s, %s, %s, %s, %s)""",
        (emp["id"], data.get("target_job_id"), user_id,
         data["title"].strip(), priority,
         data.get("deadline"), data.get("missing_skills")),
    )
    if not result.get("success"):
        return jsonify({"error": "Insert failed"}), 500

    request_id = result["lastrowid"]
    for sk in (data.get("skills") or []):
        if sk.get("skill_id") and sk.get("target_level"):
            execute_query(
                """INSERT IGNORE INTO training_request_skills
                       (training_request_id, skill_id, target_level)
                   VALUES (%s, %s, %s)""",
                (request_id, sk["skill_id"], max(1, min(5, int(sk["target_level"])))),
            )

    return jsonify({"message": "Request created", "id": request_id}), 201


# ══════════════════════════════════════════════════════════════════════════════
# 6. ANALYSE DE POSTE — /employee/job-gap-analysis
# ══════════════════════════════════════════════════════════════════════════════

@employee_bp.get("/job-gap-analysis")
@jwt_user_required
@role_required("EMPLOYEE")
def job_gap_analysis():
    """Analyse complète des écarts compétences vs poste actuel."""
    user_id = g.current_user.get("user_id") or g.current_user.get("id")

    emp = _get_employee(user_id)
    if not emp:
        return jsonify({"error": "Employee profile not found"}), 404
    if not emp.get("job_id"):
        return jsonify({"error": "No job assigned"}), 404

    employee_id = emp["id"]
    job_id      = emp["job_id"]

    job = fetch_one(
        """SELECT j.id, j.title, j.description, j.level,
                  jc.name AS category_name, jc.department
           FROM jobs j
           LEFT JOIN job_categories jc ON jc.id = j.category_id
           WHERE j.id = %s""",
        (job_id,),
    )

    gaps = fetch_all(
        """SELECT s.id AS skill_id, s.name AS skill_name,
                  COALESCE(s.category,'Autre') AS skill_category,
                  s.type AS skill_type,
                  COALESCE(s.description, '') AS skill_description,
                  js.required_level,
                  COALESCE(es.current_level, 0) AS current_level,
                  (js.required_level - COALESCE(es.current_level, 0)) AS gap,
                  CASE
                    WHEN (js.required_level - COALESCE(es.current_level, 0)) >= 3 THEN 'CRITICAL'
                    WHEN (js.required_level - COALESCE(es.current_level, 0)) = 2  THEN 'HIGH'
                    WHEN (js.required_level - COALESCE(es.current_level, 0)) = 1  THEN 'MEDIUM'
                    ELSE 'OK'
                  END AS priority
           FROM job_skills js
           JOIN  skills s ON s.id = js.skill_id
           LEFT JOIN employee_skills es
               ON es.skill_id = js.skill_id AND es.employee_id = %s
           WHERE js.job_id = %s
           ORDER BY gap DESC, s.name""",
        (employee_id, job_id),
    ) or []

    # Enrichir chaque compétence avec ses tâches (skill_tasks)
    for gap in gaps:
        gap["tasks"] = fetch_all(
            """SELECT id, level, description, sort_order
               FROM skill_tasks
               WHERE skill_id = %s
               ORDER BY level ASC, sort_order ASC""",
            (gap["skill_id"],),
        ) or []

    total_req = sum(int(gap["required_level"]) for gap in gaps)
    total_got = sum(int(gap["current_level"])  for gap in gaps)
    score     = round(total_got / total_req * 100, 1) if total_req else 0

    # Radar par catégorie
    cat_map: dict = {}
    for gap in gaps:
        cat = gap["skill_category"]
        cat_map.setdefault(cat, {"required": 0, "current": 0, "count": 0})
        cat_map[cat]["required"] += int(gap["required_level"])
        cat_map[cat]["current"]  += int(gap["current_level"])
        cat_map[cat]["count"]    += 1
    radar_data = [
        {"category": cat,
         "Requis":   round(v["required"] / v["count"], 1),
         "Acquis":   round(v["current"]  / v["count"], 1)}
        for cat, v in cat_map.items()
    ]

    return jsonify({
        "job":  job,
        "gaps": gaps,
        "score": score,
        "summary": {
            "total_required": len(gaps),
            "critical": sum(1 for gap in gaps if gap["priority"] == "CRITICAL"),
            "high":     sum(1 for gap in gaps if gap["priority"] == "HIGH"),
            "medium":   sum(1 for gap in gaps if gap["priority"] == "MEDIUM"),
            "ok":       sum(1 for gap in gaps if gap["priority"] == "OK"),
        },
        "radar_data": radar_data,
    }), 200


# ══════════════════════════════════════════════════════════════════════════════
# 7. PROFIL — /employee/profile
# ══════════════════════════════════════════════════════════════════════════════

@employee_bp.get("/profile")
@jwt_user_required
@role_required("EMPLOYEE")
def get_profile():
    """Profil complet : infos, poste, compétences, expériences, certifications."""
    user_id = g.current_user.get("user_id") or g.current_user.get("id")

    user = fetch_one(
        """SELECT u.id, u.name, u.email, u.role, u.status, u.created_at,
                  c.name AS company_name,
                  e.id AS employee_id, e.hire_date, e.job_id,
                  j.title AS job_title, j.level AS job_level,
                  jc.name AS category_name, jc.department,
                  up.phone, up.location, up.bio, up.website,
                  up.avatar_url, up.cover_url
           FROM users u
           LEFT JOIN companies      c  ON c.id       = u.company_id
           LEFT JOIN employees      e  ON e.user_id  = u.id
           LEFT JOIN jobs           j  ON j.id       = e.job_id
           LEFT JOIN job_categories jc ON jc.id      = j.category_id
           LEFT JOIN user_profiles  up ON up.user_id = u.id
           WHERE u.id = %s""",
        (user_id,),
    )
    if not user:
        return jsonify({"error": "User not found"}), 404

    experiences    = fetch_all("SELECT * FROM user_experiences    WHERE user_id = %s ORDER BY start_date DESC", (user_id,)) or []
    education      = fetch_all("SELECT * FROM user_education      WHERE user_id = %s ORDER BY start_date DESC", (user_id,)) or []
    certifications = fetch_all("SELECT * FROM user_certifications WHERE user_id = %s ORDER BY issue_date DESC", (user_id,)) or []

    employee_data = None
    if user.get("employee_id") and user.get("job_id"):
        req_skills = fetch_all(
            """SELECT js.skill_id, s.name AS skill_name,
                      COALESCE(s.category,'Autre') AS skill_category,
                      js.required_level,
                      COALESCE(es.current_level, 0) AS current_level
               FROM job_skills js
               JOIN skills s ON s.id = js.skill_id
               LEFT JOIN employee_skills es
                   ON es.skill_id = js.skill_id AND es.employee_id = %s
               WHERE js.job_id = %s
               ORDER BY js.required_level DESC""",
            (user["employee_id"], user["job_id"]),
        ) or []
        employee_data = {
            "required_skills":  req_skills,
            "skills_count":     len(req_skills),
            "gaps_count":       sum(1 for s in req_skills if s["current_level"] < s["required_level"]),
            "compliance_score": _compliance_score(user["employee_id"], user["job_id"]),
        }

    return jsonify({
        "user":           user,
        "experiences":    experiences,
        "education":      education,
        "certifications": certifications,
        "employee_data":  employee_data,
    }), 200


@employee_bp.put("/profile")
@jwt_user_required
@role_required("EMPLOYEE")
def update_profile():
    """Met à jour le profil de l'employé."""
    user_id = g.current_user.get("user_id") or g.current_user.get("id")
    data    = request.get_json() or {}

    if data.get("name") or data.get("email"):
        execute_query(
            "UPDATE users SET name = COALESCE(%s, name), email = COALESCE(%s, email) WHERE id = %s",
            (data.get("name"), data.get("email"), user_id),
        )

    existing = fetch_one("SELECT id FROM user_profiles WHERE user_id = %s", (user_id,))
    vals = (data.get("phone"), data.get("location"), data.get("bio"),
            data.get("website"), data.get("department"))
    if existing:
        execute_query(
            """UPDATE user_profiles
               SET phone = COALESCE(%s, phone), location = COALESCE(%s, location),
                   bio   = COALESCE(%s, bio),   website  = COALESCE(%s, website),
                   department = COALESCE(%s, department)
               WHERE user_id = %s""",
            vals + (user_id,),
        )
    else:
        execute_query(
            "INSERT INTO user_profiles (user_id, phone, location, bio, website, department) VALUES (%s,%s,%s,%s,%s,%s)",
            (user_id,) + vals,
        )

    return jsonify({"message": "Profile updated"}), 200


# ══════════════════════════════════════════════════════════════════════════════
# 8. SESSIONS — /employee/sessions
# ══════════════════════════════════════════════════════════════════════════════

@employee_bp.get("/sessions")
@jwt_user_required
@role_required("EMPLOYEE")
def my_sessions():
    """Sessions de formation à venir pour l'employé."""
    user_id = g.current_user.get("user_id") or g.current_user.get("id")
    emp = fetch_one("SELECT id FROM employees WHERE user_id = %s", (user_id,))
    if not emp:
        return jsonify({"sessions": []}), 200

    sessions = fetch_all(
        """SELECT ts.id, ts.title, ts.session_date, ts.start_time, ts.end_time,
                  ts.location, ts.is_online, ts.meeting_link,
                  ts.trainer_name, ts.trainer_email, ts.status,
                  tr.title AS request_title
           FROM training_sessions ts
           JOIN training_requests tr ON tr.id = ts.training_request_id
           WHERE tr.employee_id = %s
             AND ts.session_date >= CURDATE()
             AND ts.status NOT IN ('cancelled')
           ORDER BY ts.session_date ASC, ts.start_time ASC
           LIMIT 20""",
        (emp["id"],),
    ) or []

    return jsonify({"sessions": sessions}), 200


# ══════════════════════════════════════════════════════════════════════════════
# 9. ÉVALUATIONS — /employee/evaluations
# ══════════════════════════════════════════════════════════════════════════════

@employee_bp.get("/evaluations")
@jwt_user_required
@role_required("EMPLOYEE")
def my_evaluations():
    """Évaluations reçues sur les formations."""
    user_id = g.current_user.get("user_id") or g.current_user.get("id")
    emp = fetch_one("SELECT id FROM employees WHERE user_id = %s", (user_id,))
    if not emp:
        return jsonify({"evaluations": [], "avg_score": 0, "count": 0}), 200

    evals = fetch_all(
        """SELECT ev.id, ev.score, ev.comment, ev.date,
                  t.title  AS training_title,
                  u_tr.name AS trainer_name
           FROM evaluations ev
           JOIN trainings t ON t.id = ev.training_id
           LEFT JOIN trainers  tr   ON tr.id   = ev.trainer_id
           LEFT JOIN users     u_tr ON u_tr.id = tr.user_id
           WHERE ev.employee_id = %s
           ORDER BY ev.date DESC""",
        (emp["id"],),
    ) or []

    scored = [e for e in evals if e["score"] is not None]
    avg    = round(sum(e["score"] for e in scored) / len(scored), 1) if scored else 0

    return jsonify({"evaluations": evals, "avg_score": avg, "count": len(evals)}), 200




