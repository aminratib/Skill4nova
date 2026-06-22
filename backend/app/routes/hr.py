from flask import Blueprint, jsonify, request, g
from werkzeug.security import generate_password_hash
from app.extensions import execute_query, fetch_all, fetch_one
from app.utils.auth import jwt_user_required, role_required
from datetime import datetime, timedelta
import logging
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.extensions import get_db_connection  # ou votre fonction équivalente
# Ajoutez ces imports avec les autres
from app.notifications import (
    create_notification,
    notify_hr_new_request,
    notify_employee_new_training,
    notify_employee_training_assigned,
    notify_trainer_new_student,
    notify_hr_skill_gap
)


logger = logging.getLogger(__name__)

hr_bp = Blueprint("hr", __name__)

# ══════════════════════════════════════════════════════════════════════════════
# EMPLOYEES
# ══════════════════════════════════════════════════════════════════════════════

@hr_bp.get("/employees")
@jwt_user_required
@role_required("HR_MANAGER", "TRAINER")
def get_employees():
    company_id = g.current_user.get("company_id")
    logger.info(f"[HR] Fetching employees for company_id={company_id}")
    
    employees = fetch_all(
        """SELECT 
            e.id, u.name, u.email, u.status, e.hire_date, 
            e.job_id, j.title AS job_title, j.level, 
            c.name AS company_name, o.avatar_url
        FROM employees e
        JOIN users u ON u.id = e.user_id
        LEFT JOIN jobs j ON j.id = e.job_id
        LEFT JOIN companies c ON c.id = e.company_id
        LEFT JOIN orgchart_nodes o ON o.employee_id = e.id
        WHERE e.company_id = %s
        ORDER BY e.id DESC""",
        (company_id,),
    )
    
    logger.info(f"[HR] Found {len(employees)} employees")
    
    # Charger les skills pour chaque employé
    for emp in employees:
        emp["skills"] = fetch_all(
            """SELECT 
                es.skill_id, s.name AS skill_name, 
                s.category AS skill_category, es.current_level
            FROM employee_skills es
            JOIN skills s ON s.id = es.skill_id
            WHERE es.employee_id = %s
            ORDER BY s.category, s.name""",
            (emp["id"],),
        )
        logger.info(f"[HR] Employee {emp['id']} ({emp['name']}) has {len(emp['skills'])} skills")
    
    return jsonify({"employees": employees}), 200


@hr_bp.post("/employees")
@jwt_user_required
@role_required("HR_MANAGER", "TRAINER")
def create_employee():
    data = request.get_json() or {}
    company_id = g.current_user.get("company_id")
    
    required = ["name", "email"]
    for field in required:
        if not data.get(field):
            return jsonify({"error": f"{field} is required"}), 400
    
    existing = fetch_one("SELECT id FROM users WHERE email = %s", (data["email"],))
    if existing:
        return jsonify({"error": "Email already exists"}), 409
    
    password = data.get("password", "default123")
    user_result = execute_query(
        """INSERT INTO users (name, email, password_hash, role, status, company_id) 
           VALUES (%s, %s, %s, 'EMPLOYEE', 'active', %s)""",
        (data["name"], data["email"], generate_password_hash(password), company_id),
    )
    if not user_result.get("success"):
        return jsonify(user_result), 500
    
    user_id = user_result["lastrowid"]
    
    emp_result = execute_query(
        """INSERT INTO employees (user_id, company_id, job_id, hire_date) 
           VALUES (%s, %s, %s, %s)""",
        (user_id, company_id, data.get("job_id"), data.get("hire_date")),
    )
    if not emp_result.get("success"):
        return jsonify(emp_result), 500
    
    employee_id = emp_result["lastrowid"]
    
    if data.get("skills"):
        for skill in data["skills"]:
            execute_query(
                """INSERT INTO employee_skills (employee_id, skill_id, current_level) 
                   VALUES (%s, %s, %s) 
                   ON DUPLICATE KEY UPDATE current_level = VALUES(current_level)""",
                (employee_id, skill.get("skill_id"), skill.get("current_level", 1)),
            )
            # 🔔 NOTIFICATION: Informer le RH qu'un nouvel employé a été créé
    hr_manager = fetch_one(
        "SELECT id FROM users WHERE role = 'HR_MANAGER' AND company_id = %s LIMIT 1",
        (company_id,)
    )
    if hr_manager:
        notify_hr_new_request(hr_manager["id"], data["name"], "Nouvel employé créé")
    
    return jsonify({"message": "Employee created", "id": employee_id}), 201
    

@hr_bp.put("/employees/<int:employee_id>")
@jwt_user_required
@role_required("HR_MANAGER", "TRAINER")
def update_employee(employee_id: int):
    data = request.get_json() or {}
    company_id = g.current_user.get("company_id")
    
    row = fetch_one(
        "SELECT id, user_id FROM employees WHERE id = %s AND company_id = %s",
        (employee_id, company_id),
    )
    if not row:
        return jsonify({"error": "Employee not found"}), 404
    
    if any(k in data for k in ["name", "email", "status"]):
        execute_query(
            """UPDATE users SET name = COALESCE(%s, name), email = COALESCE(%s, email), 
               status = COALESCE(%s, status) WHERE id = %s""",
            (data.get("name"), data.get("email"), data.get("status"), row["user_id"]),
        )
    
    result = execute_query(
        """UPDATE employees SET job_id = COALESCE(%s, job_id), hire_date = COALESCE(%s, hire_date) 
           WHERE id = %s""",
        (data.get("job_id"), data.get("hire_date"), employee_id),
    )
    if not result.get("success"):
        return jsonify(result), 500
    
    return jsonify({"message": "Employee updated"}), 200


@hr_bp.delete("/employees/<int:employee_id>")
@jwt_user_required
@role_required("HR_MANAGER", "TRAINER")
def delete_employee(employee_id: int):
    company_id = g.current_user.get("company_id")
    row = fetch_one(
        "SELECT id, user_id FROM employees WHERE id = %s AND company_id = %s",
        (employee_id, company_id),
    )
    if not row:
        return jsonify({"error": "Employee not found"}), 404
    
    execute_query("DELETE FROM employee_training WHERE employee_id = %s", (employee_id,))
    execute_query("DELETE FROM employee_skills WHERE employee_id = %s", (employee_id,))
    execute_query("DELETE FROM employees WHERE id = %s", (employee_id,))
    execute_query("DELETE FROM users WHERE id = %s", (row["user_id"],))
    
    return jsonify({"message": "Employee deleted"}), 200


@hr_bp.get("/employees/<int:employee_id>/skills")
@jwt_user_required
@role_required("HR_MANAGER", "TRAINER")
def get_employee_skills(employee_id: int):
    company_id = g.current_user.get("company_id")
    row = fetch_one(
        "SELECT id FROM employees WHERE id = %s AND company_id = %s",
        (employee_id, company_id),
    )
    if not row:
        return jsonify({"error": "Employee not found"}), 404
    
    skills = fetch_all(
        """SELECT 
            es.skill_id, s.name AS skill_name, 
            s.category AS skill_category, es.current_level
        FROM employee_skills es
        JOIN skills s ON s.id = es.skill_id
        WHERE es.employee_id = %s
        ORDER BY s.category, s.name""",
        (employee_id,),
    )
    return jsonify({"skills": skills}), 200


@hr_bp.put("/employees/<int:employee_id>/skills")
@jwt_user_required
@role_required("HR_MANAGER", "TRAINER")
def update_employee_skills(employee_id: int):
    company_id = g.current_user.get("company_id")
    row = fetch_one(
        "SELECT id FROM employees WHERE id = %s AND company_id = %s",
        (employee_id, company_id),
    )
    if not row:
        return jsonify({"error": "Employee not found"}), 404
    
    data = request.get_json()
    if not data or "skills" not in data:
        return jsonify({"error": "Missing 'skills' in request body"}), 400
    
    skills = data["skills"]
    if not isinstance(skills, list):
        return jsonify({"error": "'skills' must be a list"}), 400
    
    execute_query("DELETE FROM employee_skills WHERE employee_id = %s", (employee_id,))
    
    for skill in skills:
        skill_id = skill.get("skill_id")
        current_level = skill.get("current_level")
        if skill_id is None or current_level is None:
            continue
        
        skill_row = fetch_one("SELECT id FROM skills WHERE id = %s", (skill_id,))
        if not skill_row:
            logger.warning(f"[HR] Skill {skill_id} not found, skipping")
            continue
        
        execute_query(
            """INSERT INTO employee_skills (employee_id, skill_id, current_level) 
               VALUES (%s, %s, %s)""",
            (employee_id, skill_id, current_level),
        )
    
    return jsonify({"message": "Skills updated successfully"}), 200


# ══════════════════════════════════════════════════════════════════════════════
# JOBS - VERSION CORRIGÉE ET COMPLÈTE
# ══════════════════════════════════════════════════════════════════════════════

@hr_bp.get("/job-categories")
@jwt_user_required
@role_required("HR_MANAGER")
def get_job_categories():
    company_id = g.current_user.get("company_id")
    rows = fetch_all(
        """SELECT id, name, department FROM job_categories 
           WHERE company_id = %s ORDER BY sort_order""",
        (company_id,),
    )
    return jsonify({"categories": rows}), 200


@hr_bp.post("/job-categories")
@jwt_user_required
@role_required("HR_MANAGER")
def create_job_category():
    data = request.get_json() or {}
    company_id = g.current_user.get("company_id")
    if not data.get("name"):
        return jsonify({"error": "name is required"}), 400
    
    result = execute_query(
        """INSERT INTO job_categories (company_id, name, department, sort_order) 
           VALUES (%s, %s, %s, %s)""",
        (company_id, data["name"], data.get("department"), data.get("sort_order", 0)),
    )
    if not result.get("success"):
        return jsonify(result), 500
    return jsonify({"message": "Category created", "id": result["lastrowid"]}), 201


