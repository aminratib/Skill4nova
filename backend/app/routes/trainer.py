from __future__ import annotations

import json
import os
import uuid
from datetime import datetime, date
from typing import Any

from flask import Blueprint, request, jsonify, g, current_app, make_response
from werkzeug.utils import secure_filename

from app.utils.auth import jwt_user_required, role_required
from app.extensions import execute_query, fetch_one, fetch_all

trainer_bp = Blueprint("trainer", __name__)


# =============================================================================
# ████████  SHIM DB  ██████████████████████████████████████████████████████████
#
# FIX BUG #1 — L'ancienne version appelait execute_query() directement dans
# _save_modules() et _save_course_skills() SANS passer commit=True.
# execute_query() dans extensions.py utilise autocommit=False par défaut :
# les INSERT étaient ouverts dans une transaction non commitée → rollback
# automatique à la fin de la requête → rien ne persistait en DB.
#
# Solution : le shim query() ci-dessous force un COMMIT immédiat quand
# commit=True est passé.  Toutes les fonctions d'écriture le passent
# explicitement. On n'appelle plus jamais execute_query() directement
# pour des INSERT/UPDATE/DELETE dans ce fichier.
# =============================================================================

def query(sql: str, params: tuple = (), fetchone: bool = False, commit: bool = False):
    """
    Délègue vers extensions.py.
    - commit=True  → execute_query avec commit forcé, retourne lastrowid
    - fetchone=True → fetch_one, retourne un dict ou None
    - sinon        → fetch_all, retourne une liste de dict
    """
    if commit:
        result = execute_query(sql, params, commit=True)   # ← commit=True propagé
        if result is None or not result.get("success", True):
            raise RuntimeError(f"DB write failed: {sql[:80]}")
        return result.get("lastrowid")
    if fetchone:
        return fetch_one(sql, params)
    return fetch_all(sql, params)


# =============================================================================
# █████████████████████████  HELPERS GÉNÉRAUX  ████████████████████████████████
# =============================================================================

def _current_user_id() -> int:
    user = getattr(g, "current_user", {})
    return user.get("user_id") or user.get("id")


def _trainer_id(user_id: int) -> int | None:
    row = fetch_one("SELECT id FROM trainers WHERE user_id = %s", (user_id,))
    if row:
        return row["id"]
    result = execute_query("INSERT INTO trainers (user_id) VALUES (%s)", (user_id,), commit=True)
    return result.get("lastrowid") if result and result.get("success") else None


def _json_parse(val):
    if val is None:
        return []
    if isinstance(val, (list, dict)):
        return val
    try:
        return json.loads(val)
    except Exception:
        return []


def _serialize_dates(row: dict) -> dict:
    for k, v in row.items():
        if isinstance(v, (datetime, date)):
            row[k] = v.isoformat()
    return row


def _build_skills_with_tasks(rows: list) -> list:
    m = {}
    for r in rows:
        sid = r["id"]
        if sid not in m:
            m[sid] = {
                "id": r["id"],
                "name": r["name"],
                "category": r["category"],
                "type": r["type"],
                "description": r["description"],
                "tasks": [[] for _ in range(5)],
            }
        if r.get("task_id"):
            idx = max(0, min(4, int(r["task_level"]) - 1))
            m[sid]["tasks"][idx].append({
                "id": r["task_id"],
                "level": r["task_level"],
                "description": r["task_description"],
                "sort_order": r["task_sort_order"],
            })
    for skill in m.values():
        for lvl in skill["tasks"]:
            lvl.sort(key=lambda t: t.get("sort_order", 0))
    return list(m.values())


def _build_course_skills(rows: list) -> list:
    m = {}
    for r in rows:
        lid = r["link_id"]
        if lid not in m:
            m[lid] = {
                "link_id": lid,
                "skill_id": r["skill_id"],
                "skill_name": r["skill_name"],
                "category": r["category"],
                "type": r["type"],
                "target_level": r["target_level"],
                "selected_tasks": [],
            }
        if r.get("task_id"):
            m[lid]["selected_tasks"].append({
                "task_id": r["task_id"],
                "level": r["task_level"],
                "description": r["task_description"],
                "sort_order": r["task_sort_order"],
            })
    return list(m.values())


# =============================================================================
# █████████████████████████  UTILITAIRES  █████████████████████████████████████
# =============================================================================

def log_activity(action: str, target: str | None = None, status: str = "success"):
    try:
        uid = _current_user_id()
        query(
            "INSERT INTO activity_logs (user_id, action, target, status) VALUES (%s,%s,%s,%s)",
            (uid, action, target, status),
            commit=True,
        )
    except Exception:
        pass


def _assert_owner(course_id: int):
    uid = _current_user_id()
    tid = _trainer_id(uid)
    row = fetch_one(
        "SELECT id FROM courses WHERE id=%s AND trainer_id=%s LIMIT 1",
        (course_id, tid),
    )
    if not row:
        from flask import abort
        abort(403, description="Accès refusé")


# =============================================================================
# █████████████  FIX BUG #1 + #2 — _save_modules / _delete_modules  ██████████
#
# AVANT : execute_query() appelé sans commit=True → transaction jamais commitée
# APRÈS : query(..., commit=True) sur chaque INSERT → commit immédiat garanti
# =============================================================================

def _save_modules(course_id: int, modules_data: list):
    """
    Insère les modules ET leurs ressources depuis le payload frontend.
    Chaque INSERT est commité immédiatement via query(..., commit=True).
    """
    for i, mod in enumerate(modules_data):
        # ── INSERT module ──────────────────────────────────────────────────
        mod_id = query(
            """
            INSERT INTO course_modules
              (course_id, title, description, objectives, sort_order,
               duration_minutes, is_mandatory)
            VALUES (%s,%s,%s,%s,%s,%s,%s)
            """,
            (
                course_id,
                mod.get("title", ""),
                mod.get("description", ""),
                mod.get("objectives", ""),
                mod.get("order", i),
                mod.get("duration_minutes"),
                1 if mod.get("is_mandatory", True) else 0,
            ),
            commit=True,   # ← FIX : commit explicite
        )

        if not mod_id:
            raise RuntimeError(f"Module INSERT failed for course {course_id}")

        # ── INSERT ressources du module ───────────────────────────────────
        for j, res in enumerate(mod.get("resources", [])):
            content = res.get("content")
            if isinstance(content, (dict, list)):
                content = json.dumps(content, ensure_ascii=False)

            res_id = query(
                """
                INSERT INTO course_resources
                  (module_id, course_id, title, type, url, content, description,
                   duration_minutes, sort_order, is_mandatory)
                VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                """,
                (
                    mod_id,
                    course_id,
                    res.get("title", ""),
                    res.get("type", "text"),
                    res.get("url") or res.get("file_url", ""),
                    content,
                    res.get("description", ""),
                    res.get("duration_minutes"),
                    res.get("order", j),
                    1 if res.get("is_mandatory", True) else 0,
                ),
                commit=True,   # ← FIX : commit explicite
            )

            if not res_id:
                raise RuntimeError(f"Resource INSERT failed for module {mod_id}")

            # ── FIX BUG #3 : quiz_data peut arriver sous plusieurs clés ──
            # ResourceEditor emballe le quiz dans res.quiz_data OU res.quizData
            # On unifie les deux pour ne jamais le rater.
            quiz_data = res.get("quiz_data") or res.get("quizData")
            res_type   = res.get("type", "text")

            if res_type == "quiz" and quiz_data:
                _create_quiz_for_resource(res_id, course_id, quiz_data)
            elif res_type == "quiz" and not quiz_data:
                # La ressource est marquée quiz mais quiz_data absent →
                # c'est une ressource-quiz vide, on initialise un quiz vide
                # pour que le formateur puisse l'éditer plus tard.
                _create_quiz_for_resource(res_id, course_id, {
                    "title":              res.get("title", "Quiz"),
                    "questions":          [],
                    "max_attempts":       3,
                    "min_score_percent":  70,
                    "shuffle_questions":  False,
                    "shuffle_options":    True,
                    "show_feedback":      True,
                })


def _delete_modules(course_id: int):
    """
    FIX BUG #2 — L'ancienne version appelait execute_query() sans commit.
    La suppression n'était jamais commitée → les anciens modules restaient
    en DB et se cumulaient à chaque sauvegarde (doublons).
    """
    query(
        "DELETE FROM course_modules WHERE course_id=%s",
        (course_id,),
        commit=True,   # ← FIX
    )


# =============================================================================
# █████████████  FIX BUG #4 — _save_course_skills  ███████████████████████████
#
# AVANT : execute_query() sans commit → INSERT silencieusement perdu
#         + aucune vérification du skill_id avant INSERT
# APRÈS : query(..., commit=True) + guard sur skill_id
# =============================================================================

def _save_course_skills(course_id: int, target_skills: list):
    """
    Insère les compétences ciblées de la formation.
    Accepte les deux formats possibles :
      { skill_id, target_level }               ← format TargetSkillsSection.tsx
      { id, target_level }                     ← format alternatif
    """
    for sk in target_skills:
        skill_id     = sk.get("skill_id") or sk.get("id")
        target_level = int(sk.get("target_level", 3))

        if not skill_id:
            continue   # ignorer les entrées malformées

        query(
            """
            INSERT INTO course_skills (course_id, skill_id, target_level)
            VALUES (%s,%s,%s)
            ON DUPLICATE KEY UPDATE target_level = VALUES(target_level)
            """,
            (course_id, skill_id, target_level),
            commit=True,   # ← FIX
        )

        # Tâches sélectionnées (TargetSkillsSection stocke selected_tasks)
        task_ids = [
            t.get("task_id") or t.get("id")
            for t in sk.get("selected_tasks", [])
            if t.get("task_id") or t.get("id")
        ]
        if task_ids:
            _insert_link_tasks_for_course(course_id, skill_id, task_ids)


def _insert_link_tasks_for_course(course_id: int, skill_id: int, task_ids: list):
    """Lie les tâches sélectionnées à la compétence dans course_target_skill_tasks."""
    link = fetch_one(
        "SELECT id FROM course_skills WHERE course_id=%s AND skill_id=%s LIMIT 1",
        (course_id, skill_id),
    )
    if not link:
        return
    link_id = link["id"]

    # Supprimer les anciennes liaisons pour cette compétence
    query(
        "DELETE FROM course_target_skill_tasks WHERE link_id=%s",
        (link_id,),
        commit=True,
    )

    ids = [int(t) for t in task_ids if t]
    if not ids:
        return
    ph   = ", ".join(["(%s,%s)"] * len(ids))
    vals: list = []
    for tid in ids:
        vals.extend([link_id, tid])
    query(
        f"INSERT INTO course_target_skill_tasks (link_id, task_id) VALUES {ph}",
        tuple(vals),
        commit=True,
    )


# =============================================================================
# ████████████████████████  _create_quiz_for_resource  ████████████████████████
#
# FIX BUG #3 — L'ancienne version ignorait le quiz si quiz_data était absent
# ou mal nommé. Les questions n'étaient jamais persistées.
# =============================================================================

def _create_quiz_for_resource(resource_id: int, course_id: int, quiz_data: dict):
    """
    Crée (ou remplace) le quiz associé à une ressource.
    Tous les INSERT sont commités immédiatement.
    """
    # Supprimer un quiz existant pour cette ressource (idempotent)
    existing = fetch_one(
        "SELECT id FROM quizzes WHERE resource_id=%s AND course_id=%s LIMIT 1",
        (resource_id, course_id),
    )
    if existing:
        query("DELETE FROM quizzes WHERE id=%s", (existing["id"],), commit=True)

    quiz_id = query(
        """
        INSERT INTO quizzes
          (resource_id, course_id, title, description, time_limit_minutes,
           max_attempts, min_score_percent, shuffle_questions, shuffle_options,
           show_feedback)
        VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
        """,
        (
            resource_id,
            course_id,
            quiz_data.get("title", "Quiz"),
            quiz_data.get("description", ""),
            quiz_data.get("time_limit_minutes"),
            quiz_data.get("max_attempts", 3),
            quiz_data.get("min_score_percent", 70),
            1 if quiz_data.get("shuffle_questions") else 0,
            1 if quiz_data.get("shuffle_options", True) else 0,
            1 if quiz_data.get("show_feedback", True) else 0,
        ),
        commit=True,
    )

    if not quiz_id:
        raise RuntimeError(f"Quiz INSERT failed for resource {resource_id}")

    for i, q in enumerate(quiz_data.get("questions", [])):
        q_id = query(
            """
            INSERT INTO quiz_questions
              (quiz_id, type, question, blank_text, correct_answer,
               explanation, points, time_limit, sort_order, pairs)
            VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
            """,
            (
                quiz_id,
                q.get("type", "qcm"),
                q.get("question", ""),
                q.get("blank_text"),
                q.get("correct_answer"),
                q.get("explanation"),
                q.get("points", 1),
                q.get("time_limit"),
                q.get("order", i),   # ← frontend envoie "order" pas "sort_order"
                json.dumps(q.get("pairs")) if q.get("pairs") else None,
            ),
            commit=True,
        )

        if not q_id:
            raise RuntimeError(f"QuizQuestion INSERT failed (quiz {quiz_id})")

        for j, opt in enumerate(q.get("options", [])):
            query(
                """
                INSERT INTO quiz_options
                  (question_id, text, is_correct, explanation, sort_order)
                VALUES (%s,%s,%s,%s,%s)
                """,
                (
                    q_id,
                    opt.get("text", ""),
                    1 if opt.get("is_correct") else 0,
                    opt.get("explanation"),
                    opt.get("sort_order", j),
                ),
                commit=True,
            )


ALLOWED_EXT = {"png", "jpg", "jpeg", "gif", "webp", "mp4", "pdf", "mp3", "wav"}


def _allowed_file(filename: str) -> bool:
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXT


# =============================================================================
# ████████████████████████████  DASHBOARD  ████████████████████████████████████
# =============================================================================

@trainer_bp.get("/dashboard")
@jwt_user_required
@role_required("TRAINER")
def dashboard():
    uid = _current_user_id()
    tid = _trainer_id(uid)

    stats = fetch_one(
        """
        SELECT
            COUNT(DISTINCT t.id)                                        AS total_trainings,
            COUNT(DISTINCT CASE WHEN t.status = 'in_progress'
                                 THEN t.id END)                         AS active_trainings,
            COUNT(DISTINCT CASE WHEN t.status = 'completed'
                                 THEN t.id END)                         AS completed_trainings,
            COUNT(DISTINCT et.employee_id)                              AS total_students,
            COALESCE(ROUND(AVG(et.progress), 1), 0)                    AS avg_progress,
            COALESCE(ROUND(AVG(ev.score), 1), 0)                       AS avg_score
        FROM trainings t
        LEFT JOIN employee_training et ON et.training_id = t.id
        LEFT JOIN evaluations ev       ON ev.training_id = t.id
        WHERE t.trainer_id = %s
        """,
        (tid,),
    )

    trainings = fetch_all(
        """
        SELECT
            t.id, t.title, t.description, t.status,
            t.start_date, t.end_date, t.created_at,
            COUNT(DISTINCT et.employee_id)                             AS enrolled,
            COUNT(DISTINCT CASE WHEN et.status = 'completed'
                                 THEN et.employee_id END)              AS completed,
            COALESCE(ROUND(AVG(et.progress), 0), 0)                   AS avg_progress,
            COALESCE(ROUND(AVG(ev.score), 1), 0)                      AS avg_score
        FROM trainings t
        LEFT JOIN employee_training et ON et.training_id = t.id
        LEFT JOIN evaluations ev       ON ev.training_id = t.id
        WHERE t.trainer_id = %s
        GROUP BY t.id
        ORDER BY t.id DESC
        """,
        (tid,),
    )

    return jsonify({"stats": stats, "trainings": trainings}), 200


# =============================================================================
# ████████████████████████████  STUDENTS  █████████████████████████████████████
# =============================================================================