@hr_bp.get("/jobs")
@jwt_user_required
@role_required("HR_MANAGER")
def get_jobs():
    """
    Retourne tous les postes avec:
    - informations catégorie
    - effectif
    - compétences requises (required_skills)
    
    CORRECTION: Utilise une requête séparée pour récupérer les job_skills
    car le LEFT JOIN avec GROUP BY peut perdre des données.
    """
    company_id = g.current_user.get("company_id")
    logger.info(f"[HR] Fetching jobs for company_id={company_id}")
    
    # Étape 1: Récupérer tous les jobs
    jobs = fetch_all(
        """SELECT 
            j.id, j.title, COALESCE(j.description, '') AS description, 
            COALESCE(j.level, '') AS level, j.category_id,
            COALESCE(jc.name, 'Autre') AS category_name, 
            COALESCE(jc.department, '') AS department,
            (SELECT COUNT(*) FROM employees e WHERE e.job_id = j.id) AS employees_count
        FROM jobs j
        LEFT JOIN job_categories jc ON jc.id = j.category_id
        WHERE j.company_id = %s
        ORDER BY jc.sort_order, j.id""",
        (company_id,),
    )
    
    logger.info(f"[HR] Found {len(jobs)} jobs")
    
    # Étape 2: Pour chaque job, récupérer les compétences requises
    for job in jobs:
        job_id = job["id"]
        
        # Requête explicite pour job_skills
        required_skills = fetch_all(
            """SELECT 
                js.skill_id, 
                s.name AS skill_name, 
                -- Conversion: si required_level > 5, diviser par 10 pour obtenir 1-5
                CASE 
                    WHEN js.required_level > 5 THEN FLOOR(js.required_level / 10)
                    ELSE js.required_level 
                END AS required_level
            FROM job_skills js
            JOIN skills s ON s.id = js.skill_id
            WHERE js.job_id = %s
            ORDER BY required_level DESC, s.name""",
            (job_id,),
        )
        
        # S'assurer que required_level est entre 1 et 5
        for skill in required_skills:
            skill["required_level"] = max(1, min(5, skill["required_level"]))
        
        job["required_skills"] = required_skills
        logger.info(f"[HR] Job {job_id} ({job['title']}) has {len(required_skills)} required skills")
    
    return jsonify({"jobs": jobs}), 200


@hr_bp.get("/jobs/<int:job_id>")
@jwt_user_required
@role_required("HR_MANAGER")
def get_job(job_id: int):
    company_id = g.current_user.get("company_id")
    job = fetch_one(
        """SELECT j.id, j.title, j.description, j.level, j.category_id,
           jc.name AS category_name, jc.department
        FROM jobs j
        LEFT JOIN job_categories jc ON jc.id = j.category_id
        WHERE j.id = %s AND j.company_id = %s""",
        (job_id, company_id),
    )
    if not job:
        return jsonify({"error": "Job not found"}), 404
    
    required_skills = fetch_all(
        """SELECT 
            js.skill_id, s.name AS skill_name,
            CASE 
                WHEN js.required_level > 5 THEN FLOOR(js.required_level / 10)
                ELSE js.required_level 
            END AS required_level
        FROM job_skills js
        JOIN skills s ON s.id = js.skill_id
        WHERE js.job_id = %s
        ORDER BY required_level DESC""",
        (job_id,),
    )
    
    for skill in required_skills:
        skill["required_level"] = max(1, min(5, skill["required_level"]))
    
    job["required_skills"] = required_skills
    return jsonify({"job": job}), 200


@hr_bp.post("/jobs")
@jwt_user_required
@role_required("HR_MANAGER")
def add_job():
    data = request.get_json() or {}
    company_id = g.current_user.get("company_id")
    
    if not data.get("title"):
        return jsonify({"error": "title is required"}), 400
    
    logger.info(f"[HR] Creating job: {data['title']}")
    
    result = execute_query(
        """INSERT INTO jobs (company_id, category_id, title, description, level) 
           VALUES (%s, %s, %s, %s, %s)""",
        (company_id, data.get("category_id"), data["title"].strip(), 
         data.get("description"), data.get("level")),
    )
    
    if not result.get("success"):
        logger.error(f"[HR] Error creating job: {result}")
        return jsonify(result), 500
    
    job_id = result["lastrowid"]
    
    if data.get("required_skills"):
        _upsert_job_skills(job_id, data["required_skills"])
    
    logger.info(f"[HR] Job created with id={job_id}")
    return jsonify({"message": "Job created", "id": job_id}), 201


@hr_bp.put("/jobs/<int:job_id>")
@jwt_user_required
@role_required("HR_MANAGER")
def update_job(job_id: int):
    data = request.get_json() or {}
    company_id = g.current_user.get("company_id")
    
    existing = fetch_one(
        "SELECT id FROM jobs WHERE id = %s AND company_id = %s",
        (job_id, company_id),
    )
    if not existing:
        return jsonify({"error": "Job not found"}), 404
    
    result = execute_query(
        """UPDATE jobs SET 
           title = COALESCE(%s, title), 
           description = COALESCE(%s, description), 
           level = COALESCE(%s, level), 
           category_id = COALESCE(%s, category_id)
           WHERE id = %s AND company_id = %s""",
        (data.get("title"), data.get("description"), data.get("level"), 
         data.get("category_id"), job_id, company_id),
    )
    if not result.get("success"):
        return jsonify(result), 500
    
    if "required_skills" in data:
        execute_query("DELETE FROM job_skills WHERE job_id = %s", (job_id,))
        _upsert_job_skills(job_id, data["required_skills"])
    
    return jsonify({"message": "Job updated"}), 200


@hr_bp.delete("/jobs/<int:job_id>")
@jwt_user_required
@role_required("HR_MANAGER")
def delete_job(job_id: int):
    company_id = g.current_user.get("company_id")
    existing = fetch_one(
        "SELECT id FROM jobs WHERE id = %s AND company_id = %s",
        (job_id, company_id),
    )
    if not existing:
        return jsonify({"error": "Job not found"}), 404
    
    execute_query("DELETE FROM job_skills WHERE job_id = %s", (job_id,))
    result = execute_query(
        "DELETE FROM jobs WHERE id = %s AND company_id = %s",
        (job_id, company_id),
    )
    if not result.get("success"):
        return jsonify(result), 500
    
    return jsonify({"message": "Job deleted"}), 200


def _upsert_job_skills(job_id: int, skills: list) -> None:
    """Insère en batch les compétences requises d'un poste."""
    valid = [
        s for s in skills 
        if isinstance(s, dict) and s.get("skill_id") and int(s.get("skill_id", 0)) > 0
    ]
    if not valid:
        return
    
    placeholders = ", ".join(["(%s, %s, %s)"] * len(valid))
    values = []
    for s in valid:
        # S'assurer que le niveau est entre 1 et 5
        level = max(1, min(5, int(s.get("required_level", 3))))
        values.extend([job_id, int(s["skill_id"]), level])
    
    execute_query(
        f"INSERT IGNORE INTO job_skills (job_id, skill_id, required_level) VALUES {placeholders}",
        tuple(values),
    )


# ══════════════════════════════════════════════════════════════════════════════
# SKILLS
# ══════════════════════════════════════════════════════════════════════════════

def _build_skills_with_tasks(rows: list) -> list:
    skills_map = {}
    for row in rows:
        sid = row["id"]
        if sid not in skills_map:
            skills_map[sid] = {
                "id": row["id"],
                "name": row["name"],
                "category": row["category"],
                "type": row["type"],
                "description": row["description"],
                "created_at": str(row["created_at"]) if row.get("created_at") else None,
                "tasks": [[] for _ in range(5)],
            }
        
        if row.get("task_id"):
            level_index = max(0, min(4, int(row["task_level"]) - 1))
            skills_map[sid]["tasks"][level_index].append({
                "id": row["task_id"],
                "level": row["task_level"],
                "description": row["task_description"],
                "sort_order": row["task_sort_order"],
            })
    
    result = []
    for skill in skills_map.values():
        for level_tasks in skill["tasks"]:
            level_tasks.sort(key=lambda t: t.get("sort_order", 0))
        result.append(skill)
    return result


@hr_bp.get("/skills")
@jwt_user_required
@role_required("HR_MANAGER", "TRAINER")
def get_skills():
    rows = fetch_all(
        """SELECT s.id, s.name, s.category, s.type, s.description, s.created_at,
           st.id AS task_id, st.level AS task_level, st.description AS task_description,
           st.sort_order AS task_sort_order
        FROM skills s
        LEFT JOIN skill_tasks st ON st.skill_id = s.id
        ORDER BY s.id DESC, st.level ASC, st.sort_order ASC""",
    )
    return jsonify({"skills": _build_skills_with_tasks(rows)}), 200


@hr_bp.post("/skills")
@jwt_user_required
@role_required("HR_MANAGER", "TRAINER")
def add_skill():
    data = request.get_json() or {}
    if not data.get("name"):
        return jsonify({"error": "name is required"}), 400
    
    skill_type = data.get("type", "savoir-faire")
    if skill_type not in ("savoir-faire", "savoir-etre"):
        return jsonify({"error": "type must be 'savoir-faire' or 'savoir-etre'"}), 400
    
    result = execute_query(
        """INSERT INTO skills (name, category, type, description) 
           VALUES (%s, %s, %s, %s)""",
        (data["name"].strip(), data.get("category"), skill_type, data.get("description")),
    )
    if not result.get("success"):
        return jsonify(result), 500
    
    skill_id = result["lastrowid"]
    _upsert_tasks(skill_id, data.get("tasks", []))
    
    return jsonify({"message": "Skill created", "id": skill_id}), 201


@hr_bp.put("/skills/<int:skill_id>")
@jwt_user_required
@role_required("HR_MANAGER", "TRAINER")
def update_skill(skill_id: int):
    data = request.get_json() or {}
    existing = fetch_one("SELECT id FROM skills WHERE id = %s", (skill_id,))
    if not existing:
        return jsonify({"error": "Skill not found"}), 404
    
    skill_type = data.get("type")
    if skill_type and skill_type not in ("savoir-faire", "savoir-etre"):
        return jsonify({"error": "type must be 'savoir-faire' or 'savoir-etre'"}), 400
    
    result = execute_query(
        """UPDATE skills SET 
           name = COALESCE(%s, name), 
           category = COALESCE(%s, category), 
           type = COALESCE(%s, type), 
           description = COALESCE(%s, description)
           WHERE id = %s""",
        (data.get("name"), data.get("category"), skill_type, data.get("description"), skill_id),
    )
    if not result.get("success"):
        return jsonify(result), 500
    
    if "tasks" in data:
        execute_query("DELETE FROM skill_tasks WHERE skill_id = %s", (skill_id,))
        _upsert_tasks(skill_id, data["tasks"])
    
    return jsonify({"message": "Skill updated"}), 200


@hr_bp.delete("/skills/<int:skill_id>")
@jwt_user_required
@role_required("HR_MANAGER")
def delete_skill(skill_id: int):
    existing = fetch_one("SELECT id FROM skills WHERE id = %s", (skill_id,))
    if not existing:
        return jsonify({"error": "Skill not found"}), 404
    
    execute_query("DELETE FROM skill_tasks WHERE skill_id = %s", (skill_id,))
    execute_query("DELETE FROM job_skills WHERE skill_id = %s", (skill_id,))
    execute_query("DELETE FROM employee_skills WHERE skill_id = %s", (skill_id,))
    result = execute_query("DELETE FROM skills WHERE id = %s", (skill_id,))
    
    if not result.get("success"):
        return jsonify(result), 500
    
    return jsonify({"message": "Skill deleted"}), 200


def _upsert_tasks(skill_id: int, tasks: list) -> None:
    valid_tasks = [
        t for t in tasks 
        if isinstance(t, dict) and t.get("description", "").strip()
    ]
    if not valid_tasks:
        return
    
    placeholders = ", ".join(["(%s, %s, %s, %s)"] * len(valid_tasks))
    values = []
    for t in valid_tasks:
        level = max(1, min(5, int(t.get("level", 1))))
        values.extend([skill_id, level, t["description"].strip(), int(t.get("sort_order", 0))])
    
    execute_query(
        f"INSERT INTO skill_tasks (skill_id, level, description, sort_order) VALUES {placeholders}",
        tuple(values),
    )


# ══════════════════════════════════════════════════════════════════════════════
# DASHBOARD STATS
# ══════════════════════════════════════════════════════════════════════════════
@hr_bp.get("/dashboard-stats")
@jwt_user_required
@role_required("HR_MANAGER")
def dashboard_stats():
    """Retourne des statistiques complètes pour le dashboard RH."""
    company_id = g.current_user.get("company_id")

    # === STATISTIQUES GLOBALES ===
    total_employees = fetch_one(
        "SELECT COUNT(*) AS c FROM employees WHERE company_id = %s",
        (company_id,)
    )["c"] or 0

    total_jobs = fetch_one(
        "SELECT COUNT(*) AS c FROM jobs WHERE company_id = %s",
        (company_id,)
    )["c"] or 0

    total_skills = fetch_one("SELECT COUNT(*) AS c FROM skills")["c"] or 0

    employees_with_job = fetch_one(
        "SELECT COUNT(*) AS c FROM employees WHERE company_id = %s AND job_id IS NOT NULL",
        (company_id,)
    )["c"] or 0

    # === FORMATIONS ===
    in_progress = fetch_one(
        """SELECT COUNT(*) AS c FROM training_requests tr 
           JOIN employees e ON e.id = tr.employee_id 
           WHERE e.company_id = %s AND tr.status = 'in_progress'""",
        (company_id,)
    )["c"] or 0

    completed = fetch_one(
        """SELECT COUNT(*) AS c FROM training_requests tr 
           JOIN employees e ON e.id = tr.employee_id 
           WHERE e.company_id = %s AND tr.status = 'completed'""",
        (company_id,)
    )["c"] or 0

    total_trainings = fetch_one(
        """SELECT COUNT(*) AS c FROM training_requests tr 
           JOIN employees e ON e.id = tr.employee_id 
           WHERE e.company_id = %s""",
        (company_id,)
    )["c"] or 0

    # === COMPÉTENCES ET ÉCARTS PAR DÉPARTEMENT ===
    skills_gap_data = fetch_all(
        """SELECT COALESCE(jc.department, 'Autre') AS department, 
                  COUNT(DISTINCT e.id) AS employee_count, 
                  COUNT(DISTINCT js.skill_id) AS skills_required, 
                  SUM(CASE WHEN es.current_level < js.required_level THEN 1 ELSE 0 END) AS total_gaps, 
                  ROUND(AVG(CASE WHEN es.current_level IS NOT NULL THEN (es.current_level * 100.0 / js.required_level) ELSE 0 END), 1) AS avg_compliance 
           FROM employees e 
           LEFT JOIN jobs j ON j.id = e.job_id 
           LEFT JOIN job_categories jc ON jc.id = j.category_id 
           LEFT JOIN job_skills js ON js.job_id = j.id 
           LEFT JOIN employee_skills es ON es.employee_id = e.id AND es.skill_id = js.skill_id 
           WHERE e.company_id = %s AND e.job_id IS NOT NULL 
           GROUP BY jc.department 
           ORDER BY total_gaps DESC""",
        (company_id,)
    )

    # === DISTRIBUTION DES NIVEAUX DE COMPÉTENCES ===
    skill_distribution = fetch_all(
        """SELECT CASE WHEN es.current_level = 5 THEN 'Expert' 
                      WHEN es.current_level = 4 THEN 'Avancé' 
                      WHEN es.current_level = 3 THEN 'Intermédiaire' 
                      WHEN es.current_level = 2 THEN 'Débutant' 
                      ELSE 'Novice' END AS level_name, 
                  COUNT(*) AS count 
           FROM employee_skills es 
           JOIN employees e ON e.id = es.employee_id 
           WHERE e.company_id = %s 
           GROUP BY level_name 
           ORDER BY FIELD(level_name, 'Expert', 'Avancé', 'Intermédiaire', 'Débutant', 'Novice')""",
        (company_id,)
    )

    # === PROGRESSION DES FORMATIONS ===
    training_progress = fetch_all(
        """SELECT DATE_FORMAT(tr.created_at, '%%b') AS month, 
                  COUNT(CASE WHEN tr.status = 'completed' THEN 1 END) AS completed, 
                  COUNT(CASE WHEN tr.status = 'in_progress' THEN 1 END) AS inProgress 
           FROM training_requests tr 
           JOIN employees e ON e.id = tr.employee_id 
           WHERE e.company_id = %s AND tr.created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH) 
           GROUP BY DATE_FORMAT(tr.created_at, '%%Y-%%m') 
           ORDER BY MIN(tr.created_at)""",
        (company_id,)
    )

    # === RÉPARTITION PAR POSTE ===
    jobs_distribution = fetch_all(
        """SELECT j.title AS job_title, j.level AS job_level, 
                  COUNT(e.id) AS employee_count, 
                  ROUND(AVG(CASE WHEN es.current_level IS NOT NULL THEN (es.current_level * 100.0 / js.required_level) ELSE 0 END), 1) AS avg_compliance 
           FROM employees e 
           JOIN jobs j ON j.id = e.job_id 
           LEFT JOIN job_skills js ON js.job_id = j.id 
           LEFT JOIN employee_skills es ON es.employee_id = e.id AND es.skill_id = js.skill_id 
           WHERE e.company_id = %s 
           GROUP BY j.id 
           ORDER BY employee_count DESC 
           LIMIT 10""",
        (company_id,)
    )

    # === COMPÉTENCES LES PLUS CRITIQUES ===
    critical_skills = fetch_all(
        """SELECT s.name AS skill_name, s.category AS skill_category, 
                  COUNT(DISTINCT e.id) AS employees_affected, 
                  SUM(CASE WHEN js.required_level - COALESCE(es.current_level, 0) >= 2 THEN 1 ELSE 0 END) AS critical_gaps, 
                  SUM(CASE WHEN js.required_level - COALESCE(es.current_level, 0) = 1 THEN 1 ELSE 0 END) AS medium_gaps 
           FROM employees e 
           JOIN job_skills js ON js.job_id = e.job_id 
           JOIN skills s ON s.id = js.skill_id 
           LEFT JOIN employee_skills es ON es.employee_id = e.id AND es.skill_id = js.skill_id 
           WHERE e.company_id = %s AND (es.current_level IS NULL OR es.current_level < js.required_level) 
           GROUP BY s.id 
           ORDER BY critical_gaps DESC 
           LIMIT 10""",
        (company_id,)
    )

    # === EMPLOYÉS AVEC ÉCARTS CRITIQUES ===
    critical_employees = fetch_all(
        """SELECT e.id, u.name, j.title AS job_title, 
                  ROUND(SUM(es.current_level) * 100.0 / NULLIF(SUM(js.required_level), 0), 1) AS score 
           FROM employees e 
           JOIN users u ON u.id = e.user_id 
           JOIN jobs j ON j.id = e.job_id 
           JOIN job_skills js ON js.job_id = j.id 
           LEFT JOIN employee_skills es ON es.employee_id = e.id AND es.skill_id = js.skill_id 
           WHERE e.company_id = %s 
           GROUP BY e.id 
           HAVING score < 50 OR score IS NULL 
           ORDER BY score ASC 
           LIMIT 10""",
        (company_id,)
    )

    # === DEMANDES DE FORMATION RÉCENTES ===
    recent_requests = fetch_all(
        """SELECT tr.id, u.name AS employee, COALESCE(j.title, 'Sans poste') AS department, 
                  COALESCE(tr.title, 'Formation') AS skill, tr.status, tr.created_at AS date 
           FROM training_requests tr 
           LEFT JOIN employees e ON e.id = tr.employee_id 
           LEFT JOIN users u ON u.id = e.user_id 
           LEFT JOIN jobs j ON j.id = e.job_id 
           WHERE e.company_id = %s 
           ORDER BY tr.id DESC 
           LIMIT 10""",
        (company_id,)
    )

    # === STATISTIQUES PAR CATÉGORIE DE POSTE ===
    category_stats = fetch_all(
        """SELECT COALESCE(jc.name, 'Autre') AS category_name, 
                  COUNT(DISTINCT e.id) AS employee_count, 
                  COUNT(DISTINCT j.id) AS job_count, 
                  ROUND(AVG(CASE WHEN es.current_level IS NOT NULL THEN (es.current_level * 100.0 / js.required_level) ELSE 0 END), 1) AS avg_compliance 
           FROM employees e 
           LEFT JOIN jobs j ON j.id = e.job_id 
           LEFT JOIN job_categories jc ON jc.id = j.category_id 
           LEFT JOIN job_skills js ON js.job_id = j.id 
           LEFT JOIN employee_skills es ON es.employee_id = e.id AND es.skill_id = js.skill_id 
           WHERE e.company_id = %s 
           GROUP BY jc.name""",
        (company_id,)
    )

    # === TAUX DE CONFORMITÉ GLOBAL ===
    global_compliance = fetch_one(
        """SELECT ROUND(AVG(CASE WHEN es.current_level IS NOT NULL THEN (es.current_level * 100.0 / js.required_level) ELSE NULL END), 1) AS compliance_rate, 
                  COUNT(DISTINCT CASE WHEN es.current_level < js.required_level THEN es.employee_id END) AS employees_with_gaps, 
                  COUNT(DISTINCT CASE WHEN es.current_level >= js.required_level OR es.current_level IS NULL THEN es.employee_id END) AS employees_compliant 
           FROM employees e 
           JOIN job_skills js ON js.job_id = e.job_id 
           LEFT JOIN employee_skills es ON es.employee_id = e.id AND es.skill_id = js.skill_id 
           WHERE e.company_id = %s AND e.job_id IS NOT NULL""",
        (company_id,)
    )

    # === ÉCARTS PAR NIVEAU DE POSTE ===
    gaps_by_level = fetch_all(
        """SELECT j.level AS job_level, 
                  COUNT(DISTINCT e.id) AS employee_count, 
                  SUM(CASE WHEN es.current_level < js.required_level THEN 1 ELSE 0 END) AS total_gaps, 
                  ROUND(AVG(CASE WHEN es.current_level IS NOT NULL THEN (es.current_level * 100.0 / js.required_level) ELSE 0 END), 1) AS avg_compliance 
           FROM employees e 
           JOIN jobs j ON j.id = e.job_id 
           JOIN job_skills js ON js.job_id = j.id 
           LEFT JOIN employee_skills es ON es.employee_id = e.id AND es.skill_id = js.skill_id 
           WHERE e.company_id = %s 
           GROUP BY j.level 
           ORDER BY FIELD(j.level, 'Stratégique', 'Management', 'Expert', 'Qualifié', 'Exécution')""",
        (company_id,)
    )

    # === PRÉPARATION DES DONNÉES POUR LE PIECHART ===
    skill_dist_pie = [
        {"name": "Expert", "value": 0, "color": "#10b981"},
        {"name": "Avancé", "value": 0, "color": "#3b82f6"},
        {"name": "Intermédiaire", "value": 0, "color": "#8b5cf6"},
        {"name": "Débutant", "value": 0, "color": "#f59e0b"},
        {"name": "Novice", "value": 0, "color": "#ef4444"},
    ]

    for item in skill_distribution:
        for pie_item in skill_dist_pie:
            if pie_item["name"] == item["level_name"]:
                pie_item["value"] = item["count"]
                break

    critical_gaps_count = len(critical_employees)

    return jsonify({
        "stats": {
            "total_employees": total_employees,
            "total_jobs": total_jobs,
            "total_skills": total_skills,
            "employees_with_job": employees_with_job,
            "in_progress": in_progress,
            "completed": completed,
            "total_trainings": total_trainings,
            "completion_rate": round((completed / total_trainings * 100) if total_trainings else 0),
            "gaps": critical_gaps_count,
            "global_compliance": global_compliance["compliance_rate"] or 0,
            "employees_with_gaps": global_compliance["employees_with_gaps"] or 0,
            "employees_compliant": global_compliance["employees_compliant"] or 0,
        },
        "skills_gap_data": skills_gap_data,
        "skill_distribution": skill_dist_pie,
        "training_progress": training_progress,
        "jobs_distribution": jobs_distribution,
        "critical_skills": critical_skills,
        "critical_employees": critical_employees,
        "recent_requests": recent_requests,
        "category_stats": category_stats,
        "gaps_by_level": gaps_by_level,
    }), 200