@trainer_bp.get("/trainings/<int:training_id>/students")
@jwt_user_required
@role_required("TRAINER")
def training_students(training_id: int):
    uid = _current_user_id()
    tid = _trainer_id(uid)

    training = fetch_one(
        "SELECT id, title, status FROM trainings WHERE id = %s AND trainer_id = %s",
        (training_id, tid),
    )
    if not training:
        return jsonify({"error": "Training not found or access denied"}), 404

    students = fetch_all(
        """
        SELECT
            e.id                                                   AS employee_id,
            u.name, u.email,
            c.name                                                 AS company,
            j.title                                                AS job_title,
            et.progress, et.status,
            COALESCE(ev.score, NULL)                               AS latest_score,
            COALESCE(ev.comment, NULL)                             AS eval_comment,
            COALESCE(ev.date, NULL)                                AS eval_date,
            COUNT(DISTINCT eval_all.id)                            AS total_evaluations
        FROM employee_training et
        JOIN employees e   ON e.id  = et.employee_id
        JOIN users u       ON u.id  = e.user_id
        JOIN companies c   ON c.id  = e.company_id
        LEFT JOIN jobs j   ON j.id  = e.job_id
        LEFT JOIN evaluations ev ON ev.employee_id  = et.employee_id
                                AND ev.training_id  = et.training_id
                                AND ev.id = (
                                    SELECT MAX(id) FROM evaluations
                                    WHERE employee_id = et.employee_id
                                      AND training_id = et.training_id
                                )
        LEFT JOIN evaluations eval_all ON eval_all.employee_id = et.employee_id
                                       AND eval_all.training_id = et.training_id
        WHERE et.training_id = %s
        GROUP BY e.id, u.name, u.email, c.name, j.title,
                 et.progress, et.status, ev.score, ev.comment, ev.date
        ORDER BY et.progress DESC
        """,
        (training_id,),
    )

    summary = fetch_one(
        """
        SELECT
            COUNT(*)                                                AS total,
            COUNT(CASE WHEN et.status = 'completed'  THEN 1 END)  AS completed,
            COUNT(CASE WHEN et.status = 'in_progress' THEN 1 END) AS in_progress,
            COUNT(CASE WHEN et.status = 'not_started' THEN 1 END) AS not_started,
            COALESCE(ROUND(AVG(et.progress), 0), 0)               AS avg_progress,
            COALESCE(ROUND(AVG(ev.score), 1), 0)                  AS avg_score
        FROM employee_training et
        LEFT JOIN evaluations ev ON ev.employee_id = et.employee_id
                                 AND ev.training_id = et.training_id
        WHERE et.training_id = %s
        """,
        (training_id,),
    )

    return jsonify({"training": training, "students": students, "summary": summary}), 200


@trainer_bp.get("/students")
@jwt_user_required
@role_required("TRAINER")
def all_students():
    uid = _current_user_id()
    tid = _trainer_id(uid)

    students = fetch_all(
        """
        SELECT
            e.id                                                      AS employee_id,
            u.name, u.email,
            c.name                                                    AS company,
            j.title                                                   AS job_title,
            t.id                                                      AS training_id,
            t.title                                                   AS training_title,
            et.progress, et.status,
            COALESCE(latest_ev.score, NULL)                          AS latest_score,
            COALESCE(latest_ev.date, NULL)                           AS last_eval_date,
            COUNT(DISTINCT eval_all.id)                              AS total_evaluations,
            ROUND(AVG(eval_all.score), 1)                            AS avg_score
        FROM trainings t
        JOIN employee_training et ON et.training_id = t.id
        JOIN employees e          ON e.id  = et.employee_id
        JOIN users u              ON u.id  = e.user_id
        JOIN companies c          ON c.id  = e.company_id
        LEFT JOIN jobs j          ON j.id  = e.job_id
        LEFT JOIN evaluations latest_ev ON latest_ev.employee_id = et.employee_id
                                       AND latest_ev.training_id = et.training_id
                                       AND latest_ev.id = (
                                           SELECT MAX(id) FROM evaluations
                                           WHERE employee_id = et.employee_id
                                             AND training_id = et.training_id
                                       )
        LEFT JOIN evaluations eval_all ON eval_all.employee_id = et.employee_id
                                       AND eval_all.training_id = et.training_id
        WHERE t.trainer_id = %s
        GROUP BY e.id, u.name, u.email, c.name, j.title,
                 t.id, t.title, et.progress, et.status,
                 latest_ev.score, latest_ev.date
        ORDER BY et.progress DESC
        """,
        (tid,),
    )

    return jsonify({"students": students}), 200


# =============================================================================
# ████████████████████████████  PROGRESS  █████████████████████████████████████
# =============================================================================

@trainer_bp.patch("/trainings/<int:training_id>/students/<int:employee_id>/progress")
@jwt_user_required
@role_required("TRAINER")
def update_progress(training_id: int, employee_id: int):
    data = request.get_json() or {}
    progress = data.get("progress")
    if progress is None:
        return jsonify({"error": "progress required"}), 400

    progress = max(0, min(100, int(progress)))
    status = (
        "completed"   if progress >= 100
        else "in_progress" if progress > 0
        else "not_started"
    )

    query(
        """
        UPDATE employee_training
        SET progress = %s, status = %s
        WHERE training_id = %s AND employee_id = %s
        """,
        (progress, status, training_id, employee_id),
        commit=True,
    )
    return jsonify({"progress": progress, "status": status}), 200


# =============================================================================
# ████████████████████████████  EVALUATIONS  ██████████████████████████████████
# =============================================================================

@trainer_bp.get("/evaluations")
@jwt_user_required
@role_required("TRAINER")
def list_evaluations():
    uid = _current_user_id()
    tid = _trainer_id(uid)

    rows = fetch_all(
        """
        SELECT ev.id, ev.score, ev.comment, ev.date, ev.created_at,
               u.name  AS student_name,
               t.title AS training_title,
               t.id    AS training_id,
               e.id    AS employee_id
        FROM evaluations ev
        JOIN employees e ON e.id  = ev.employee_id
        JOIN users u     ON u.id  = e.user_id
        JOIN trainings t ON t.id  = ev.training_id
        WHERE ev.trainer_id = %s
        ORDER BY ev.id DESC
        """,
        (tid,),
    )
    return jsonify({"evaluations": rows}), 200


@trainer_bp.post("/evaluations")
@jwt_user_required
@role_required("TRAINER")
def create_evaluation():
    uid = _current_user_id()
    tid = _trainer_id(uid)
    data = request.get_json() or {}

    required = ["employee_id", "training_id", "score"]
    if any(data.get(k) is None for k in required):
        return jsonify({"error": f"Required fields: {required}"}), 400

    score = max(0, min(100, int(data["score"])))

    eval_id = query(
        """
        INSERT INTO evaluations (employee_id, training_id, trainer_id, score, comment, date)
        VALUES (%s, %s, %s, %s, %s, CURDATE())
        ON DUPLICATE KEY UPDATE
            score   = VALUES(score),
            comment = VALUES(comment),
            date    = VALUES(date)
        """,
        (data["employee_id"], data["training_id"], tid, score, data.get("comment")),
        commit=True,
    )

    query(
        """
        UPDATE employee_training
        SET status   = CASE WHEN %s >= 80 THEN 'completed' ELSE status END,
            progress = CASE WHEN %s >= 80 THEN 100           ELSE progress END
        WHERE employee_id = %s AND training_id = %s
        """,
        (score, score, data["employee_id"], data["training_id"]),
        commit=True,
    )

    return jsonify({"message": "Evaluation saved", "id": eval_id}), 201


@trainer_bp.put("/evaluations/<int:evaluation_id>")
@jwt_user_required
@role_required("TRAINER")
def update_evaluation(evaluation_id: int):
    data = request.get_json() or {}
    query(
        "UPDATE evaluations SET score = COALESCE(%s, score), comment = COALESCE(%s, comment) WHERE id = %s",
        (data.get("score"), data.get("comment"), evaluation_id),
        commit=True,
    )
    return jsonify({"message": "Evaluation updated"}), 200


@trainer_bp.delete("/evaluations/<int:evaluation_id>")
@jwt_user_required
@role_required("TRAINER")
def delete_evaluation(evaluation_id: int):
    query("DELETE FROM evaluations WHERE id = %s", (evaluation_id,), commit=True)
    return jsonify({"message": "Deleted"}), 200


# =============================================================================
# ████████████████████████████  SKILLS  ███████████████████████████████████████
# =============================================================================