# ══════════════════════════════════════════════════════════════════════════════
# SKILL GAPS — regroupement des lacunes communes pour plan de formation IA
# ══════════════════════════════════════════════════════════════════════════════

@hr_bp.get("/skill-gaps")
@jwt_user_required
@role_required("HR_MANAGER")
def get_skill_gaps():
    """
    Retourne les lacunes de compétences regroupées par skill, avec la liste
    des employés concernés et leurs niveaux actuels vs requis.
    Utilisé par TrainingRequestsPage pour le moteur de regroupement IA.
    """
    company_id = g.current_user.get("company_id")
    logger.info(f"[HR] Fetching skill gaps for company_id={company_id}")

    # ── 1. Toutes les lacunes (employé × compétence × poste) ─────────────────
    rows = fetch_all(
        """SELECT
               s.id              AS skill_id,
               s.name            AS skill_name,
               s.category        AS skill_category,
               CASE
                   WHEN js.required_level > 5 THEN FLOOR(js.required_level / 10)
                   ELSE js.required_level
               END               AS required_level,
               COALESCE(es.current_level, 0) AS current_level,
               e.id              AS employee_id,
               u.name            AS employee_name,
               o.avatar_url      AS avatar_url
           FROM employees e
           JOIN users u             ON u.id  = e.user_id
           JOIN jobs j              ON j.id  = e.job_id
           JOIN job_skills js       ON js.job_id = j.id
           JOIN skills s            ON s.id  = js.skill_id
           LEFT JOIN employee_skills es
                  ON es.employee_id = e.id AND es.skill_id = s.id
           LEFT JOIN orgchart_nodes o ON o.employee_id = e.id
           WHERE e.company_id = %s
             AND e.job_id IS NOT NULL
             AND (
                 es.current_level IS NULL
                 OR COALESCE(es.current_level, 0) < CASE
                     WHEN js.required_level > 5 THEN FLOOR(js.required_level / 10)
                     ELSE js.required_level
                 END
             )
           ORDER BY s.id, (required_level - COALESCE(es.current_level, 0)) DESC""",
        (company_id,),
    )

    # ── 2. Regrouper par skill ────────────────────────────────────────────────
    gaps_map: dict = {}
    for row in rows:
        sid = row["skill_id"]
        req_lvl = max(1, min(5, int(row["required_level"])))
        cur_lvl = max(0, min(5, int(row["current_level"])))
        gap     = req_lvl - cur_lvl

        if gap <= 0:
            continue  # pas de lacune réelle

        if sid not in gaps_map:
            gaps_map[sid] = {
                "skill_id":         sid,
                "skill_name":       row["skill_name"],
                "skill_category":   row["skill_category"] or "Général",
                "required_level":   req_lvl,
                "total_gap":        0,
                "affected_employees": 0,
                "employees":        [],
            }

        gaps_map[sid]["total_gap"]          += gap
        gaps_map[sid]["affected_employees"] += 1
        gaps_map[sid]["employees"].append({
            "id":            row["employee_id"],
            "name":          row["employee_name"],
            "avatar_url":    row["avatar_url"],
            "current_level": cur_lvl,
            "target_level":  req_lvl,
        })

    # ── 3. Calculer avg_gap et trier par criticité ────────────────────────────
    gaps = []
    for g_item in gaps_map.values():
        n = g_item["affected_employees"]
        g_item["avg_gap"] = round(g_item["total_gap"] / n, 2) if n > 0 else 0
        del g_item["total_gap"]
        gaps.append(g_item)

    gaps.sort(key=lambda x: (x["avg_gap"] * x["affected_employees"]), reverse=True)

    logger.info(f"[HR] Found {len(gaps)} skill gaps for company_id={company_id}")
    return jsonify({"gaps": gaps}), 200


# ══════════════════════════════════════════════════════════════════════════════
# ORGCHART
# ══════════════════════════════════════════════════════════════════════════════

@hr_bp.get("/orgchart")
@jwt_user_required
@role_required("HR_MANAGER")
def get_orgchart():
    rows = fetch_all(
        """SELECT id, name, COALESCE(position, 'N/A') AS position,
           COALESCE(department, 'N/A') AS department, email, 
           avatar_url AS avatar, manager_node_id AS manager_id
        FROM orgchart_nodes
        WHERE company_id = %s
        ORDER BY id""",
        (g.current_user.get("company_id"),),
    )
    
    def build_tree(parent_id=None):
        out = []
        for row in rows:
            if row.get("manager_id") == parent_id:
                node = dict(row)
                children = build_tree(row["id"])
                if children:
                    node["children"] = children
                out.append(node)
        return out
    
    return jsonify({"orgchart": build_tree(None)}), 200


@hr_bp.post("/orgchart/node")
@jwt_user_required
@role_required("HR_MANAGER")
def add_org_node():
    data = request.get_json() or {}
    if not data.get("name") or not data.get("email"):
        return jsonify({"error": "name and email are required"}), 400
    
    company_id = g.current_user.get("company_id")
    email = data["email"].lower().strip()
    
    if fetch_one("SELECT id FROM orgchart_nodes WHERE company_id = %s AND email = %s", (company_id, email)):
        return jsonify({"error": "Email already exists in orgchart"}), 409
    
    if fetch_one("SELECT id FROM users WHERE email = %s", (email,)):
        return jsonify({"error": "Email already exists"}), 409
    
    user_result = execute_query(
        """INSERT INTO users (name, email, password_hash, role, status, company_id) 
           VALUES (%s, %s, %s, 'EMPLOYEE', 'active', %s)""",
        (data["name"].strip(), email, generate_password_hash("default123"), company_id),
    )
    if not user_result.get("success"):
        return jsonify(user_result), 500
    
    job_id = None
    if data.get("position"):
        existing_job = fetch_one(
            "SELECT id FROM jobs WHERE company_id = %s AND title = %s LIMIT 1",
            (company_id, data["position"])
        )
        if existing_job:
            job_id = existing_job["id"]
        else:
            created = execute_query(
                "INSERT INTO jobs (company_id, title, level) VALUES (%s, %s, %s)",
                (company_id, data["position"], "N/A")
            )
            job_id = created.get("lastrowid")
    
    emp = execute_query(
        """INSERT INTO employees (user_id, company_id, job_id, manager_id) 
           VALUES (%s, %s, %s, %s)""",
        (user_result["lastrowid"], company_id, job_id, None),
    )
    if not emp.get("success"):
        return jsonify(emp), 500
    
    node = execute_query(
        """INSERT INTO orgchart_nodes 
           (company_id, employee_id, name, email, position, department, avatar_url, manager_node_id) 
           VALUES (%s, %s, %s, %s, %s, %s, %s, %s)""",
        (company_id, emp["lastrowid"], data["name"].strip(), email, 
         data.get("position"), data.get("department"), data.get("avatar"), data.get("manager_id")),
    )
    if not node.get("success"):
        return jsonify(node), 500
    
    return jsonify({"message": "created", "id": node["lastrowid"]}), 201


@hr_bp.put("/orgchart/node/<int:node_id>")
@jwt_user_required
@role_required("HR_MANAGER")
def update_org_node(node_id: int):
    data = request.get_json() or {}
    company_id = g.current_user.get("company_id")
    
    row = fetch_one(
        """SELECT n.employee_id, e.user_id FROM orgchart_nodes n
           LEFT JOIN employees e ON e.id = n.employee_id
           WHERE n.id = %s AND n.company_id = %s""",
        (node_id, company_id),
    )
    if not row:
        return jsonify({"error": "not found"}), 404
    
    execute_query(
        """UPDATE orgchart_nodes SET 
           name = COALESCE(%s, name), email = COALESCE(%s, email),
           position = COALESCE(%s, position), department = COALESCE(%s, department),
           avatar_url = COALESCE(%s, avatar_url)
           WHERE id = %s AND company_id = %s""",
        (data.get("name"), data.get("email"), data.get("position"), 
         data.get("department"), data.get("avatar"), node_id, company_id),
    )
    
    if row.get("user_id"):
        execute_query(
            "UPDATE users SET name = COALESCE(%s, name), email = COALESCE(%s, email) WHERE id = %s",
            (data.get("name"), data.get("email"), row["user_id"])
        )
    
    return jsonify({"message": "updated"}), 200


@hr_bp.delete("/orgchart/node/<int:node_id>")
@jwt_user_required
@role_required("HR_MANAGER")
def delete_org_node(node_id: int):
    company_id = g.current_user.get("company_id")
    nodes = fetch_all(
        "SELECT id, manager_node_id, employee_id FROM orgchart_nodes WHERE company_id = %s",
        (company_id,)
    )
    
    subtree_ids = []
    stack = [node_id]
    while stack:
        current = stack.pop()
        subtree_ids.append(current)
        for n in nodes:
            if n.get("manager_node_id") == current:
                stack.append(n["id"])
    
    if not subtree_ids:
        return jsonify({"error": "not found"}), 404
    
    id_placeholders = ",".join(["%s"] * len(subtree_ids))
    employee_rows = fetch_all(
        f"SELECT employee_id FROM orgchart_nodes WHERE id IN ({id_placeholders})",
        tuple(subtree_ids)
    )
    employee_ids = [r["employee_id"] for r in employee_rows if r.get("employee_id")]
    
    execute_query(
        f"DELETE FROM orgchart_nodes WHERE id IN ({id_placeholders}) AND company_id = %s",
        tuple(subtree_ids + [company_id])
    )
    
    if employee_ids:
        emp_placeholders = ",".join(["%s"] * len(employee_ids))
        user_rows = fetch_all(
            f"SELECT user_id FROM employees WHERE id IN ({emp_placeholders})",
            tuple(employee_ids)
        )
        user_ids = [u["user_id"] for u in user_rows if u.get("user_id")]
        
        execute_query(f"DELETE FROM employees WHERE id IN ({emp_placeholders})", tuple(employee_ids))
        
        if user_ids:
            user_placeholders = ",".join(["%s"] * len(user_ids))
            execute_query(f"DELETE FROM users WHERE id IN ({user_placeholders})", tuple(user_ids))
    
    return jsonify({"message": "deleted"}), 200



# -------------------------------------------
# profil
# -------------------------------------------

# ============================================================================
# PROFILE ROUTES
# ============================================================================

@hr_bp.get("/profile")
@jwt_user_required
def get_profile():
    """Récupère le profil de l'utilisateur connecté."""
    user_id = g.current_user.get("user_id") or g.current_user.get("id")
    company_id = g.current_user.get("company_id")
    
    # Informations de base de l'utilisateur
    user = fetch_one(
        """SELECT u.id, u.name, u.email, u.role, u.status, u.created_at, 
                  c.name AS company_name, e.job_id, e.hire_date, j.title AS job_title
           FROM users u 
           LEFT JOIN companies c ON c.id = u.company_id
           LEFT JOIN employees e ON e.user_id = u.id
           LEFT JOIN jobs j ON j.id = e.job_id
           WHERE u.id = %s""",
        (user_id,)
    )
    
    if not user:
        return jsonify({"error": "User not found"}), 404
    
    # Profil étendu
    profile = fetch_one(
        "SELECT * FROM user_profiles WHERE user_id = %s",
        (user_id,)
    )
    
    # Expériences professionnelles
    experiences = fetch_all(
        "SELECT * FROM user_experiences WHERE user_id = %s ORDER BY start_date DESC",
        (user_id,)
    )
    
    # Formations académiques
    education = fetch_all(
        "SELECT * FROM user_education WHERE user_id = %s ORDER BY start_date DESC",
        (user_id,)
    )
    
    # Certifications
    certifications = fetch_all(
        "SELECT * FROM user_certifications WHERE user_id = %s ORDER BY issue_date DESC",
        (user_id,)
    )
    
    # Paramètres de notification
    notif_settings = fetch_one(
        "SELECT * FROM notification_settings WHERE user_id = %s",
        (user_id,)
    )
    
    # Pour les employés: compétences et poste
    employee_data = None
    if user["role"] == "EMPLOYEE" and user.get("job_id"):
        job = fetch_one(
            """SELECT j.id, j.title, j.level, jc.name AS category_name, jc.department
               FROM jobs j 
               LEFT JOIN job_categories jc ON jc.id = j.category_id
               WHERE j.id = %s""",
            (user["job_id"],)
        )
        
        required_skills = fetch_all(
            """SELECT js.skill_id, s.name AS skill_name, s.category AS skill_category, 
                      js.required_level, COALESCE(es.current_level, 0) AS current_level
               FROM job_skills js
               JOIN skills s ON s.id = js.skill_id
               LEFT JOIN employee_skills es ON es.skill_id = js.skill_id AND es.employee_id = (SELECT id FROM employees WHERE user_id = %s)
               WHERE js.job_id = %s
               ORDER BY js.required_level DESC""",
            (user_id, user["job_id"])
        )
        
        employee_data = {
            "job": job,
            "required_skills": required_skills,
            "skills_count": len(required_skills),
            "gaps_count": sum(1 for s in required_skills if s["current_level"] < s["required_level"])
        }
    
    # Pour RH: codes d'invitation
    invite_codes = []
    if user["role"] in ("HR_MANAGER", "ADMIN"):
        invite_codes = fetch_all(
            """SELECT ic.*, c.name AS company_name 
               FROM invite_codes ic
               JOIN companies c ON c.id = ic.company_id
               WHERE ic.company_id = %s AND ic.is_active = TRUE
               ORDER BY ic.created_at DESC""",
            (company_id,)
        )
    
    return jsonify({
        "user": user,
        "profile": profile,
        "experiences": experiences,
        "education": education,
        "certifications": certifications,
        "notification_settings": notif_settings,
        "employee_data": employee_data,
        "invite_codes": invite_codes
    }), 200


@hr_bp.put("/profile")
@jwt_user_required
def update_profile():
    """Met à jour le profil de l'utilisateur connecté."""
    user_id = g.current_user.get("user_id") or g.current_user.get("id")
    data = request.get_json()
    
    # Mise à jour du nom et email dans users
    if data.get("name") or data.get("email"):
        execute_query(
            """UPDATE users SET 
               name = COALESCE(%s, name), 
               email = COALESCE(%s, email) 
               WHERE id = %s""",
            (data.get("name"), data.get("email"), user_id)
        )
    
    # Vérifier si le profil existe
    existing = fetch_one("SELECT id FROM user_profiles WHERE user_id = %s", (user_id,))
    
    profile_data = {
        "phone": data.get("phone"),
        "location": data.get("location"),
        "bio": data.get("bio"),
        "website": data.get("website"),
        "department": data.get("department"),
    }
    
    if existing:
        # Mise à jour
        execute_query(
            """UPDATE user_profiles SET 
               phone = COALESCE(%s, phone),
               location = COALESCE(%s, location),
               bio = COALESCE(%s, bio),
               website = COALESCE(%s, website),
               department = COALESCE(%s, department)
               WHERE user_id = %s""",
            (profile_data["phone"], profile_data["location"], profile_data["bio"], 
             profile_data["website"], profile_data["department"], user_id)
        )
    else:
        # Création
        execute_query(
            """INSERT INTO user_profiles (user_id, phone, location, bio, website, department)
               VALUES (%s, %s, %s, %s, %s, %s)""",
            (user_id, profile_data["phone"], profile_data["location"], 
             profile_data["bio"], profile_data["website"], profile_data["department"])
        )
    
    return jsonify({"message": "Profile updated successfully"}), 200