@trainer_bp.get("/skills")
@jwt_user_required
@role_required("TRAINER")
def list_skills():
    skills = query(
        "SELECT id, name, category, type, description FROM skills ORDER BY category, name",
    )
    if not skills:
        return jsonify({"skills": []})

    skill_ids    = [s["id"] for s in skills]
    placeholders = ",".join(["%s"] * len(skill_ids))
    tasks = query(
        f"SELECT * FROM skill_tasks WHERE skill_id IN ({placeholders}) ORDER BY skill_id, level, sort_order",
        tuple(skill_ids),
    )

    tasks_by_skill: dict[int, dict] = {}
    for t in tasks:
        sid = t["skill_id"]
        lvl = t["level"]
        tasks_by_skill.setdefault(sid, {}).setdefault(lvl, []).append(t)

    for sk in skills:
        level_map  = tasks_by_skill.get(sk["id"], {})
        sk["tasks"] = [level_map.get(lvl, []) for lvl in range(1, 6)]

    return jsonify({"skills": skills})


# =============================================================================
# ████████████████████████████  COURSES  ██████████████████████████████████████
# =============================================================================

@trainer_bp.route("/courses", methods=["GET"])
@jwt_user_required
@role_required("TRAINER")
def list_courses():
    uid = _current_user_id()
    tid = _trainer_id(uid)

    status_filter = request.args.get("status")
    search        = request.args.get("search", "").strip()
    page          = max(1, int(request.args.get("page", 1)))
    per_page      = min(50, max(1, int(request.args.get("per_page", 20))))
    offset        = (page - 1) * per_page

    base_sql = """
        SELECT
            c.id, c.trainer_id, c.title, c.description, c.status,
            c.format, c.level, c.estimated_hours, c.max_participants,
            c.is_confidential, c.tags, c.cover_image_url, c.version,
            c.published_at, c.created_at, c.updated_at,
            COUNT(DISTINCT cm.id)              AS modules_count,
            COUNT(DISTINCT cr.id)              AS resources_count,
            COUNT(DISTINCT ce.id)              AS enrolled_count,
            COALESCE(ROUND(AVG(ce.progress_percent)), 0) AS completion_rate,
            COALESCE(ROUND(AVG(ce.final_score), 1), 0)  AS avg_score
        FROM courses c
        LEFT JOIN course_modules    cm ON cm.course_id  = c.id
        LEFT JOIN course_resources  cr ON cr.course_id  = c.id
        LEFT JOIN course_enrollments ce ON ce.course_id = c.id
        WHERE c.trainer_id = %s
    """
    params: list[Any] = [tid]

    if status_filter and status_filter != "all":
        base_sql += " AND c.status = %s"
        params.append(status_filter)

    if search:
        base_sql += " AND (c.title LIKE %s OR c.description LIKE %s)"
        like = f"%{search}%"
        params.extend([like, like])

    base_sql += " GROUP BY c.id ORDER BY c.updated_at DESC LIMIT %s OFFSET %s"
    params.extend([per_page, offset])

    rows = query(base_sql, tuple(params))

    if rows:
        course_ids   = [r["id"] for r in rows]
        placeholders = ",".join(["%s"] * len(course_ids))
        skills_rows  = query(
            f"""
            SELECT cs.course_id, s.id AS skill_id, s.name AS skill_name, cs.target_level
            FROM course_skills cs
            JOIN skills s ON s.id = cs.skill_id
            WHERE cs.course_id IN ({placeholders})
            """,
            tuple(course_ids),
        )
        skills_map: dict[int, list] = {}
        for sk in skills_rows:
            skills_map.setdefault(sk["course_id"], []).append({
                "skill_id":     sk["skill_id"],
                "skill_name":   sk["skill_name"],
                "target_level": sk["target_level"],
            })

        for r in rows:
            r["tags"]          = _json_parse(r.get("tags"))
            r["target_skills"] = skills_map.get(r["id"], [])
            _serialize_dates(r)

    count_sql    = "SELECT COUNT(DISTINCT c.id) AS total FROM courses c WHERE c.trainer_id = %s"
    count_params: list[Any] = [tid]
    if status_filter and status_filter != "all":
        count_sql += " AND c.status = %s"
        count_params.append(status_filter)
    if search:
        count_sql += " AND (c.title LIKE %s OR c.description LIKE %s)"
        like = f"%{search}%"
        count_params.extend([like, like])

    total = query(count_sql, tuple(count_params), fetchone=True)["total"]

    return jsonify({
        "courses": rows,
        "pagination": {
            "page":     page,
            "per_page": per_page,
            "total":    total,
            "pages":    (total + per_page - 1) // per_page,
        },
    })


@trainer_bp.route("/courses", methods=["POST"])
@jwt_user_required
@role_required("TRAINER")
def create_course():
    """
    Crée une nouvelle formation avec ses modules, ressources et compétences.
    Tous les INSERT sont commités — les données persistent réellement.
    """
    uid = _current_user_id()
    tid = _trainer_id(uid)

    data = request.get_json(force=True) or {}

    title             = (data.get("title") or "").strip() or "Formation sans titre"
    description       = data.get("description", "")
    objectives        = data.get("objectives", "")
    expected_outcomes = data.get("expected_outcomes", "")
    prerequisites     = data.get("prerequisites", "")
    target_audience   = data.get("target_audience", "")
    format_           = data.get("format", "hybride")
    level             = data.get("level", "intermediaire")
    estimated_hours   = int(data.get("estimated_hours") or 8)
    max_participants  = int(data.get("max_participants") or 20)
    tags              = json.dumps(data.get("tags", []))
    status            = data.get("status", "draft")
    is_confidential   = 1 if data.get("is_confidential") else 0
    modules_data      = data.get("modules", [])
    target_skills     = data.get("target_skills", [])

    course_id = query(
        """
        INSERT INTO courses
          (trainer_id, title, description, objectives, expected_outcomes,
           prerequisites, target_audience, format, level,
           estimated_hours, max_participants, tags, status, is_confidential)
        VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
        """,
        (
            tid, title, description, objectives, expected_outcomes,
            prerequisites, target_audience, format_, level,
            estimated_hours, max_participants, tags, status, is_confidential,
        ),
        commit=True,
    )

    if not course_id:
        return jsonify({"error": "Erreur lors de la création de la formation"}), 500

    _save_modules(course_id, modules_data)
    _save_course_skills(course_id, target_skills)
    log_activity("create_course", f"course:{course_id}")

    return jsonify({"id": course_id, "message": "Formation créée avec succès"}), 201


@trainer_bp.route("/courses/<int:course_id>", methods=["GET"])
@jwt_user_required
@role_required("TRAINER")
def get_course(course_id: int):
    """Retourne une formation complète (modules + ressources + quizzes + compétences)."""
    uid = _current_user_id()
    tid = _trainer_id(uid)

    course = query(
        "SELECT * FROM courses WHERE id = %s AND trainer_id = %s LIMIT 1",
        (course_id, tid),
        fetchone=True,
    )
    if not course:
        return jsonify({"error": "Formation introuvable"}), 404

    _serialize_dates(course)
    course["tags"] = _json_parse(course.get("tags"))

    # ── Modules + ressources + quiz ──────────────────────────────────────────
    modules = query(
        "SELECT * FROM course_modules WHERE course_id = %s ORDER BY sort_order",
        (course_id,),
    )
    for mod in modules:
        _serialize_dates(mod)
        resources = query(
            "SELECT * FROM course_resources WHERE module_id = %s ORDER BY sort_order",
            (mod["id"],),
        )
        for res in resources:
            _serialize_dates(res)
            # Charger le quiz associé si la ressource est de type quiz
            if res.get("type") == "quiz":
                quiz = fetch_one(
                    "SELECT * FROM quizzes WHERE resource_id=%s LIMIT 1",
                    (res["id"],),
                )
                if quiz:
                    _serialize_dates(quiz)
                    questions = fetch_all(
                        "SELECT * FROM quiz_questions WHERE quiz_id=%s ORDER BY sort_order",
                        (quiz["id"],),
                    )
                    for q in questions:
                        _serialize_dates(q)
                        q["pairs"]   = _json_parse(q.get("pairs"))
                        q["options"] = fetch_all(
                            "SELECT * FROM quiz_options WHERE question_id=%s ORDER BY sort_order",
                            (q["id"],),
                        )
                    quiz["questions"] = questions
                    res["quiz_data"] = quiz
        mod["resources"] = resources

    course["modules"] = modules

    # ── Compétences ciblées ──────────────────────────────────────────────────
    skills = query(
        """
        SELECT cs.skill_id, s.name AS skill_name, cs.target_level,
               s.category, s.type
        FROM course_skills cs
        JOIN skills s ON s.id = cs.skill_id
        WHERE cs.course_id = %s
        """,
        (course_id,),
    )
    course["target_skills"] = skills

    # ── Stats inscriptions ───────────────────────────────────────────────────
    stats = query(
        """
        SELECT
            COUNT(*)                           AS enrolled_count,
            ROUND(AVG(progress_percent))       AS avg_progress,
            ROUND(AVG(final_score), 1)         AS avg_score,
            SUM(status = 'completed')          AS completed_count
        FROM course_enrollments
        WHERE course_id = %s
        """,
        (course_id,),
        fetchone=True,
    )
    course["stats"] = stats

    return jsonify({"course": course})