@hr_bp.put("/profile/avatar")
@jwt_user_required
def update_avatar():
    user_id = g.current_user.get("user_id") or g.current_user.get("id")
    data = request.get_json()
    
    avatar_url = data.get("avatar_url")
    
    if not avatar_url:
        return jsonify({"error": "avatar_url is required"}), 400
    
    # ✅ Vérifier que ce n'est pas tronqué (base64 valide = longueur multiple de 4)
    if avatar_url.startswith("data:image"):
        base64_part = avatar_url.split(",", 1)[-1] if "," in avatar_url else ""
        if len(base64_part) % 4 != 0:
            return jsonify({"error": "Image corrompue, veuillez réessayer"}), 400
    
    existing = fetch_one("SELECT id FROM user_profiles WHERE user_id = %s", (user_id,))
    
    if existing:
        result = execute_query(
            "UPDATE user_profiles SET avatar_url = %s WHERE user_id = %s", 
            (avatar_url, user_id)
        )
    else:
        result = execute_query(
            "INSERT INTO user_profiles (user_id, avatar_url) VALUES (%s, %s)", 
            (user_id, avatar_url)
        )
    
    if not result.get("success"):
        return jsonify({"error": "Erreur base de données"}), 500
    
    return jsonify({"message": "Avatar updated", "avatar_url": avatar_url}), 200

@hr_bp.put("/profile/notifications")
@jwt_user_required
def update_notification_settings():
    """Met à jour les paramètres de notification."""
    user_id = g.current_user.get("user_id") or g.current_user.get("id")
    data = request.get_json()
    
    existing = fetch_one("SELECT id FROM notification_settings WHERE user_id = %s", (user_id,))
    
    if existing:
        execute_query(
            """UPDATE notification_settings SET 
               email_notifications = COALESCE(%s, email_notifications),
               push_notifications = COALESCE(%s, push_notifications),
               new_requests = COALESCE(%s, new_requests),
               progress_updates = COALESCE(%s, progress_updates),
               marketing = COALESCE(%s, marketing)
               WHERE user_id = %s""",
            (data.get("email_notifications"), data.get("push_notifications"),
             data.get("new_requests"), data.get("progress_updates"), 
             data.get("marketing"), user_id)
        )
    else:
        execute_query(
            """INSERT INTO notification_settings 
               (user_id, email_notifications, push_notifications, new_requests, progress_updates, marketing)
               VALUES (%s, %s, %s, %s, %s, %s)""",
            (user_id, data.get("email_notifications", True), data.get("push_notifications", True),
             data.get("new_requests", True), data.get("progress_updates", True), 
             data.get("marketing", False))
        )
    
    return jsonify({"message": "Notification settings updated"}), 200


@hr_bp.post("/profile/experiences")
@jwt_user_required
def add_experience():
    """Ajoute une expérience professionnelle."""
    user_id = g.current_user.get("user_id") or g.current_user.get("id")
    data = request.get_json()
    
    result = execute_query(
        """INSERT INTO user_experiences 
           (user_id, title, company, start_date, end_date, description, is_current)
           VALUES (%s, %s, %s, %s, %s, %s, %s)""",
        (user_id, data.get("title"), data.get("company"), 
         data.get("start_date"), data.get("end_date"), 
         data.get("description"), data.get("is_current", False))
    )
    
    return jsonify({"message": "Experience added", "id": result.get("lastrowid")}), 201


@hr_bp.delete("/profile/experiences/<int:exp_id>")
@jwt_user_required
def delete_experience(exp_id: int):
    """Supprime une expérience professionnelle."""
    user_id = g.current_user.get("user_id") or g.current_user.get("id")
    
    result = execute_query(
        "DELETE FROM user_experiences WHERE id = %s AND user_id = %s",
        (exp_id, user_id)
    )
    
    return jsonify({"message": "Experience deleted"}), 200


@hr_bp.post("/invite-codes")
@jwt_user_required
@role_required("HR_MANAGER")
def create_invite_code():
    """Génère un nouveau code d'invitation."""
    company_id = g.current_user.get("company_id")
    user_id = g.current_user.get("user_id") or g.current_user.get("id")
    data = request.get_json()
    
    import random, string
    code_prefix = "SKILL"
    year = datetime.now().year
    random_part = ''.join(random.choices(string.ascii_uppercase + string.digits, k=6))
    code = f"{code_prefix}-{year}-{random_part}"
    
    result = execute_query(
        """INSERT INTO invite_codes 
           (code, company_id, created_by, max_uses, expires_at)
           VALUES (%s, %s, %s, %s, %s)""",
        (code, company_id, user_id, data.get("max_uses"), data.get("expires_at"))
    )
    
    return jsonify({"message": "Code created", "code": code, "id": result.get("lastrowid")}), 201


@hr_bp.delete("/invite-codes/<int:code_id>")
@jwt_user_required
@role_required("HR_MANAGER")
def deactivate_invite_code(code_id: int):
    """Désactive un code d'invitation."""
    company_id = g.current_user.get("company_id")
    
    result = execute_query(
        "UPDATE invite_codes SET is_active = FALSE WHERE id = %s AND company_id = %s",
        (code_id, company_id)
    )
    
    return jsonify({"message": "Code deactivated"}), 200







# -------------------  cover photo ----------------------

@hr_bp.route('/profile/cover', methods=['PUT'])
@jwt_required()
def update_cover():
    try:
        user_id = get_jwt_identity()
        data = request.get_json()
        cover_url = data.get('cover_url')
        
        if not cover_url:
            return jsonify({"error": "cover_url requis"}), 400
            
        # Validation de la taille (base64)
        if len(cover_url) > 1000000:  # ~1MB limit
            return jsonify({"error": "Image trop volumineuse"}), 400
        
        # ✅ Utiliser user_profiles au lieu de users (plus cohérent avec avatar_url)
        existing = fetch_one("SELECT id FROM user_profiles WHERE user_id = %s", (user_id,))
        
        if existing:
            execute_query(
                "UPDATE user_profiles SET cover_url = %s WHERE user_id = %s", 
                (cover_url, user_id)
            )
        else:
            execute_query(
                "INSERT INTO user_profiles (user_id, cover_url) VALUES (%s, %s)", 
                (user_id, cover_url)
            )
        
        return jsonify({"success": True, "cover_url": cover_url}), 200
    except Exception as e:
        logger.error(f"Erreur update_cover: {str(e)}")
        return jsonify({"error": str(e)}), 500








# -------------------------------- LES NOTIFICATONS -----------------------------------


def create_notification(user_id: int, title: str, message: str = "", 
                        notification_type: str = "system", reference_id: int = None):
    """Crée une nouvelle notification pour un utilisateur."""
    execute_query(
        """INSERT INTO notifications (user_id, title, message, type, reference_id) 
           VALUES (%s, %s, %s, %s, %s)""",
        (user_id, title, message, notification_type, reference_id)

    )


@hr_bp.get("/notifications")
@jwt_user_required
def get_notifications():
    """Récupère les notifications de l'utilisateur connecté."""
    user_id = g.current_user.get("user_id") or g.current_user.get("id")
    
    notifications = fetch_all(
        """SELECT id, title, message, type, reference_id, is_read, created_at 
           FROM notifications 
           WHERE user_id = %s 
           ORDER BY created_at DESC 
           LIMIT 50""",
        (user_id,)
    )
    
    # Compter les non lues
    unread_count = fetch_one(
        "SELECT COUNT(*) as count FROM notifications WHERE user_id = %s AND is_read = FALSE",
        (user_id,)
    )["count"]
    
    return jsonify({
        "notifications": notifications,
        "unread_count": unread_count
    }), 200

@hr_bp.put("/notifications/<int:notification_id>/read")
@jwt_user_required
def mark_notification_read(notification_id: int):
    """Marque une notification comme lue."""
    user_id = g.current_user.get("user_id") or g.current_user.get("id")
    
    execute_query(
        "UPDATE notifications SET is_read = TRUE WHERE id = %s AND user_id = %s",
        (notification_id, user_id)
    )
    
    return jsonify({"message": "Notification marked as read"}), 200

@hr_bp.put("/notifications/read-all")
@jwt_user_required
def mark_all_notifications_read():
    """Marque toutes les notifications comme lues."""
    user_id = g.current_user.get("user_id") or g.current_user.get("id")
    
    execute_query(
        "UPDATE notifications SET is_read = TRUE WHERE user_id = %s AND is_read = FALSE",
        (user_id,)
    )
    
    return jsonify({"message": "All notifications marked as read"}), 200





# ============================================================================
# SETTINGS
# ============================================================================


# Ajoutez ces routes à la fin de hr.py

# ══════════════════════════════════════════════════════════════════════════════
# ROUTES DE PROFIL PAR RÔLE
# ══════════════════════════════════════════════════════════════════════════════