@trainer_bp.route("/courses/<int:course_id>", methods=["PUT"])
@jwt_user_required
@role_required("TRAINER")
def update_course(course_id: int):
    """
    Met à jour une formation existante.
    Remplace intégralement les modules, ressources et compétences.
    Tous les writes sont commités → les données persistent.
    """
    uid = _current_user_id()
    tid = _trainer_id(uid)

    existing = query(
        "SELECT id, status FROM courses WHERE id = %s AND trainer_id = %s LIMIT 1",
        (course_id, tid),
        fetchone=True,
    )
    if not existing:
        return jsonify({"error": "Formation introuvable"}), 404

    data = request.get_json(force=True) or {}

    title             = (data.get("title") or "").strip() or "Formation sans titre"
    description       = data.get("description", "")
    objectives        = data.get("objectives", "")
    expected_outcomes = data.get("expected_outcomes", "")
    prerequisites     = data.get("prerequisites", "")
    target_audience   = data.get("target_audience", "")
    format_           = data.get("format", "hybride")
    level             = data.get("level", "intermediaire")
    estimated_hours   = int(data.get("estimated_hours") or 8)
    max_participants  = int(data.get("max_participants") or 20)
    tags              = json.dumps(data.get("tags", []))
    status            = data.get("status", existing["status"])
    is_confidential   = 1 if data.get("is_confidential") else 0
    modules_data      = data.get("modules", [])
    target_skills     = data.get("target_skills", [])

    query(
        """
        UPDATE courses SET
            title=%s, description=%s, objectives=%s, expected_outcomes=%s,
            prerequisites=%s, target_audience=%s, format=%s, level=%s,
            estimated_hours=%s, max_participants=%s, tags=%s,
            status=%s, is_confidential=%s, updated_at=NOW()
        WHERE id=%s AND trainer_id=%s
        """,
        (
            title, description, objectives, expected_outcomes,
            prerequisites, target_audience, format_, level,
            estimated_hours, max_participants, tags,
            status, is_confidential, course_id, tid,
        ),
        commit=True,
    )

    # Supprimer puis recréer modules + ressources + quizzes
    _delete_modules(course_id)     # ← FIX BUG #2 : commit inclus
    _save_modules(course_id, modules_data)  # ← FIX BUG #1 : commit inclus

    # Supprimer puis recréer compétences
    query(
        "DELETE FROM course_skills WHERE course_id = %s",
        (course_id,),
        commit=True,
    )
    _save_course_skills(course_id, target_skills)  # ← FIX BUG #4

    log_activity("update_course", f"course:{course_id}")
    return jsonify({"message": "Formation mise à jour"})


@trainer_bp.route("/courses/<int:course_id>/status", methods=["PATCH"])
@jwt_user_required
@role_required("TRAINER")
def patch_course_status(course_id: int):
    uid = _current_user_id()
    tid = _trainer_id(uid)

    data       = request.get_json(force=True) or {}
    new_status = data.get("status")
    if new_status not in ("draft", "review", "published", "archived"):
        return jsonify({"error": "Statut invalide"}), 400

    existing = query(
        "SELECT id FROM courses WHERE id = %s AND trainer_id = %s LIMIT 1",
        (course_id, tid), fetchone=True,
    )
    if not existing:
        return jsonify({"error": "Formation introuvable"}), 404

    query(
        "UPDATE courses SET status=%s, updated_at=NOW() WHERE id=%s",
        (new_status, course_id), commit=True,
    )
    log_activity("patch_status", f"course:{course_id}→{new_status}")
    return jsonify({"message": f"Statut mis à jour : {new_status}"})


@trainer_bp.route("/courses/<int:course_id>", methods=["DELETE"])
@jwt_user_required
@role_required("TRAINER")
def delete_course(course_id: int):
    uid = _current_user_id()
    tid = _trainer_id(uid)

    existing = query(
        "SELECT id, title FROM courses WHERE id = %s AND trainer_id = %s LIMIT 1",
        (course_id, tid), fetchone=True,
    )
    if not existing:
        return jsonify({"error": "Formation introuvable"}), 404

    query("DELETE FROM courses WHERE id = %s", (course_id,), commit=True)
    log_activity("delete_course", f"course:{course_id}:{existing['title']}")
    return jsonify({"message": "Formation supprimée"})


@trainer_bp.route("/courses/<int:course_id>/duplicate", methods=["POST"])
@jwt_user_required
@role_required("TRAINER")
def duplicate_course(course_id: int):
    uid = _current_user_id()
    tid = _trainer_id(uid)

    original = query(
        "SELECT * FROM courses WHERE id = %s AND trainer_id = %s LIMIT 1",
        (course_id, tid), fetchone=True,
    )
    if not original:
        return jsonify({"error": "Formation introuvable"}), 404

    new_title = f"Copie — {original['title']}"
    new_id = query(
        """
        INSERT INTO courses
          (trainer_id, title, description, objectives, expected_outcomes,
           prerequisites, target_audience, format, level,
           estimated_hours, max_participants, tags, status, is_confidential)
        VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,'draft',0)
        """,
        (
            tid, new_title, original["description"], original["objectives"],
            original["expected_outcomes"], original["prerequisites"],
            original["target_audience"], original["format"], original["level"],
            original["estimated_hours"], original["max_participants"], original["tags"],
        ),
        commit=True,
    )

    modules = query(
        "SELECT * FROM course_modules WHERE course_id = %s ORDER BY sort_order",
        (course_id,),
    )
    for mod in modules:
        new_mod_id = query(
            """
            INSERT INTO course_modules
              (course_id, title, description, objectives, sort_order,
               duration_minutes, is_mandatory)
            VALUES (%s,%s,%s,%s,%s,%s,%s)
            """,
            (new_id, mod["title"], mod["description"], mod["objectives"],
             mod["sort_order"], mod["duration_minutes"], mod["is_mandatory"]),
            commit=True,
        )
        resources = query(
            "SELECT * FROM course_resources WHERE module_id = %s ORDER BY sort_order",
            (mod["id"],),
        )
        for res in resources:
            new_res_id = query(
                """
                INSERT INTO course_resources
                  (module_id, course_id, title, type, url, content, description,
                   duration_minutes, sort_order, is_mandatory)
                VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                """,
                (new_mod_id, new_id, res["title"], res["type"], res["url"],
                 res["content"], res["description"], res["duration_minutes"],
                 res["sort_order"], res["is_mandatory"]),
                commit=True,
            )
            # Dupliquer le quiz si présent
            if res.get("type") == "quiz":
                orig_quiz = fetch_one(
                    "SELECT * FROM quizzes WHERE resource_id=%s LIMIT 1",
                    (res["id"],),
                )
                if orig_quiz:
                    orig_questions = fetch_all(
                        "SELECT * FROM quiz_questions WHERE quiz_id=%s ORDER BY sort_order",
                        (orig_quiz["id"],),
                    )
                    for q in orig_questions:
                        q["options"] = fetch_all(
                            "SELECT * FROM quiz_options WHERE question_id=%s ORDER BY sort_order",
                            (q["id"],),
                        )
                    orig_quiz["questions"] = orig_questions
                    _create_quiz_for_resource(new_res_id, new_id, orig_quiz)

    orig_skills = query(
        "SELECT skill_id, target_level FROM course_skills WHERE course_id = %s",
        (course_id,),
    )
    for sk in orig_skills:
        query(
            "INSERT INTO course_skills (course_id, skill_id, target_level) VALUES (%s,%s,%s)",
            (new_id, sk["skill_id"], sk["target_level"]), commit=True,
        )

    log_activity("duplicate_course", f"from:{course_id}→new:{new_id}")
    return jsonify({"id": new_id, "message": "Formation dupliquée"}), 201


# =============================================================================
# ████████████████████████  MODULES & RESSOURCES  █████████████████████████████
# =============================================================================

@trainer_bp.route("/courses/<int:course_id>/modules", methods=["GET"])
@jwt_user_required
@role_required("TRAINER")
def list_modules(course_id: int):
    _assert_owner(course_id)
    modules = query(
        "SELECT * FROM course_modules WHERE course_id = %s ORDER BY sort_order",
        (course_id,),
    )
    for mod in modules:
        _serialize_dates(mod)
        resources = query(
            "SELECT * FROM course_resources WHERE module_id = %s ORDER BY sort_order",
            (mod["id"],),
        )
        for r in resources:
            _serialize_dates(r)
        mod["resources"] = resources
    return jsonify({"modules": modules})


@trainer_bp.route("/courses/<int:course_id>/modules", methods=["POST"])
@jwt_user_required
@role_required("TRAINER")
def add_module(course_id: int):
    _assert_owner(course_id)
    data     = request.get_json(force=True) or {}
    max_order = query(
        "SELECT COALESCE(MAX(sort_order)+1,0) AS o FROM course_modules WHERE course_id=%s",
        (course_id,), fetchone=True,
    )["o"]
    mod_id = query(
        """
        INSERT INTO course_modules
          (course_id, title, description, objectives, sort_order, duration_minutes, is_mandatory)
        VALUES (%s,%s,%s,%s,%s,%s,%s)
        """,
        (
            course_id,
            data.get("title", "Nouveau module"),
            data.get("description", ""),
            data.get("objectives", ""),
            data.get("sort_order", max_order),
            data.get("duration_minutes"),
            1 if data.get("is_mandatory", True) else 0,
        ),
        commit=True,
    )
    return jsonify({"id": mod_id, "message": "Module créé"}), 201


@trainer_bp.route("/courses/<int:course_id>/modules/<int:module_id>", methods=["PUT"])
@jwt_user_required
@role_required("TRAINER")
def update_module(course_id: int, module_id: int):
    _assert_owner(course_id)
    data = request.get_json(force=True) or {}
    query(
        """
        UPDATE course_modules SET
            title=%s, description=%s, objectives=%s,
            sort_order=%s, duration_minutes=%s, is_mandatory=%s
        WHERE id=%s AND course_id=%s
        """,
        (
            data.get("title"), data.get("description"), data.get("objectives"),
            data.get("sort_order", 0), data.get("duration_minutes"),
            1 if data.get("is_mandatory", True) else 0,
            module_id, course_id,
        ),
        commit=True,
    )
    return jsonify({"message": "Module mis à jour"})


@trainer_bp.route("/courses/<int:course_id>/modules/<int:module_id>", methods=["DELETE"])
@jwt_user_required
@role_required("TRAINER")
def delete_module(course_id: int, module_id: int):
    _assert_owner(course_id)
    query(
        "DELETE FROM course_modules WHERE id=%s AND course_id=%s",
        (module_id, course_id), commit=True,
    )
    return jsonify({"message": "Module supprimé"})


@trainer_bp.route(
    "/courses/<int:course_id>/modules/<int:module_id>/resources",
    methods=["POST"],
)
@jwt_user_required
@role_required("TRAINER")
def add_resource(course_id: int, module_id: int):
    _assert_owner(course_id)
    data      = request.get_json(force=True) or {}
    max_order = query(
        "SELECT COALESCE(MAX(sort_order)+1,0) AS o FROM course_resources WHERE module_id=%s",
        (module_id,), fetchone=True,
    )["o"]
    res_id = query(
        """
        INSERT INTO course_resources
          (module_id, course_id, title, type, url, content, description,
           duration_minutes, sort_order, is_mandatory)
        VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
        """,
        (
            module_id, course_id,
            data.get("title", "Nouvelle ressource"),
            data.get("type", "text"),
            data.get("url", ""),
            data.get("content"),
            data.get("description"),
            data.get("duration_minutes"),
            data.get("sort_order", max_order),
            1 if data.get("is_mandatory", True) else 0,
        ),
        commit=True,
    )
    return jsonify({"id": res_id, "message": "Ressource créée"}), 201


@trainer_bp.route(
    "/courses/<int:course_id>/modules/<int:module_id>/resources/<int:resource_id>",
    methods=["PUT"],
)
@jwt_user_required
@role_required("TRAINER")
def update_resource(course_id: int, module_id: int, resource_id: int):
    _assert_owner(course_id)
    data = request.get_json(force=True) or {}

    content = data.get("content")
    if isinstance(content, (dict, list)):
        content = json.dumps(content, ensure_ascii=False)

    query(
        """
        UPDATE course_resources SET
            title=%s, type=%s, url=%s, content=%s, description=%s,
            duration_minutes=%s, sort_order=%s, is_mandatory=%s
        WHERE id=%s AND module_id=%s AND course_id=%s
        """,
        (
            data.get("title"), data.get("type"),
            data.get("url") or data.get("file_url", ""),
            content, data.get("description"),
            data.get("duration_minutes"), data.get("sort_order", 0),
            1 if data.get("is_mandatory", True) else 0,
            resource_id, module_id, course_id,
        ),
        commit=True,
    )
    return jsonify({"message": "Ressource mise à jour"})


@trainer_bp.route(
    "/courses/<int:course_id>/modules/<int:module_id>/resources/<int:resource_id>",
    methods=["DELETE"],
)
@jwt_user_required
@role_required("TRAINER")
def delete_resource(course_id: int, module_id: int, resource_id: int):
    _assert_owner(course_id)
    query(
        "DELETE FROM course_resources WHERE id=%s AND module_id=%s AND course_id=%s",
        (resource_id, module_id, course_id), commit=True,
    )
    return jsonify({"message": "Ressource supprimée"})


@trainer_bp.route("/courses/<int:course_id>/modules/reorder", methods=["POST"])
@jwt_user_required
@role_required("TRAINER")
def reorder_modules(course_id: int):
    _assert_owner(course_id)
    items = (request.get_json(force=True) or {}).get("order", [])
    for item in items:
        query(
            "UPDATE course_modules SET sort_order=%s WHERE id=%s AND course_id=%s",
            (item["sort_order"], item["id"], course_id), commit=True,
        )
    return jsonify({"message": "Ordre mis à jour"})


# =============================================================================
# ████████████████████████████  QUIZ  █████████████████████████████████████████
# =============================================================================

@trainer_bp.route(
    "/courses/<int:course_id>/resources/<int:resource_id>/quiz",
    methods=["GET"],
)
@jwt_user_required
@role_required("TRAINER")
def get_quiz(course_id: int, resource_id: int):
    _assert_owner(course_id)
    quiz = query(
        "SELECT * FROM quizzes WHERE resource_id=%s AND course_id=%s LIMIT 1",
        (resource_id, course_id), fetchone=True,
    )
    if not quiz:
        return jsonify({"quiz": None})

    _serialize_dates(quiz)
    questions = query(
        "SELECT * FROM quiz_questions WHERE quiz_id=%s ORDER BY sort_order",
        (quiz["id"],),
    )
    for q in questions:
        _serialize_dates(q)
        q["pairs"]   = _json_parse(q.get("pairs"))
        q["options"] = query(
            "SELECT * FROM quiz_options WHERE question_id=%s ORDER BY sort_order",
            (q["id"],),
        )
    quiz["questions"] = questions
    return jsonify({"quiz": quiz})


@trainer_bp.route(
    "/courses/<int:course_id>/resources/<int:resource_id>/quiz",
    methods=["POST"],
)
@jwt_user_required
@role_required("TRAINER")
def create_or_replace_quiz(course_id: int, resource_id: int):
    """
    Crée ou remplace le quiz d'une ressource.
    Appelé directement par QuizBuilder.tsx → onSave(quiz).
    """
    _assert_owner(course_id)
    data = request.get_json(force=True) or {}

    _create_quiz_for_resource(resource_id, course_id, data)

    quiz = fetch_one(
        "SELECT id FROM quizzes WHERE resource_id=%s AND course_id=%s LIMIT 1",
        (resource_id, course_id),
    )
    quiz_id = quiz["id"] if quiz else None

    log_activity("save_quiz", f"quiz:{quiz_id}:resource:{resource_id}")
    return jsonify({"id": quiz_id, "message": "Quiz sauvegardé"}), 201