@hr_bp.get("/admin/profile")
@jwt_user_required
@role_required("ADMIN")
def admin_profile():
    """Profil pour les administrateurs."""
    user_id = g.current_user.get("user_id") or g.current_user.get("id")
    user = fetch_one(
        """SELECT u.id, u.name, u.email, u.role, u.status, u.created_at,
                  c.name AS company_name
           FROM users u
           LEFT JOIN companies c ON c.id = u.company_id
           WHERE u.id = %s""",
        (user_id,)
    )
    
    profile = fetch_one(
        "SELECT * FROM user_profiles WHERE user_id = %s",
        (user_id,)
    )
    
    return jsonify({"user": user, "profile": profile}), 200

@hr_bp.get("/employee/profile")
@jwt_user_required
@role_required("EMPLOYEE")
def employee_profile():
    """Profil pour les employés."""
    user_id = g.current_user.get("user_id") or g.current_user.get("id")
    user = fetch_one(
        """SELECT u.id, u.name, u.email, u.role, u.status, u.created_at,
                  c.name AS company_name, e.job_id, e.hire_date, j.title AS job_title
           FROM users u
           LEFT JOIN companies c ON c.id = u.company_id
           LEFT JOIN employees e ON e.user_id = u.id
           LEFT JOIN jobs j ON j.id = e.job_id
           WHERE u.id = %s""",
        (user_id,)
    )
    
    profile = fetch_one(
        "SELECT * FROM user_profiles WHERE user_id = %s",
        (user_id,)
    )
    
    return jsonify({"user": user, "profile": profile}), 200

@hr_bp.get("/trainer/profile")
@jwt_user_required
@role_required("TRAINER")
def trainer_profile():
    """Profil pour les formateurs."""
    user_id = g.current_user.get("user_id") or g.current_user.get("id")
    user = fetch_one(
        """SELECT u.id, u.name, u.email, u.role, u.status, u.created_at,
                  c.name AS company_name, t.speciality, t.experience_years
           FROM users u
           LEFT JOIN companies c ON c.id = u.company_id
           LEFT JOIN trainers t ON t.user_id = u.id
           WHERE u.id = %s""",
        (user_id,)
    )
    
    profile = fetch_one(
        "SELECT * FROM user_profiles WHERE user_id = %s",
        (user_id,)
    )
    
    return jsonify({"user": user, "profile": profile}), 200

# Routes PUT pour la mise à jour
@hr_bp.put("/admin/profile")
@jwt_user_required
@role_required("ADMIN")
def update_admin_profile():
    """Mise à jour profil admin."""
    user_id = g.current_user.get("user_id") or g.current_user.get("id")
    data = request.get_json()
    
    if data.get("name") or data.get("email"):
        execute_query(
            "UPDATE users SET name = COALESCE(%s, name), email = COALESCE(%s, email) WHERE id = %s",
            (data.get("name"), data.get("email"), user_id)
        )
    
    # Mise à jour du profil
    existing = fetch_one("SELECT id FROM user_profiles WHERE user_id = %s", (user_id,))
    if existing:
        execute_query(
            "UPDATE user_profiles SET phone = COALESCE(%s, phone), location = COALESCE(%s, location), bio = COALESCE(%s, bio) WHERE user_id = %s",
            (data.get("phone"), data.get("location"), data.get("bio"), user_id)
        )
    else:
        execute_query(
            "INSERT INTO user_profiles (user_id, phone, location, bio) VALUES (%s, %s, %s, %s)",
            (user_id, data.get("phone"), data.get("location"), data.get("bio"))
        )
    
    return jsonify({"message": "Profile updated"}), 200

@hr_bp.put("/employee/profile")
@jwt_user_required
@role_required("EMPLOYEE")
def update_employee_profile():
    """Mise à jour profil employé."""
    user_id = g.current_user.get("user_id") or g.current_user.get("id")
    data = request.get_json()
    
    if data.get("name") or data.get("email"):
        execute_query(
            "UPDATE users SET name = COALESCE(%s, name), email = COALESCE(%s, email) WHERE id = %s",
            (data.get("name"), data.get("email"), user_id)
        )
    
    # Mise à jour du profil
    existing = fetch_one("SELECT id FROM user_profiles WHERE user_id = %s", (user_id,))
    if existing:
        execute_query(
            "UPDATE user_profiles SET phone = COALESCE(%s, phone), location = COALESCE(%s, location), bio = COALESCE(%s, bio) WHERE user_id = %s",
            (data.get("phone"), data.get("location"), data.get("bio"), user_id)
        )
    else:
        execute_query(
            "INSERT INTO user_profiles (user_id, phone, location, bio) VALUES (%s, %s, %s, %s)",
            (user_id, data.get("phone"), data.get("location"), data.get("bio"))
        )
    
    return jsonify({"message": "Profile updated"}), 200

@hr_bp.put("/trainer/profile")
@jwt_user_required
@role_required("TRAINER")
def update_trainer_profile():
    """Mise à jour profil formateur."""
    user_id = g.current_user.get("user_id") or g.current_user.get("id")
    data = request.get_json()
    
    if data.get("name") or data.get("email"):
        execute_query(
            "UPDATE users SET name = COALESCE(%s, name), email = COALESCE(%s, email) WHERE id = %s",
            (data.get("name"), data.get("email"), user_id)
        )
    
    # Mise à jour du profil
    existing = fetch_one("SELECT id FROM user_profiles WHERE user_id = %s", (user_id,))
    if existing:
        execute_query(
            "UPDATE user_profiles SET phone = COALESCE(%s, phone), location = COALESCE(%s, location), bio = COALESCE(%s, bio) WHERE user_id = %s",
            (data.get("phone"), data.get("location"), data.get("bio"), user_id)
        )
    else:
        execute_query(
            "INSERT INTO user_profiles (user_id, phone, location, bio) VALUES (%s, %s, %s, %s)",
            (user_id, data.get("phone"), data.get("location"), data.get("bio"))
        )
    
    return jsonify({"message": "Profile updated"}), 200

# Routes avatar pour chaque rôle
@hr_bp.put("/admin/profile/avatar")
@jwt_user_required
@role_required("ADMIN")
def update_admin_avatar():
    return update_avatar_common()

@hr_bp.put("/employee/profile/avatar")
@jwt_user_required
@role_required("EMPLOYEE")
def update_employee_avatar():
    return update_avatar_common()

@hr_bp.put("/trainer/profile/avatar")
@jwt_user_required
@role_required("TRAINER")
def update_trainer_avatar():
    return update_avatar_common()

def update_avatar_common():
    """Fonction commune pour la mise à jour d'avatar."""
    user_id = g.current_user.get("user_id") or g.current_user.get("id")
    data = request.get_json()
    avatar_url = data.get("avatar_url")
    
    if not avatar_url:
        return jsonify({"error": "avatar_url is required"}), 400
    
    existing = fetch_one("SELECT id FROM user_profiles WHERE user_id = %s", (user_id,))
    
    if existing:
        execute_query(
            "UPDATE user_profiles SET avatar_url = %s WHERE user_id = %s", 
            (avatar_url, user_id)
        )
    else:
        execute_query(
            "INSERT INTO user_profiles (user_id, avatar_url) VALUES (%s, %s)", 
            (user_id, avatar_url)
        )
    
    return jsonify({"message": "Avatar updated", "avatar_url": avatar_url}), 200







# ══════════════════════════════════════════════════════════════════════════════
# ENDPOINT DE dashboard employee
# ══════════════════════════════════════════════════════════════════════════════
# ─────────────────────────────────────────────────────────────────────────────
# DIAGNOSTIC TEMPORAIRE — à coller dans hr.py
# Remplace l'ancien @hr_bp.get("/employee/dashboard-stats")
# Retourne l'erreur exacte en JSON (avec headers CORS manuels)
# pour contourner le 500 silencieux pendant le debug.
# ─────────────────────────────────────────────────────────────────────────────

import traceback
from flask import Response
import json