@trainer_bp.route("/quizzes/<int:quiz_id>/stats", methods=["GET"])
@jwt_user_required
@role_required("TRAINER")
def quiz_stats(quiz_id: int):
    stats = query(
        """
        SELECT
            COUNT(*)                          AS total_attempts,
            COUNT(DISTINCT employee_id)       AS unique_learners,
            ROUND(AVG(score),1)               AS avg_score,
            SUM(passed=1)                     AS passed_count,
            SUM(passed=0)                     AS failed_count,
            ROUND(AVG(time_taken_sec))        AS avg_time_sec
        FROM quiz_attempts WHERE quiz_id=%s
        """,
        (quiz_id,), fetchone=True,
    )
    return jsonify({"stats": stats})


# =============================================================================
# ████████████████  COMPÉTENCES PAR FORMATION  ████████████████████████████████
# =============================================================================

@trainer_bp.route("/courses/<int:course_id>/skills", methods=["GET"])
@jwt_user_required
@role_required("TRAINER")
def get_course_skills(course_id: int):
    _assert_owner(course_id)
    rows = query(
        """
        SELECT cs.id, cs.skill_id, s.name AS skill_name,
               s.category, s.type, cs.target_level
        FROM course_skills cs
        JOIN skills s ON s.id = cs.skill_id
        WHERE cs.course_id=%s
        """,
        (course_id,),
    )
    return jsonify({"skills": rows})


@trainer_bp.route("/courses/<int:course_id>/skills", methods=["POST"])
@jwt_user_required
@role_required("TRAINER")
def add_course_skill(course_id: int):
    _assert_owner(course_id)
    data         = request.get_json(force=True) or {}
    skill_id     = data.get("skill_id")
    target_level = int(data.get("target_level", 3))

    existing = query(
        "SELECT id FROM course_skills WHERE course_id=%s AND skill_id=%s LIMIT 1",
        (course_id, skill_id), fetchone=True,
    )
    if existing:
        query(
            "UPDATE course_skills SET target_level=%s WHERE id=%s",
            (target_level, existing["id"]), commit=True,
        )
        return jsonify({"message": "Niveau cible mis à jour"})

    query(
        "INSERT INTO course_skills (course_id, skill_id, target_level) VALUES (%s,%s,%s)",
        (course_id, skill_id, target_level), commit=True,
    )
    return jsonify({"message": "Compétence ajoutée"}), 201


@trainer_bp.route("/courses/<int:course_id>/skills/<int:skill_id>", methods=["DELETE"])
@jwt_user_required
@role_required("TRAINER")
def remove_course_skill(course_id: int, skill_id: int):
    _assert_owner(course_id)
    query(
        "DELETE FROM course_skills WHERE course_id=%s AND skill_id=%s",
        (course_id, skill_id), commit=True,
    )
    return jsonify({"message": "Compétence retirée"})


# =============================================================================
# ████████████████████████  INSCRIPTIONS  █████████████████████████████████████
# =============================================================================

@trainer_bp.route("/courses/<int:course_id>/enrollments", methods=["GET"])
@jwt_user_required
@role_required("TRAINER")
def list_enrollments(course_id: int):
    _assert_owner(course_id)
    rows = query(
        """
        SELECT
            ce.id, ce.employee_id, ce.status, ce.progress_percent,
            ce.final_score, ce.completed_at, ce.employee_rating,
            ce.last_accessed_at,
            u.name AS employee_name, u.email AS employee_email
        FROM course_enrollments ce
        JOIN employees e ON e.id = ce.employee_id
        JOIN users u     ON u.id = e.user_id
        WHERE ce.course_id=%s
        ORDER BY ce.created_at DESC
        """,
        (course_id,),
    )
    for r in rows:
        _serialize_dates(r)
    return jsonify({"enrollments": rows})


@trainer_bp.route("/enrollments/<int:enrollment_id>", methods=["PATCH"])
@jwt_user_required
@role_required("TRAINER")
def patch_enrollment(enrollment_id: int):
    data = request.get_json(force=True) or {}
    fields, params = [], []
    if "final_score" in data:
        fields.append("final_score=%s"); params.append(data["final_score"])
    if "status" in data:
        fields.append("status=%s"); params.append(data["status"])
    if not fields:
        return jsonify({"error": "Aucun champ à mettre à jour"}), 400
    params.append(enrollment_id)
    query(
        f"UPDATE course_enrollments SET {', '.join(fields)} WHERE id=%s",
        tuple(params), commit=True,
    )
    return jsonify({"message": "Inscription mise à jour"})


# =============================================================================
# ████████████████████████  DASHBOARD / KPI  ██████████████████████████████████
# =============================================================================

@trainer_bp.route("/courses/dashboard", methods=["GET"])
@jwt_user_required
@role_required("TRAINER")
def trainer_courses_dashboard():
    uid = _current_user_id()
    tid = _trainer_id(uid)

    kpis = query(
        """
        SELECT
            COUNT(DISTINCT c.id)                                        AS total_courses,
            SUM(c.status='draft')                                       AS drafts,
            SUM(c.status='published')                                   AS published,
            SUM(c.status='review')                                      AS in_review,
            SUM(c.status='archived')                                    AS archived,
            COUNT(DISTINCT ce.id)                                       AS total_enrollments,
            ROUND(AVG(ce.progress_percent))                             AS avg_progress,
            ROUND(AVG(ce.final_score),1)                                AS avg_score,
            SUM(ce.status='completed')                                  AS completed_enrollments
        FROM courses c
        LEFT JOIN course_enrollments ce ON ce.course_id = c.id
        WHERE c.trainer_id=%s
        """,
        (tid,), fetchone=True,
    )

    recent = query(
        """
        SELECT id, title, status, updated_at,
               (SELECT COUNT(*) FROM course_enrollments WHERE course_id=c.id) AS enrolled_count
        FROM courses c
        WHERE trainer_id=%s
        ORDER BY updated_at DESC LIMIT 5
        """,
        (tid,),
    )
    for r in recent:
        _serialize_dates(r)

    return jsonify({"kpis": kpis, "recent_courses": recent})


@trainer_bp.route("/courses/<int:course_id>/analytics", methods=["GET"])
@jwt_user_required
@role_required("TRAINER")
def course_analytics(course_id: int):
    _assert_owner(course_id)

    enrollment_stats = query(
        """
        SELECT status,
               COUNT(*) AS count,
               ROUND(AVG(progress_percent)) AS avg_progress,
               ROUND(AVG(final_score),1) AS avg_score
        FROM course_enrollments
        WHERE course_id=%s
        GROUP BY status
        """,
        (course_id,),
    )

    resource_progress = query(
        """
        SELECT
            cr.id, cr.title, cr.type,
            COUNT(DISTINCT crp.employee_id)  AS views,
            SUM(crp.status='completed')      AS completions,
            ROUND(AVG(crp.progress_percent)) AS avg_pct,
            ROUND(AVG(crp.time_spent_sec)/60) AS avg_min
        FROM course_resources cr
        LEFT JOIN course_resource_progress crp ON crp.resource_id = cr.id
        WHERE cr.course_id=%s
        GROUP BY cr.id
        ORDER BY cr.sort_order
        """,
        (course_id,),
    )

    quiz_stats_rows = query(
        """
        SELECT
            q.id AS quiz_id, q.title,
            COUNT(qa.id)           AS attempts,
            ROUND(AVG(qa.score),1) AS avg_score,
            SUM(qa.passed=1)       AS passed,
            q.min_score_percent
        FROM quizzes q
        LEFT JOIN quiz_attempts qa ON qa.quiz_id = q.id
        WHERE q.course_id=%s
        GROUP BY q.id
        """,
        (course_id,),
    )

    return jsonify({
        "enrollment_stats":   enrollment_stats,
        "resource_progress":  resource_progress,
        "quiz_stats":         quiz_stats_rows,
    })