@hr_bp.get("/employee/dashboard-stats")
@jwt_user_required
@role_required("EMPLOYEE")
def employee_dashboard_stats():

    def _cors(payload: dict, status: int = 200) -> Response:
        """Retourne JSON + headers CORS manuels pour survivre au 500."""
        body = json.dumps(payload, default=str, ensure_ascii=False)
        resp = Response(body, status=status, mimetype="application/json")
        resp.headers["Access-Control-Allow-Origin"]      = "http://localhost:5173"
        resp.headers["Access-Control-Allow-Credentials"] = "true"
        return resp

    try:
        user_id    = g.current_user.get("user_id") or g.current_user.get("id")
        company_id = g.current_user.get("company_id")

        # ── 1. Employé ────────────────────────────────────────────────────────
        employee = fetch_one(
            """SELECT e.id, e.user_id, e.job_id, e.hire_date, e.manager_id,
                      j.title AS job_title, j.level AS job_level,
                      jc.name AS category_name, jc.department
               FROM employees e
               LEFT JOIN jobs j            ON j.id  = e.job_id
               LEFT JOIN job_categories jc ON jc.id = j.category_id
               WHERE e.user_id = %s AND e.company_id = %s""",
            (user_id, company_id),
        )
        if not employee:
            return _cors({"error": "Employee not found"}, 404)

        employee_id = employee["id"]

        # ── 2. Utilisateur ────────────────────────────────────────────────────
        user = fetch_one(
            """SELECT u.id, u.name, u.email, u.role, u.created_at,
                      c.name AS company_name
               FROM users u
               LEFT JOIN companies c ON c.id = u.company_id
               WHERE u.id = %s""",
            (user_id,),
        )

        # ── 3. Profil étendu ──────────────────────────────────────────────────
        profile = fetch_one(
            "SELECT * FROM user_profiles WHERE user_id = %s",
            (user_id,),
        )

        # ── 4. Compétences vs poste cible ─────────────────────────────────────
        skills_gap = []
        if employee.get("job_id"):
            skills_gap = fetch_all(
                """SELECT
                    s.id   AS skill_id,
                    s.name AS skill_name,
                    s.category AS skill_category,
                    COALESCE(es.current_level, 0)  AS current_level,
                    js.required_level,
                    js.required_level - COALESCE(es.current_level, 0) AS gap,
                    CASE
                        WHEN js.required_level - COALESCE(es.current_level, 0) <= 0 THEN 'mastered'
                        WHEN js.required_level - COALESCE(es.current_level, 0) <= 1 THEN 'good'
                        WHEN js.required_level - COALESCE(es.current_level, 0) <= 2 THEN 'medium'
                        ELSE 'critical'
                    END AS gap_status
                   FROM job_skills js
                   JOIN skills s ON s.id = js.skill_id
                   LEFT JOIN employee_skills es
                          ON es.skill_id = js.skill_id AND es.employee_id = %s
                   WHERE js.job_id = %s
                   ORDER BY js.required_level DESC, s.name""",
                (employee_id, employee["job_id"]),
            )

        # ── 5. Score ──────────────────────────────────────────────────────────
        if skills_gap:
            total_req = sum(s["required_level"] for s in skills_gap)
            total_cur = sum(min(s["current_level"], s["required_level"]) for s in skills_gap)
            radial_score = round((total_cur / total_req * 100) if total_req > 0 else 0)
        else:
            radial_score = 0

        skills_mastered    = len([s for s in skills_gap if s["current_level"] >= s["required_level"]])
        skills_to_develop  = len([s for s in skills_gap if s["current_level"] < s["required_level"]])

        # ── 6. Formations en cours (via training_request_employees) ───────────
        ongoing_courses = fetch_all(
            """SELECT
                tr.id                        AS training_id,
                tr.title                     AS title,
                tre.status                   AS status,
                COALESCE(tre.progress_percentage, 0) AS progress,
                tre.started_at               AS start_date,
                tre.completed_at             AS completed_at,
                tre.certificate_url          AS certificate_url,
                (SELECT COUNT(*) FROM training_sessions ts
                 WHERE ts.training_request_id = tr.id)                          AS total_modules,
                (SELECT COUNT(*) FROM training_sessions ts
                 WHERE ts.training_request_id = tr.id AND ts.status = 'completed') AS completed_modules
               FROM training_request_employees tre
               JOIN training_requests tr ON tr.id = tre.training_request_id
               WHERE tre.employee_id = %s
                 AND tre.status IN ('assigned', 'in_progress')
               ORDER BY tre.started_at DESC
               LIMIT 5""",
            (employee_id,),
        )

        # ── 7. Formations terminées ───────────────────────────────────────────
        completed_courses = fetch_all(
            """SELECT
                tr.id            AS training_id,
                tr.title         AS title,
                tre.completed_at AS completed_at,
                tre.certificate_url
               FROM training_request_employees tre
               JOIN training_requests tr ON tr.id = tre.training_request_id
               WHERE tre.employee_id = %s AND tre.status = 'completed'
               ORDER BY tre.completed_at DESC
               LIMIT 5""",
            (employee_id,),
        )

        # ── 8. Compteurs ──────────────────────────────────────────────────────
        completed_count = (fetch_one(
            "SELECT COUNT(*) AS c FROM training_request_employees WHERE employee_id = %s AND status = 'completed'",
            (employee_id,),
        ) or {}).get("c", 0) or 0

        in_progress_count = (fetch_one(
            "SELECT COUNT(*) AS c FROM training_request_employees WHERE employee_id = %s AND status IN ('assigned','in_progress')",
            (employee_id,),
        ) or {}).get("c", 0) or 0

        # ── 9. Recommandations ────────────────────────────────────────────────
        recommended_courses = []
        critical_skills = [s for s in skills_gap if s["gap_status"] in ("medium", "critical")]
        for skill in critical_skills[:3]:
            recs = fetch_all(
                """SELECT tr.id, tr.title, tr.priority AS level,
                          (SELECT COUNT(*) FROM training_sessions ts WHERE ts.training_request_id = tr.id) AS module_count
                   FROM training_requests tr
                   JOIN training_request_skills trs ON trs.training_request_id = tr.id
                   WHERE trs.skill_id = %s
                     AND tr.id NOT IN (
                         SELECT training_request_id FROM training_request_employees WHERE employee_id = %s
                     )
                   LIMIT 1""",
                (skill["skill_id"], employee_id),
            )
            for rec in recs:
                recommended_courses.append({
                    "id":             rec["id"],
                    "title":          rec["title"] or f"Formation – {skill['skill_name']}",
                    "description":    f"Développer la compétence : {skill['skill_name']}",
                    "duration_hours": (rec.get("module_count") or 0) * 2,
                    "level":          rec.get("level") or "MEDIUM",
                    "instructor_name": None,
                    "thumbnail_url":  None,
                    "module_count":   rec.get("module_count") or 0,
                    "skill_match":    max(0, 100 - max(0, skill.get("gap", 0)) * 15),
                    "target_skill":   skill["skill_name"],
                })

        # ── 10. Activité mensuelle ────────────────────────────────────────────
        training_activity = fetch_all(
            """SELECT DATE_FORMAT(tre.started_at, '%%b') AS month,
                      COUNT(*) AS count,
                      SUM(CASE WHEN tre.status = 'completed' THEN 1 ELSE 0 END) AS completed
               FROM training_request_employees tre
               WHERE tre.employee_id = %s
                 AND tre.started_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
               GROUP BY DATE_FORMAT(tre.started_at, '%%Y-%%m')
               ORDER BY MIN(tre.started_at)""",
            (employee_id,),
        )

        # ── 11. Streak ───────────────────────────────────────────────────────
        last_row = fetch_one(
            """SELECT DATE_FORMAT(MAX(ta.attendance_time), '%%Y-%%m-%%d') AS last_date
               FROM training_attendances ta
               JOIN training_sessions ts ON ts.id = ta.session_id
               JOIN training_request_employees tre
                    ON tre.training_request_id = ts.training_request_id
                    AND tre.employee_id = %s
               WHERE ta.present = 1""",
            (employee_id,),
        ) or {}

        if not last_row.get("last_date"):
            last_row = fetch_one(
                """SELECT DATE_FORMAT(MAX(started_at), '%%Y-%%m-%%d') AS last_date
                   FROM training_request_employees WHERE employee_id = %s""",
                (employee_id,),
            ) or {}

        streak_days = 0
        if last_row.get("last_date"):
            try:
                days_since  = (datetime.now() - datetime.strptime(last_row["last_date"], "%Y-%m-%d")).days
                streak_days = max(0, 7 - days_since) if days_since < 7 else 0
            except Exception:
                pass

        today = datetime.now()
        streak_week = [
            {
                "label":  ["L", "M", "M", "J", "V", "S", "D"][(today - timedelta(days=i)).weekday()],
                "active": streak_days > 0 and i < streak_days,
            }
            for i in range(6, -1, -1)
        ]

        # ── 12. Expérience ────────────────────────────────────────────────────
        experience_years = 0
        hd = employee.get("hire_date")
        if hd:
           if isinstance(hd, str):
               hd = datetime.strptime(hd, "%Y-%m-%d").date()
           elif isinstance(hd, datetime):
               hd = hd.date()
             # hd est maintenant toujours un datetime.date
           experience_years = (datetime.now().date() - hd).days // 365
        # ── 13. Sérialisation dates ───────────────────────────────────────────
        def _str(v):
            if v is None:
                return None
            return v.isoformat() if hasattr(v, "isoformat") else str(v)

        for c in ongoing_courses + completed_courses:
            for k in ("start_date", "completed_at", "completion_date"):
                if k in c:
                    c[k] = _str(c[k])

        avg_progress = round(
            sum(c.get("progress", 0) or 0 for c in ongoing_courses) / len(ongoing_courses)
        ) if ongoing_courses else 0

        # ── Réponse finale ────────────────────────────────────────────────────
        return _cors({
            "profile": {
                "name":       user["name"],
                "email":      user["email"],
                "position":   employee.get("job_title")     or "Non assigné",
                "department": employee.get("department")    or "Non assigné",
                "level":      employee.get("job_level")     or "",
                "experience": f"{experience_years} an(s)" if experience_years > 0 else "< 1 an",
                "hire_date":  _str(employee.get("hire_date")),
                "company":    user.get("company_name")      or "",
                "avatar_url": profile.get("avatar_url")     if profile else None,
                "cover_url":  profile.get("cover_url")      if profile else None,
                "bio":        profile.get("bio")             if profile else None,
                "location":   profile.get("location")       if profile else None,
            },
            "target_position": {
                "title":      employee.get("job_title")     or "Non assigné",
                "level":      employee.get("job_level")     or "",
                "department": employee.get("department")    or "",
                "category":   employee.get("category_name") or "",
            },
            "radial_score":          radial_score,
            "skills_gap":            skills_gap,
            "total_skills_required": len(skills_gap),
            "skills_mastered":       skills_mastered,
            "skills_to_develop":     skills_to_develop,
            "ongoing_courses":       ongoing_courses,
            "completed_courses":     completed_courses,
            "completed_count":       completed_count,
            "in_progress_count":     in_progress_count,
            "recommended_courses":   recommended_courses,
            "streak_days":           streak_days,
            "streak_week":           streak_week,
            "training_activity":     training_activity,
            "stats": {
                "total_trainings": completed_count + in_progress_count,
                "completion_rate": round(
                    completed_count / (completed_count + in_progress_count) * 100
                ) if (completed_count + in_progress_count) > 0 else 0,
                "avg_progress": avg_progress,
            },
            "employee_id":  employee_id,
            "last_updated": datetime.now().isoformat(),
        })

    # ── Capture toute exception → retourne le traceback en JSON ──────────────
    except Exception as exc:
        tb = traceback.format_exc()
        logger.error(f"[employee_dashboard_stats] ERREUR:\n{tb}")
        return _cors({
            "error":     str(exc),
            "traceback": tb.splitlines(),   # chaque ligne = un élément
        }, 500)