# =============================================================================
# ████████████████████████████  VERSIONS  █████████████████████████████████████
# =============================================================================

@trainer_bp.route("/courses/<int:course_id>/versions", methods=["GET"])
@jwt_user_required
@role_required("TRAINER")
def list_versions(course_id: int):
    _assert_owner(course_id)
    versions = query(
        """
        SELECT cv.id, cv.version, cv.change_note, cv.created_at,
               u.name AS changed_by_name
        FROM course_versions cv
        JOIN users u ON u.id = cv.changed_by
        WHERE cv.course_id=%s
        ORDER BY cv.version DESC
        """,
        (course_id,),
    )
    for v in versions:
        _serialize_dates(v)
    return jsonify({"versions": versions})


@trainer_bp.route("/courses/<int:course_id>/versions", methods=["POST"])
@jwt_user_required
@role_required("TRAINER")
def save_version(course_id: int):
    _assert_owner(course_id)
    uid = _current_user_id()

    course = query(
        "SELECT * FROM courses WHERE id=%s LIMIT 1",
        (course_id,), fetchone=True,
    )
    if not course:
        return jsonify({"error": "Formation introuvable"}), 404

    note = (request.get_json(force=True) or {}).get("change_note", "Sauvegarde manuelle")

    for k, v in course.items():
        if isinstance(v, (datetime, date)):
            course[k] = v.isoformat()

    query(
        """
        INSERT INTO course_versions (course_id, version, snapshot, changed_by, change_note)
        VALUES (%s,%s,%s,%s,%s)
        """,
        (course_id, course["version"], json.dumps(course, ensure_ascii=False), uid, note),
        commit=True,
    )
    return jsonify({"message": "Version sauvegardée"}), 201


# =============================================================================
# ████████████████████████  UPLOAD MEDIA  █████████████████████████████████████
# =============================================================================

@trainer_bp.route("/courses/<int:course_id>/cover", methods=["POST"])
@jwt_user_required
@role_required("TRAINER")
def upload_cover(course_id: int):
    _assert_owner(course_id)
    if "file" not in request.files:
        return jsonify({"error": "Aucun fichier fourni"}), 400

    f = request.files["file"]
    if not f.filename or not _allowed_file(f.filename):
        return jsonify({"error": "Type de fichier non autorisé"}), 400

    ext      = f.filename.rsplit(".", 1)[1].lower()
    filename = secure_filename(f"{uuid.uuid4().hex}.{ext}")
    upload_dir = current_app.config.get("UPLOAD_FOLDER", "uploads/covers")
    os.makedirs(upload_dir, exist_ok=True)
    f.save(os.path.join(upload_dir, filename))

    url = f"/static/uploads/covers/{filename}"
    query("UPDATE courses SET cover_image_url=%s WHERE id=%s", (url, course_id), commit=True)
    return jsonify({"url": url})


@trainer_bp.route("/upload/resource", methods=["POST"])
@jwt_user_required
@role_required("TRAINER")
def upload_resource_file():
    if "file" not in request.files:
        return jsonify({"error": "Aucun fichier fourni"}), 400

    f = request.files["file"]
    if not f.filename or not _allowed_file(f.filename):
        return jsonify({"error": "Type non autorisé"}), 400

    ext          = f.filename.rsplit(".", 1)[1].lower()
    original_name = secure_filename(f.filename)
    stored_name  = f"{uuid.uuid4().hex}_{original_name}"

    upload_dir = current_app.config.get("UPLOAD_FOLDER", "uploads/resources")
    os.makedirs(upload_dir, exist_ok=True)
    filepath = os.path.join(upload_dir, stored_name)
    f.save(filepath)
    size = os.path.getsize(filepath)

    url = f"/static/uploads/resources/{stored_name}"
    return jsonify({"url": url, "filename": original_name, "size": size})


# =============================================================================
# ████████████████████████  PROFIL FORMATEUR  █████████████████████████████████
# =============================================================================

@trainer_bp.route("/profile", methods=["GET"])
@jwt_user_required
@role_required("TRAINER")
def get_profile():
    uid = _current_user_id()
    tid = _trainer_id(uid)

    profile = query(
        """
        SELECT t.id AS trainer_id, t.speciality, t.experience_years,
               t.trainer_type, t.certificate_url, t.created_at,
               u.id AS user_id, u.name, u.email, u.status
        FROM trainers t
        JOIN users u ON u.id = t.user_id
        WHERE t.id=%s LIMIT 1
        """,
        (tid,), fetchone=True,
    )
    if not profile:
        return jsonify({"error": "Profil introuvable"}), 404
    _serialize_dates(profile)
    return jsonify({"profile": profile})


@trainer_bp.route("/profile", methods=["PUT"])
@jwt_user_required
@role_required("TRAINER")
def update_profile():
    uid  = _current_user_id()
    tid  = _trainer_id(uid)
    data = request.get_json(force=True) or {}
    query(
        "UPDATE trainers SET speciality=%s, experience_years=%s, trainer_type=%s WHERE id=%s",
        (data.get("speciality"), data.get("experience_years"), data.get("trainer_type"), tid),
        commit=True,
    )
    if data.get("name"):
        query("UPDATE users SET name=%s WHERE id=%s", (data["name"], uid), commit=True)
    return jsonify({"message": "Profil mis à jour"})


# =============================================================================
# ████████████████  NOTIFICATIONS DU FORMATEUR  ███████████████████████████████
# =============================================================================

@trainer_bp.route("/notifications", methods=["GET"])
@jwt_user_required
@role_required("TRAINER")
def get_notifications():
    uid = _current_user_id()
    rows = query(
        """
        SELECT id, title, message, type, reference_id, is_read, created_at
        FROM notifications
        WHERE user_id=%s
        ORDER BY created_at DESC LIMIT 30
        """,
        (uid,),
    )
    for r in rows:
        _serialize_dates(r)
    return jsonify({"notifications": rows})


@trainer_bp.route("/notifications/<int:notif_id>/read", methods=["PATCH"])
@jwt_user_required
@role_required("TRAINER")
def mark_notification_read(notif_id: int):
    uid = _current_user_id()
    query(
        "UPDATE notifications SET is_read=1 WHERE id=%s AND user_id=%s",
        (notif_id, uid), commit=True,
    )
    return jsonify({"message": "Notification lue"})


@trainer_bp.route("/notifications/read-all", methods=["PATCH"])
@jwt_user_required
@role_required("TRAINER")
def mark_all_notifications_read():
    uid = _current_user_id()
    query(
        "UPDATE notifications SET is_read=1 WHERE user_id=%s",
        (uid,), commit=True,
    )
    return jsonify({"message": "Toutes les notifications lues"})


# =============================================================================
# ████████████████  LISTE SIMPLE (CoursesPage.tsx)  ███████████████████████████
# =============================================================================

@trainer_bp.route("/courses/simple", methods=["GET"])
@jwt_user_required
@role_required("TRAINER")
def list_courses_simple():
    uid = _current_user_id()
    tid = _trainer_id(uid)

    rows = query(
        """
        SELECT c.id, c.title, c.status,
               COUNT(DISTINCT ce.id) AS participants,
               ROUND(AVG(ce.progress_percent)) AS progress_avg
        FROM courses c
        LEFT JOIN course_enrollments ce ON ce.course_id = c.id
        WHERE c.trainer_id=%s
        GROUP BY c.id
        ORDER BY c.updated_at DESC
        """,
        (tid,),
    )
    return jsonify({"courses": rows})


# =============================================================================
# ████  VÉRIFICATION DE execute_query() DANS extensions.py  ████████████████████
#
# Si vos données ne persistent toujours pas après ce correctif, vérifiez que
# extensions.py expose bien le paramètre commit :
#
#   def execute_query(sql, params=(), commit=False):
#       conn = get_connection()           # connexion du pool
#       cur  = conn.cursor()
#       cur.execute(sql, params)
#       if commit:
#           conn.commit()                 # ← indispensable
#       result = {"success": True, "lastrowid": cur.lastrowid, ...}
#       return result
#
# Si execute_query() ignore le paramètre commit et que votre pool tourne
# avec autocommit=False, AUCUN INSERT ne sera jamais commité.
# La ligne conn.commit() conditionnel est l'unique point de vérité.
# =============================================================================