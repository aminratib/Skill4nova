"""
Blueprint « interconnect » — Skill4Nova
Flux complet : HR → Marketplace → Formateur (accept/refuse) → Employé

CORRECTIONS APPLIQUÉES :
  1. Tous les @role_required harmonisés → "HR_MANAGER" partout (était mélangé "HR"/"HR_MANAGER")
  2. hr_gap_analysis :
       - GROUP BY complet (s.category résolu, pas d'alias dans HAVING)
       - LEFT JOIN job_categories optionnel avec COALESCE
       - @role_required("HR_MANAGER","ADMIN") au lieu de ("HR","ADMIN")
  3. hr_create_request :
       - dates vides "" → None (_safe_str)
       - budget/hours castés proprement (_safe_float/_safe_int)
       - get_json(silent=True) évite l'exception si Content-Type absent
  4. _get_hr_company : fallback via employees si users.company_id est NULL
  5. Stored procedure remplacée par SQL direct (évite 500 si SP manquante)
  6. GROUP BY étendu sur tous les champs SELECT non-agrégés (ONLY_FULL_GROUP_BY)
  7. Toutes les routes retournent du JSON valide même en cas d'erreur
  8. hr_unpublish_request : rôle corrigé "HR_MANAGER"
  9. Endpoint /hr/jobs ajouté (appelé par le frontend)
"""

import json
import logging

from flask import Blueprint, g, jsonify, request

from app.extensions import execute_query, fetch_all, fetch_one
from app.utils.auth import jwt_user_required, role_required
from collections import defaultdict

logger = logging.getLogger(__name__)

interconnect_bp = Blueprint("interconnect", __name__)


# ══════════════════════════════════════════════════════════════════════════════
# HELPERS
# ══════════════════════════════════════════════════════════════════════════════

def _current_user_id() -> int:
    return g.current_user.get("user_id") or g.current_user.get("id")


def _get_trainer(user_id: int) -> dict | None:
    return fetch_one(
        """SELECT t.id, t.speciality, t.experience_years, t.trainer_type,
                  u.name, u.email,
                  COALESCE(up.avatar_url, NULL) AS avatar_url
           FROM trainers t
           JOIN  users u ON u.id = t.user_id
           LEFT JOIN user_profiles up ON up.user_id = u.id
           WHERE t.user_id = %s LIMIT 1""",
        (user_id,),
    )


def _get_hr_company(user_id: int) -> int | None:
    """Retourne company_id du RH. Fallback via employees si users.company_id est NULL."""
    row = fetch_one("SELECT company_id FROM users WHERE id = %s", (user_id,))
    if row and row.get("company_id"):
        return row["company_id"]
    row2 = fetch_one("SELECT company_id FROM employees WHERE user_id = %s LIMIT 1", (user_id,))
    return row2["company_id"] if row2 and row2.get("company_id") else None


def _safe_str(val) -> str | None:
    """Chaîne vide → None (évite les INSERT avec '')."""
    if val is None:
        return None
    s = str(val).strip()
    return s if s else None


def _safe_int(val, default: int = 0) -> int:
    try:
        return int(val) if val not in (None, "", "null") else default
    except (ValueError, TypeError):
        return default


def _safe_float(val, default: float = 0.0) -> float:
    try:
        return float(val) if val not in (None, "", "null") else default
    except (ValueError, TypeError):
        return default


def _enrich_request(req: dict) -> dict:
    rid = req["id"]
    req["target_skills"] = fetch_all(
        """SELECT trs.skill_id, s.name AS skill_name, trs.target_level,
                  COALESCE(s.category, 'Autre') AS skill_category
           FROM training_request_skills trs
           JOIN skills s ON s.id = trs.skill_id
           WHERE trs.training_request_id = %s""",
        (rid,),
    ) or []
    req["employees"] = fetch_all(
        """SELECT e.id AS employee_id, u.name, u.email,
                  COALESCE(j.title,'') AS job_title,
                  COALESCE(up.avatar_url, NULL) AS avatar_url,
                  COALESCE(tre.status,'assigned') AS enrollment_status,
                  COALESCE(tre.progress_percentage, 0) AS progress_percentage
           FROM training_request_employees tre
           JOIN employees e ON e.id = tre.employee_id
           JOIN users u ON u.id = e.user_id
           LEFT JOIN jobs j ON j.id = e.job_id
           LEFT JOIN user_profiles up ON up.user_id = u.id
           WHERE tre.training_request_id = %s
           ORDER BY u.name""",
        (rid,),
    ) or []
    prop_count = fetch_one(
        "SELECT COUNT(*) AS cnt FROM trainer_proposals WHERE training_request_id = %s AND status='pending'",
        (rid,),
    )
    req["pending_proposals_count"] = prop_count["cnt"] if prop_count else 0
    return req


def _push_notification(user_id: int, title: str, message: str, notif_type: str, reference_id: int = None):
    try:
        execute_query(
            "INSERT INTO notifications (user_id, title, message, type, reference_id) VALUES (%s,%s,%s,%s,%s)",
            (user_id, title, message, notif_type, reference_id),
        )
    except Exception as exc:
        logger.warning("Notification push failed: %s", exc)


# ══════════════════════════════════════════════════════════════════════════════
# HR — DEMANDES DE FORMATION
# ══════════════════════════════════════════════════════════════════════════════

@interconnect_bp.get("/hr/training-requests")
@jwt_user_required
@role_required("HR_MANAGER", "ADMIN")
def hr_list_requests():
    user_id    = _current_user_id()
    company_id = _get_hr_company(user_id)
    if not company_id:
        return jsonify({"requests": [], "total": 0}), 200

    published = request.args.get("published")
    status    = request.args.get("status")
    params    = [company_id]
    where     = ["e.company_id = %s"]

    if published == "true":
        where.append("tr.published_to_marketplace = 1")
    elif published == "false":
        where.append("tr.published_to_marketplace = 0")
    if status:
        where.append("tr.status = %s")
        params.append(status)

    sql = f"""
        SELECT tr.id, tr.title, tr.description, tr.training_type, tr.priority,
               tr.status, tr.published_to_marketplace, tr.deadline,
               tr.start_date, tr.end_date, tr.budget, tr.estimated_hours,
               tr.format, tr.is_confidential, tr.created_at, tr.objectives,
               tr.expected_outcomes,
               COALESCE(tr.view_count, 0)      AS view_count,
               COALESCE(u_tr.name, '')          AS trainer_name,
               COALESCE(up_tr.avatar_url, NULL) AS trainer_avatar,
               COUNT(DISTINCT tre.employee_id)  AS employee_count,
               COUNT(DISTINCT tp.id)            AS pending_proposals
        FROM training_requests tr
        JOIN  employees e              ON e.id    = tr.employee_id
        LEFT JOIN trainers     t       ON t.id    = tr.trainer_id
        LEFT JOIN users        u_tr    ON u_tr.id = t.user_id
        LEFT JOIN user_profiles up_tr  ON up_tr.user_id = u_tr.id
        LEFT JOIN training_request_employees tre ON tre.training_request_id = tr.id
        LEFT JOIN trainer_proposals tp
               ON tp.training_request_id = tr.id AND tp.status = 'pending'
        WHERE {" AND ".join(where)}
        GROUP BY tr.id, tr.title, tr.description, tr.training_type, tr.priority,
                 tr.status, tr.published_to_marketplace, tr.deadline,
                 tr.start_date, tr.end_date, tr.budget, tr.estimated_hours,
                 tr.format, tr.is_confidential, tr.created_at, tr.objectives,
                 tr.expected_outcomes, tr.view_count, u_tr.name, up_tr.avatar_url
        ORDER BY tr.created_at DESC
    """

    try:
        reqs = fetch_all(sql, params) or []
    except Exception as exc:
        logger.exception("hr_list_requests: %s", exc)
        return jsonify({"requests": [], "total": 0, "error": str(exc)}), 500

    for req in reqs:
        req["target_skills"] = fetch_all(
            """SELECT s.name AS skill_name, trs.target_level
               FROM training_request_skills trs
               JOIN skills s ON s.id = trs.skill_id
               WHERE trs.training_request_id = %s""",
            (req["id"],),
        ) or []
        req["employee_avatars"] = fetch_all(
            """SELECT u.name, COALESCE(up.avatar_url, NULL) AS avatar_url
               FROM training_request_employees tre
               JOIN employees e ON e.id = tre.employee_id
               JOIN users u ON u.id = e.user_id
               LEFT JOIN user_profiles up ON up.user_id = u.id
               WHERE tre.training_request_id = %s LIMIT 5""",
            (req["id"],),
        ) or []

    return jsonify({"requests": reqs, "total": len(reqs)}), 200


@interconnect_bp.get("/hr/training-requests/<int:rid>")
@jwt_user_required
@role_required("HR_MANAGER", "ADMIN")
def hr_get_request(rid: int):
    req = fetch_one(
        """SELECT tr.*,
                  COALESCE(u_tr.name,'')          AS trainer_name,
                  COALESCE(up_tr.avatar_url, NULL) AS trainer_avatar
           FROM training_requests tr
           LEFT JOIN trainers t ON t.id = tr.trainer_id
           LEFT JOIN users u_tr ON u_tr.id = t.user_id
           LEFT JOIN user_profiles up_tr ON up_tr.user_id = u_tr.id
           WHERE tr.id = %s""",
        (rid,),
    )
    if not req:
        return jsonify({"error": "Demande introuvable"}), 404

    _enrich_request(req)
    req["proposals"] = fetch_all(
        """SELECT tp.id, tp.proposed_budget, tp.proposed_hours,
                  tp.proposed_start_date, tp.proposed_end_date,
                  tp.cover_letter, tp.approach, tp.status, tp.created_at,
                  u.name AS trainer_name, u.email AS trainer_email,
                  t.speciality, t.experience_years, t.trainer_type,
                  COALESCE(up.avatar_url, NULL) AS trainer_avatar
           FROM trainer_proposals tp
           JOIN trainers t ON t.id = tp.trainer_id
           JOIN users u ON u.id = t.user_id
           LEFT JOIN user_profiles up ON up.user_id = u.id
           WHERE tp.training_request_id = %s
           ORDER BY (tp.status = 'pending') DESC, tp.created_at DESC""",
        (rid,),
    ) or []
    return jsonify({"request": req}), 200


@interconnect_bp.post("/hr/training-requests")
@jwt_user_required
@role_required("HR_MANAGER", "ADMIN")
def hr_create_request():
    user_id = _current_user_id()
    data    = request.get_json(silent=True) or {}

    title = _safe_str(data.get("title"))
    if not title:
        return jsonify({"error": "Le titre est obligatoire"}), 400

    employee_ids = data.get("employee_ids") or []
    if not employee_ids:
        return jsonify({"error": "Au moins un employé doit être sélectionné"}), 400

    first_emp = fetch_one("SELECT id FROM employees WHERE id = %s LIMIT 1", (_safe_int(employee_ids[0]),))
    if not first_emp:
        return jsonify({"error": f"Employé id={employee_ids[0]} introuvable"}), 404

    priority = data.get("priority", "MEDIUM")
    if priority not in ("LOW", "MEDIUM", "HIGH", "VERY_HIGH"):
        priority = "MEDIUM"

    training_type = data.get("training_type", "mobilite_verticale")
    if training_type not in ("mobilite_verticale", "mobilite_horizontale", "baisse_performance"):
        training_type = "mobilite_verticale"

    fmt = data.get("format", "hybride")
    if fmt not in ("presentiel", "distanciel", "hybride"):
        fmt = "hybride"

    try:
        res = execute_query(
            """INSERT INTO training_requests
                 (employee_id, target_job_id, requested_by, trainer_id,
                  title, training_type, description, priority, deadline,
                  start_date, end_date, budget, estimated_hours,
                  format, max_participants, objectives, expected_outcomes,
                  prerequisites, target_audience, provider,
                  is_confidential, hr_notes, missing_skills,
                  status, published_to_marketplace, created_at)
               VALUES
                 (%s,%s,%s,%s,
                  %s,%s,%s,%s,%s,
                  %s,%s,%s,%s,
                  %s,%s,%s,%s,
                  %s,%s,%s,
                  %s,%s,%s,
                  'pending', 0, NOW())""",
            (
                first_emp["id"],
                data.get("target_job_id") or None,
                user_id,
                data.get("trainer_id") or None,
                title,
                training_type,
                _safe_str(data.get("description")),
                priority,
                _safe_str(data.get("deadline")),
                _safe_str(data.get("start_date")),
                _safe_str(data.get("end_date")),
                _safe_float(data.get("budget"), 0),
                _safe_int(data.get("estimated_hours"), 0),
                fmt,
                _safe_int(data.get("max_participants"), 20),
                _safe_str(data.get("objectives")),
                _safe_str(data.get("expected_outcomes")),
                _safe_str(data.get("prerequisites")),
                _safe_str(data.get("target_audience")),
                _safe_str(data.get("provider")),
                1 if data.get("is_confidential") else 0,
                _safe_str(data.get("hr_notes")),
                json.dumps(data.get("skills") or []),
            ),
        )
    except Exception as exc:
        logger.exception("hr_create_request INSERT: %s", exc)
        return jsonify({"error": "Erreur lors de la création", "detail": str(exc)}), 500

    if not res.get("success"):
        return jsonify({"error": "Échec de la création", "detail": res.get("error")}), 500

    request_id = res["lastrowid"]

    for emp_id in employee_ids:
        try:
            emp = fetch_one("SELECT id FROM employees WHERE id = %s", (_safe_int(emp_id),))
            if emp:
                execute_query(
                    """INSERT IGNORE INTO training_request_employees
                         (training_request_id, employee_id, status, invited_at)
                       VALUES (%s, %s, 'assigned', NOW())""",
                    (request_id, emp["id"]),
                )
        except Exception as exc:
            logger.warning("Skipping employee %s: %s", emp_id, exc)

    for sk in (data.get("skills") or []):
        skill_id     = _safe_int(sk.get("skill_id"))
        target_level = _safe_int(sk.get("target_level"))
        if skill_id and 1 <= target_level <= 5:
            try:
                execute_query(
                    """INSERT IGNORE INTO training_request_skills
                         (training_request_id, skill_id, target_level)
                       VALUES (%s, %s, %s)""",
                    (request_id, skill_id, target_level),
                )
            except Exception as exc:
                logger.warning("Skipping skill %s: %s", skill_id, exc)

    return jsonify({"message": "Demande créée avec succès", "id": request_id}), 201


@interconnect_bp.put("/hr/training-requests/<int:rid>")
@jwt_user_required
@role_required("HR_MANAGER", "ADMIN")
def hr_update_request(rid: int):
    data = request.get_json(silent=True) or {}
    fields, params = [], []
    for f in ["title","description","training_type","priority","deadline","start_date","end_date",
              "budget","estimated_hours","format","max_participants","objectives","expected_outcomes",
              "prerequisites","target_audience","provider","is_confidential","hr_notes","trainer_id"]:
        if f in data:
            fields.append(f"`{f}` = %s")
            val = data[f]
            params.append(_safe_str(val) if isinstance(val, str) else val)
    if not fields:
        return jsonify({"error": "Aucun champ à mettre à jour"}), 400
    params.append(rid)
    execute_query(f"UPDATE training_requests SET {', '.join(fields)} WHERE id = %s", params)
    return jsonify({"message": "Mise à jour réussie"}), 200


@interconnect_bp.delete("/hr/training-requests/<int:rid>")
@jwt_user_required
@role_required("HR_MANAGER", "ADMIN")
def hr_delete_request(rid: int):
    execute_query("DELETE FROM training_requests WHERE id = %s", (rid,))
    return jsonify({"message": "Supprimé"}), 200


@interconnect_bp.post("/hr/training-requests/<int:rid>/publish")
@jwt_user_required
@role_required("HR_MANAGER", "ADMIN")
def hr_publish_request(rid: int):
    req = fetch_one("SELECT id, status FROM training_requests WHERE id = %s", (rid,))
    if not req:
        return jsonify({"error": "Demande introuvable"}), 404
    if req["status"] in ("approved", "in_progress", "completed"):
        return jsonify({"error": "Impossible de publier une demande déjà traitée"}), 400
    execute_query(
        "UPDATE training_requests SET published_to_marketplace=1, published_at=NOW(), status='pending' WHERE id=%s",
        (rid,),
    )
    return jsonify({"message": "Publiée sur le marketplace", "id": rid}), 200


@interconnect_bp.post("/hr/training-requests/<int:rid>/unpublish")
@jwt_user_required
@role_required("HR_MANAGER", "ADMIN")
def hr_unpublish_request(rid: int):
    execute_query("UPDATE training_requests SET published_to_marketplace=0 WHERE id=%s", (rid,))
    return jsonify({"message": "Retirée du marketplace"}), 200


@interconnect_bp.get("/hr/training-requests/<int:rid>/proposals")
@jwt_user_required
@role_required("HR_MANAGER", "ADMIN")
def hr_get_proposals(rid: int):
    proposals = fetch_all(
        """SELECT tp.id, tp.proposed_budget, tp.proposed_hours,
                  tp.proposed_start_date, tp.proposed_end_date,
                  tp.cover_letter, tp.approach, tp.status, tp.created_at,
                  u.name AS trainer_name, u.email AS trainer_email,
                  t.speciality, t.experience_years, t.trainer_type,
                  COALESCE(up.avatar_url, NULL) AS trainer_avatar
           FROM trainer_proposals tp
           JOIN trainers t ON t.id = tp.trainer_id
           JOIN users u ON u.id = t.user_id
           LEFT JOIN user_profiles up ON up.user_id = u.id
           WHERE tp.training_request_id = %s
           ORDER BY (tp.status = 'pending') DESC, tp.created_at DESC""",
        (rid,),
    ) or []
    return jsonify({"proposals": proposals, "total": len(proposals)}), 200


@interconnect_bp.post("/hr/training-requests/<int:rid>/proposals/<int:pid>/accept")
@jwt_user_required
@role_required("HR_MANAGER", "ADMIN")
def hr_accept_proposal(rid: int, pid: int):
    user_id  = _current_user_id()
    data     = request.get_json(silent=True) or {}
    proposal = fetch_one(
        "SELECT * FROM trainer_proposals WHERE id=%s AND training_request_id=%s",
        (pid, rid),
    )
    if not proposal:
        return jsonify({"error": "Proposition introuvable"}), 404

    try:
        execute_query("UPDATE trainer_proposals SET status='accepted', updated_at=NOW() WHERE id=%s", (pid,))
        execute_query(
            "UPDATE trainer_proposals SET status='rejected', updated_at=NOW() WHERE training_request_id=%s AND id!=%s AND status='pending'",
            (rid, pid),
        )
        execute_query(
            "UPDATE training_requests SET trainer_id=%s, trainer_proposal_id=%s, trainer_response_at=NOW(), status='approved' WHERE id=%s",
            (proposal["trainer_id"], pid, rid),
        )
        employees_to_enroll = fetch_all(
            "SELECT employee_id FROM training_request_employees WHERE training_request_id=%s", (rid,)
        ) or []
        for emp in employees_to_enroll:
            execute_query(
                "INSERT IGNORE INTO training_enrollments (training_request_id, employee_id, enrolled_by, status, confirmed_at) VALUES (%s,%s,%s,'confirmed',NOW())",
                (rid, emp["employee_id"], user_id),
            )
    except Exception as exc:
        logger.exception("hr_accept_proposal: %s", exc)
        return jsonify({"error": "Erreur lors de l'acceptation", "detail": str(exc)}), 500

    if data.get("hr_feedback"):
        execute_query("UPDATE trainer_proposals SET hr_feedback=%s WHERE id=%s", (data["hr_feedback"], pid))

    trainer_user = fetch_one(
        "SELECT u.id FROM trainers t JOIN users u ON u.id=t.user_id WHERE t.id=%s",
        (proposal["trainer_id"],),
    )
    if trainer_user:
        req_row = fetch_one("SELECT title FROM training_requests WHERE id=%s", (rid,))
        _push_notification(
            trainer_user["id"],
            "Votre offre a été acceptée !",
            f"Le RH a accepté votre proposition pour « {req_row['title'] if req_row else ''} ».",
            "proposal_accepted", rid,
        )

    return jsonify({"message": "Proposition acceptée — employés inscrits automatiquement"}), 200


@interconnect_bp.post("/hr/training-requests/<int:rid>/proposals/<int:pid>/reject")
@jwt_user_required
@role_required("HR_MANAGER", "ADMIN")
def hr_reject_proposal(rid: int, pid: int):
    data   = request.get_json(silent=True) or {}
    reason = _safe_str(data.get("reason")) or ""
    execute_query(
        "UPDATE trainer_proposals SET status='rejected', hr_feedback=%s WHERE id=%s AND training_request_id=%s",
        (reason, pid, rid),
    )
    proposal = fetch_one("SELECT trainer_id FROM trainer_proposals WHERE id=%s", (pid,))
    if proposal:
        trainer_user = fetch_one(
            "SELECT u.id FROM trainers t JOIN users u ON u.id=t.user_id WHERE t.id=%s",
            (proposal["trainer_id"],),
        )
        if trainer_user:
            _push_notification(
                trainer_user["id"],
                "Proposition non retenue",
                "Votre offre n'a pas été retenue. D'autres missions sont disponibles.",
                "proposal_rejected", rid,
            )
    return jsonify({"message": "Proposition refusée"}), 200


# ─── Gap Analysis ─────────────────────────────────────────────────────────────


@interconnect_bp.get("/hr/gap-analysis")
@jwt_user_required
@role_required("HR_MANAGER", "ADMIN")
def hr_gap_analysis():
 
    # ── Auth & params ──────────────────────────────────────────────────────────
    user_id    = _current_user_id()
    company_id = _get_hr_company(user_id)
 
    if not company_id:
        return jsonify({"gaps": [], "total_groups": 0,
                        "warning": "company_id introuvable"}), 200
 
    department = request.args.get("department")
    try:
        min_gap = max(0, int(request.args.get("min_gap", 1)))
        limit   = min(int(request.args.get("limit", 50)), 100)
    except ValueError:
        min_gap, limit = 1, 50
 
    # ── Une seule requête SQL : toutes les paires (skill × employee) ───────────
    # Pas de GROUP BY ici — on veut une ligne par (skill, employee)
    # pour pouvoir dédupliquer proprement en Python.
    try:
        dept_cond = "AND COALESCE(jc.department, '') = %s" if department else ""
        params    = [company_id, min_gap]
        if department:
            params.append(department)
 
        raw_rows = fetch_all(f"""
            SELECT
                s.id                                                    AS skill_id,
                s.name                                                  AS skill_name,
                COALESCE(s.category, 'Autre')                           AS skill_category,
                s.type                                                  AS skill_type,
                js.required_level                                       AS required_level,
                e.id                                                    AS employee_id,
                u.name                                                  AS employee_name,
                u.email                                                 AS employee_email,
                COALESCE(up.avatar_url, NULL)                           AS avatar_url,
                COALESCE(j.title, '')                                   AS job_title,
                COALESCE(es.current_level, 0)                           AS current_level,
                (js.required_level - COALESCE(es.current_level, 0))     AS gap
            FROM job_skills js
            JOIN  skills          s   ON s.id  = js.skill_id
            JOIN  jobs            j   ON j.id  = js.job_id
                                     AND j.company_id = %s
            LEFT JOIN job_categories  jc  ON jc.id = j.category_id
            JOIN  employees       e   ON e.job_id = j.id
            JOIN  users           u   ON u.id  = e.user_id
            LEFT JOIN user_profiles   up  ON up.user_id = u.id
            LEFT JOIN employee_skills es  ON es.employee_id = e.id
                                         AND es.skill_id    = js.skill_id
            WHERE (js.required_level - COALESCE(es.current_level, 0)) >= %s
              {dept_cond}
            ORDER BY s.category, s.id, gap DESC, u.name
        """, params) or []
 
    except Exception as exc:
        logger.exception("hr_gap_analysis SQL: %s", exc)
        return jsonify({"gaps": [], "total_groups": 0, "error": str(exc)}), 500
 
    if not raw_rows:
        return jsonify({
            "gaps": [], "total_groups": 0, "company_id": company_id,
            "summary": {"total_employees_affected": 0,
                        "total_skills_with_gap": 0, "critical_groups": 0},
        }), 200
 
    # ── Agrégation Python ──────────────────────────────────────────────────────
    #
    # category_data[category] = {
    #   "skills":    { skill_id → { skill_name, required_level, skill_type,
    #                               emp_ids: set(), gaps: [] } },
    #   "employees": { employee_id → best_row }   ← pire gap de la catégorie
    # }
    category_data: dict = defaultdict(lambda: {"skills": {}, "employees": {}})
 
    for row in raw_rows:
        cat      = row["skill_category"]
        skill_id = row["skill_id"]
        emp_id   = row["employee_id"]
        gap      = int(row["gap"])
 
        # ── skill ──────────────────────────────────────────────────────────
        if skill_id not in category_data[cat]["skills"]:
            category_data[cat]["skills"][skill_id] = {
                "skill_id":       skill_id,
                "skill_name":     row["skill_name"],
                "skill_type":     row["skill_type"],
                "required_level": int(row["required_level"]),
                "emp_ids":        set(),
                "gaps":           [],
            }
        sk = category_data[cat]["skills"][skill_id]
        sk["gaps"].append(gap)
        sk["emp_ids"].add(emp_id)
 
        # ── employee — on garde son pire gap dans cette catégorie ──────────
        existing = category_data[cat]["employees"].get(emp_id)
        if existing is None or gap > existing["gap"]:
            category_data[cat]["employees"][emp_id] = {
                "id":            emp_id,
                "name":          row["employee_name"],
                "email":         row["employee_email"],
                "avatar_url":    row["avatar_url"],
                "job_title":     row["job_title"],
                "current_level": int(row["current_level"]),
                "target_level":  int(row["required_level"]),
                "gap":           gap,
            }
 
    # ── Construire les groupes au format attendu par le TSX ───────────────────
    groups = []
 
    for category, data in category_data.items():
        skills_dict = data["skills"]
        employees   = sorted(
            data["employees"].values(),
            key=lambda e: e["gap"], reverse=True
        )
 
        # Toutes les gaps de la catégorie pour les métriques
        all_gaps = [g for sk in skills_dict.values() for g in sk["gaps"]]
        avg_gap  = round(sum(all_gaps) / len(all_gaps), 2) if all_gaps else 0
        max_gap  = max(all_gaps) if all_gaps else 0
        nb_emps  = len(employees)
 
        # Score de criticité pour le tri
        criticality = round(nb_emps * avg_gap, 2)
 
        # Priorité automatique
        if criticality >= 10 or max_gap >= 3:
            priority = "VERY_HIGH"
        elif criticality >= 5 or max_gap == 2:
            priority = "HIGH"
        elif criticality >= 2:
            priority = "MEDIUM"
        else:
            priority = "LOW"
 
        # skill_id représentatif du groupe =
        #   skill avec le plus grand nombre d'employés affectés
        dominant_skill = max(
            skills_dict.values(),
            key=lambda sk: len(sk["emp_ids"])
        )
 
        # required_level représentatif = max des required_level du groupe
        required_level = max(
            sk["required_level"] for sk in skills_dict.values()
        )
 
        # skill_name affiché :
        #   • 1 skill  → nom de la skill
        #   • 2-3      → "Skill1 & Skill2"
        #   • 4+       → "Catégorie (N compétences)"
        skill_names = [sk["skill_name"] for sk in skills_dict.values()]
        if len(skill_names) == 1:
            display_name = skill_names[0]
        elif len(skill_names) <= 3:
            display_name = " & ".join(skill_names)
        else:
            display_name = f"{category} ({len(skill_names)} compétences)"
 
        # Liste détaillée des skills (utile pour le wizard de création)
        skills_detail = [
            {
                "skill_id":          sk["skill_id"],
                "skill_name":        sk["skill_name"],
                "skill_type":        sk["skill_type"],
                "required_level":    sk["required_level"],
                "avg_gap":           round(sum(sk["gaps"]) / len(sk["gaps"]), 2),
                "affected_employees": len(sk["emp_ids"]),
            }
            for sk in sorted(
                skills_dict.values(),
                key=lambda x: len(x["emp_ids"]), reverse=True
            )
        ]
 
        groups.append({
            # ── champs consommés directement par le TSX ──────────────────
            "skill_id":           dominant_skill["skill_id"],   # clé unique du groupe
            "skill_name":         display_name,                  # titre affiché
            "skill_category":     category,                      # badge
            "required_level":     required_level,                # "Niveau requis : X/5"
            "avg_gap":            avg_gap,                       # "Lacune moy. X.X"
            "affected_employees": nb_emps,                       # compteur
            "employees":          employees,                     # avatars
 
            # ── champs supplémentaires (wizard + dashboard) ───────────────
            "skills":             skills_detail,
            "skills_count":       len(skills_dict),
            "max_gap":            max_gap,
            "criticality_score":  criticality,
            "suggested_priority": priority,
            "suggested_title":    (
                f"Formation {display_name}"
                if len(skill_names) <= 3
                else f"Formation {category}"
            ),
        })
 
    # Tri par criticité décroissante, puis limite
    groups.sort(key=lambda g: g["criticality_score"], reverse=True)
    groups = groups[:limit]
 
    return jsonify({
        "gaps":         groups,
        "total_groups": len(groups),
        "company_id":   company_id,
        "summary": {
            "total_employees_affected": len({
                e["id"] for g in groups for e in g["employees"]
            }),
            "total_skills_with_gap": sum(g["skills_count"] for g in groups),
            "critical_groups":       sum(
                1 for g in groups
                if g["suggested_priority"] in ("VERY_HIGH", "HIGH")
            ),
        },
    }), 200
# ─── Employees / Trainers / Jobs ──────────────────────────────────────────────

@interconnect_bp.get("/hr/trainers")
@jwt_user_required
@role_required("HR_MANAGER", "ADMIN")
def hr_get_trainers():
    trainers = fetch_all(
        """SELECT t.id, u.name, u.email,
                  COALESCE(up.avatar_url, NULL)     AS avatar_url,
                  COALESCE(t.speciality,'')         AS speciality,
                  COALESCE(t.experience_years, 0)   AS experience_years,
                  COALESCE(t.trainer_type,'')       AS trainer_type
           FROM trainers t
           JOIN users u ON u.id = t.user_id
           LEFT JOIN user_profiles up ON up.user_id = u.id
           WHERE u.status = 'active'
           ORDER BY u.name""",
        (),
    ) or []
    return jsonify({"trainers": trainers, "total": len(trainers)}), 200


@interconnect_bp.get("/hr/employees")
@jwt_user_required
@role_required("HR_MANAGER", "ADMIN")
def hr_get_employees():
    user_id    = _current_user_id()
    company_id = _get_hr_company(user_id)
    if not company_id:
        return jsonify({"employees": [], "total": 0}), 200

    employees = fetch_all(
        """SELECT e.id, u.name, u.email,
                  COALESCE(j.id, NULL)               AS job_id,
                  COALESCE(j.title,'')               AS job_title,
                  COALESCE(j.level,'')               AS job_level,
                  COALESCE(jc.department,'')         AS department,
                  COALESCE(up.avatar_url, NULL)      AS avatar_url,
                  e.hire_date
           FROM employees e
           JOIN  users u ON u.id = e.user_id
           LEFT JOIN jobs j ON j.id = e.job_id
           LEFT JOIN job_categories jc ON jc.id = j.category_id
           LEFT JOIN user_profiles up ON up.user_id = u.id
           WHERE e.company_id = %s AND u.status = 'active'
           ORDER BY u.name""",
        (company_id,),
    ) or []

    for emp in employees:
        emp["skills"] = fetch_all(
            """SELECT es.skill_id, s.name AS skill_name,
                      COALESCE(s.category,'Autre') AS skill_category,
                      es.current_level
               FROM employee_skills es
               JOIN skills s ON s.id = es.skill_id
               WHERE es.employee_id = %s""",
            (emp["id"],),
        ) or []

    return jsonify({"employees": employees, "total": len(employees)}), 200


@interconnect_bp.get("/hr/jobs")
@jwt_user_required
@role_required("HR_MANAGER", "ADMIN")
def hr_get_jobs():
    user_id    = _current_user_id()
    company_id = _get_hr_company(user_id)
    if not company_id:
        return jsonify({"jobs": [], "total": 0}), 200

    jobs = fetch_all(
        """SELECT j.id, j.title,
                  COALESCE(j.level,'')       AS level,
                  COALESCE(jc.name,'')       AS category_name,
                  COALESCE(jc.department,'') AS department
           FROM jobs j
           LEFT JOIN job_categories jc ON jc.id = j.category_id
           WHERE j.company_id = %s
           ORDER BY j.title""",
        (company_id,),
    ) or []

    for job in jobs:
        job["required_skills"] = fetch_all(
            """SELECT js.skill_id, s.name AS skill_name, js.required_level
               FROM job_skills js
               JOIN skills s ON s.id = js.skill_id
               WHERE js.job_id = %s""",
            (job["id"],),
        ) or []

    return jsonify({"jobs": jobs, "total": len(jobs)}), 200


# ══════════════════════════════════════════════════════════════════════════════
# MARKETPLACE
# ══════════════════════════════════════════════════════════════════════════════

@interconnect_bp.get("/marketplace/missions")
@jwt_user_required
@role_required("TRAINER")
def marketplace_list():
    user_id = _current_user_id()
    trainer = _get_trainer(user_id)
    if not trainer:
        return jsonify({"error": "Profil formateur introuvable"}), 404

    search        = request.args.get("search", "")
    training_type = request.args.get("training_type")
    min_budget    = request.args.get("min_budget", type=float)
    max_budget    = request.args.get("max_budget", type=float)
    priority      = request.args.get("priority")

    where  = ["tr.published_to_marketplace = 1", "tr.status NOT IN ('approved','rejected','cancelled')"]
    params = []

    if search:
        where.append("(tr.title LIKE %s OR tr.description LIKE %s)")
        params += [f"%{search}%", f"%{search}%"]
    if training_type:
        where.append("tr.training_type = %s"); params.append(training_type)
    if min_budget is not None:
        where.append("tr.budget >= %s"); params.append(min_budget)
    if max_budget is not None:
        where.append("tr.budget <= %s"); params.append(max_budget)
    if priority:
        where.append("tr.priority = %s"); params.append(priority)

    try:
        missions = fetch_all(
            f"""SELECT tr.id, tr.title, tr.description, tr.training_type,
                       tr.objectives, tr.expected_outcomes, tr.prerequisites,
                       tr.format, tr.priority, tr.deadline, tr.budget,
                       tr.estimated_hours, tr.max_participants, tr.status,
                       tr.published_at AS posted_at,
                       COALESCE(tr.view_count, 0)      AS view_count,
                       tr.trainer_id                   AS assigned_trainer_id,
                       COALESCE(u_tr.name,'')           AS trainer_name,
                       c.name                           AS company_name,
                       COUNT(DISTINCT tre.employee_id)  AS employee_count,
                       COUNT(DISTINCT tp_all.id)        AS total_proposals,
                       tp_mine.id                       AS my_proposal_id,
                       tp_mine.status                   AS my_proposal_status
                FROM training_requests tr
                JOIN employees e ON e.id = tr.employee_id
                JOIN companies c ON c.id = e.company_id
                LEFT JOIN trainers  t_asgn ON t_asgn.id = tr.trainer_id
                LEFT JOIN users     u_tr   ON u_tr.id   = t_asgn.user_id
                LEFT JOIN training_request_employees tre ON tre.training_request_id = tr.id
                LEFT JOIN trainer_proposals tp_all  ON tp_all.training_request_id = tr.id
                LEFT JOIN trainer_proposals tp_mine
                       ON tp_mine.training_request_id = tr.id AND tp_mine.trainer_id = %s
                WHERE {" AND ".join(where)}
                GROUP BY tr.id, tr.title, tr.description, tr.training_type,
                         tr.objectives, tr.expected_outcomes, tr.prerequisites,
                         tr.format, tr.priority, tr.deadline, tr.budget,
                         tr.estimated_hours, tr.max_participants, tr.status,
                         tr.published_at, tr.view_count, tr.trainer_id,
                         u_tr.name, c.name, tp_mine.id, tp_mine.status
                ORDER BY tr.priority DESC, tr.deadline ASC, tr.created_at DESC""",
            [trainer["id"]] + params,
        ) or []
    except Exception as exc:
        logger.exception("marketplace_list: %s", exc)
        return jsonify({"missions": [], "total": 0, "error": str(exc)}), 500

    for m in missions:
        m["required_skills"] = fetch_all(
            """SELECT s.name AS skill_name, trs.target_level,
                      COALESCE(s.category,'Autre') AS skill_category
               FROM training_request_skills trs
               JOIN skills s ON s.id = trs.skill_id
               WHERE trs.training_request_id = %s""",
            (m["id"],),
        ) or []
        m["employee_previews"] = fetch_all(
            """SELECT u.name, COALESCE(up.avatar_url,NULL) AS avatar_url, COALESCE(j.title,'') AS job_title
               FROM training_request_employees tre
               JOIN employees e ON e.id = tre.employee_id
               JOIN users u ON u.id = e.user_id
               LEFT JOIN jobs j ON j.id = e.job_id
               LEFT JOIN user_profiles up ON up.user_id = u.id
               WHERE tre.training_request_id = %s LIMIT 5""",
            (m["id"],),
        ) or []

    return jsonify({
        "missions": missions, "total": len(missions),
        "trainer":  {"id": trainer["id"], "name": trainer["name"], "speciality": trainer.get("speciality","")},
    }), 200


@interconnect_bp.get("/marketplace/missions/<int:mid>")
@jwt_user_required
@role_required("TRAINER")
def marketplace_mission_detail(mid: int):
    user_id = _current_user_id()
    trainer = _get_trainer(user_id)
    if not trainer:
        return jsonify({"error": "Profil formateur introuvable"}), 404

    mission = fetch_one(
        """SELECT tr.*, c.name AS company_name,
                  tp.id AS my_proposal_id, tp.status AS my_proposal_status,
                  tp.proposed_budget, tp.proposed_hours, tp.cover_letter
           FROM training_requests tr
           JOIN employees e ON e.id = tr.employee_id
           JOIN companies c ON c.id = e.company_id
           LEFT JOIN trainer_proposals tp
                  ON tp.training_request_id = tr.id AND tp.trainer_id = %s
           WHERE tr.id = %s AND tr.published_to_marketplace = 1""",
        (trainer["id"], mid),
    )
    if not mission:
        return jsonify({"error": "Mission introuvable ou non publiée"}), 404

    try:
        execute_query(
            "INSERT INTO trainer_marketplace_views (training_request_id, trainer_id) VALUES (%s,%s) ON DUPLICATE KEY UPDATE viewed_at=NOW()",
            (mid, trainer["id"]),
        )
        execute_query(
            "UPDATE training_requests SET view_count=COALESCE(view_count,0)+1 WHERE id=%s", (mid,)
        )
    except Exception:
        pass

    mission["required_skills"] = fetch_all(
        """SELECT s.id AS skill_id, s.name AS skill_name, trs.target_level,
                  COALESCE(s.category,'Autre') AS skill_category
           FROM training_request_skills trs
           JOIN skills s ON s.id = trs.skill_id
           WHERE trs.training_request_id = %s""",
        (mid,),
    ) or []
    mission["employees"] = fetch_all(
        """SELECT u.name, COALESCE(j.title,'') AS job_title, COALESCE(up.avatar_url,NULL) AS avatar_url
           FROM training_request_employees tre
           JOIN employees e ON e.id = tre.employee_id
           JOIN users u ON u.id = e.user_id
           LEFT JOIN jobs j ON j.id = e.job_id
           LEFT JOIN user_profiles up ON up.user_id = u.id
           WHERE tre.training_request_id = %s""",
        (mid,),
    ) or []
    return jsonify({"mission": mission}), 200


@interconnect_bp.post("/marketplace/missions/<int:mid>/propose")
@jwt_user_required
@role_required("TRAINER")
def marketplace_propose(mid: int):
    user_id = _current_user_id()
    trainer = _get_trainer(user_id)
    if not trainer:
        return jsonify({"error": "Profil formateur introuvable"}), 404

    data    = request.get_json(silent=True) or {}
    mission = fetch_one(
        "SELECT id, title, status FROM training_requests WHERE id=%s AND published_to_marketplace=1", (mid,)
    )
    if not mission:
        return jsonify({"error": "Mission introuvable"}), 404
    if mission["status"] in ("approved", "in_progress", "completed"):
        return jsonify({"error": "Cette mission est déjà pourvue"}), 400

    existing = fetch_one(
        "SELECT id FROM trainer_proposals WHERE training_request_id=%s AND trainer_id=%s",
        (mid, trainer["id"]),
    )
    if existing:
        return jsonify({"error": "Vous avez déjà soumis une offre pour cette mission"}), 409

    try:
        res = execute_query(
            """INSERT INTO trainer_proposals
                 (training_request_id, trainer_id, proposed_budget, proposed_hours,
                  proposed_start_date, proposed_end_date, cover_letter, approach)
               VALUES (%s,%s,%s,%s,%s,%s,%s,%s)""",
            (
                mid, trainer["id"],
                _safe_float(data.get("proposed_budget")) or None,
                _safe_int(data.get("proposed_hours"))   or None,
                _safe_str(data.get("proposed_start_date")),
                _safe_str(data.get("proposed_end_date")),
                _safe_str(data.get("cover_letter")),
                _safe_str(data.get("approach")),
            ),
        )
    except Exception as exc:
        logger.exception("marketplace_propose: %s", exc)
        return jsonify({"error": "Erreur lors de l'envoi", "detail": str(exc)}), 500

    if not res.get("success"):
        return jsonify({"error": "Échec de l'envoi"}), 500
    return jsonify({"message": "Offre soumise avec succès", "proposal_id": res["lastrowid"]}), 201


@interconnect_bp.post("/marketplace/missions/<int:mid>/accept")
@jwt_user_required
@role_required("TRAINER")
def marketplace_accept(mid: int):
    user_id = _current_user_id()
    trainer = _get_trainer(user_id)
    if not trainer:
        return jsonify({"error": "Profil formateur introuvable"}), 404

    data    = request.get_json(silent=True) or {}
    mission = fetch_one("SELECT id, title, trainer_id FROM training_requests WHERE id=%s", (mid,))
    if not mission:
        return jsonify({"error": "Mission introuvable"}), 404
    if mission["trainer_id"] != trainer["id"]:
        return jsonify({"error": "Vous n'êtes pas le formateur désigné pour cette mission"}), 403

    execute_query(
        "UPDATE training_requests SET status='approved', trainer_response_at=NOW(), trainer_message=%s WHERE id=%s",
        (_safe_str(data.get("message")), mid),
    )
    execute_query(
        "INSERT IGNORE INTO training_enrollments (training_request_id, employee_id, status, confirmed_at) SELECT %s, employee_id, 'confirmed', NOW() FROM training_request_employees WHERE training_request_id=%s",
        (mid, mid),
    )
    employees = fetch_all(
        "SELECT e.user_id FROM training_request_employees tre JOIN employees e ON e.id=tre.employee_id WHERE tre.training_request_id=%s",
        (mid,),
    ) or []
    for emp in employees:
        _push_notification(
            emp["user_id"],
            f"Formation confirmée : {mission['title']}",
            "Un formateur a accepté votre formation. Consultez votre espace Formations.",
            "training_approved", mid,
        )
    return jsonify({"message": "Mission acceptée — employés notifiés"}), 200


@interconnect_bp.post("/marketplace/missions/<int:mid>/refuse")
@jwt_user_required
@role_required("TRAINER")
def marketplace_refuse(mid: int):
    user_id = _current_user_id()
    trainer = _get_trainer(user_id)
    if not trainer:
        return jsonify({"error": "Profil formateur introuvable"}), 404

    data   = request.get_json(silent=True) or {}
    reason = _safe_str(data.get("reason")) or ""

    mission = fetch_one("SELECT id, trainer_id FROM training_requests WHERE id=%s", (mid,))
    if mission and mission["trainer_id"] == trainer["id"]:
        execute_query(
            "UPDATE training_requests SET trainer_id=NULL, trainer_response_at=NOW(), rejection_reason=%s WHERE id=%s",
            (reason, mid),
        )
        return jsonify({"message": "Mission refusée"}), 200

    proposal = fetch_one(
        "SELECT id FROM trainer_proposals WHERE training_request_id=%s AND trainer_id=%s",
        (mid, trainer["id"]),
    )
    if proposal:
        execute_query("UPDATE trainer_proposals SET status='withdrawn' WHERE id=%s", (proposal["id"],))
        return jsonify({"message": "Proposition retirée"}), 200

    return jsonify({"error": "Aucune proposition ou assignation trouvée"}), 404


# ══════════════════════════════════════════════════════════════════════════════
# EMPLOYÉ
# ══════════════════════════════════════════════════════════════════════════════

@interconnect_bp.get("/employee/formations")
@jwt_user_required
@role_required("EMPLOYEE")
def employee_formations():
    user_id = _current_user_id()
    emp     = fetch_one("SELECT id FROM employees WHERE user_id=%s", (user_id,))
    if not emp:
        return jsonify({"formations": [], "total": 0, "stats": {"completed":0,"in_progress":0,"not_started":0,"avg_progress":0}}), 200

    employee_id = emp["id"]

    from_requests = fetch_all(
        """SELECT te.id AS enrollment_id, te.training_request_id, te.training_id,
                  te.status AS enrollment_status,
                  COALESCE(te.progress_percentage,0) AS progress,
                  te.attendance_rate, te.final_score, te.certificate_url,
                  te.employee_rating, te.confirmed_at, te.completed_at,
                  tr.title, tr.description, tr.training_type,
                  tr.objectives, tr.expected_outcomes,
                  COALESCE(tr.format,'hybride') AS format,
                  tr.start_date, tr.end_date, tr.estimated_hours,
                  COALESCE(tr.priority,'MEDIUM') AS priority,
                  COALESCE(u_tr.name,'')          AS trainer_name,
                  COALESCE(up_tr.avatar_url,NULL)  AS trainer_avatar,
                  COALESCE(t.speciality,'')        AS trainer_speciality,
                  COALESCE(t.experience_years,0)   AS trainer_exp
           FROM training_enrollments te
           JOIN training_requests tr ON tr.id=te.training_request_id
           LEFT JOIN trainers t ON t.id=tr.trainer_id
           LEFT JOIN users u_tr ON u_tr.id=t.user_id
           LEFT JOIN user_profiles up_tr ON up_tr.user_id=u_tr.id
           WHERE te.employee_id=%s
           ORDER BY te.confirmed_at DESC""",
        (employee_id,),
    ) or []

    for f in from_requests:
        f["source"] = "hr_request"
        f["target_skills"] = fetch_all(
            """SELECT s.name AS skill_name, trs.target_level,
                      COALESCE(s.category,'Autre') AS skill_category
               FROM training_request_skills trs
               JOIN skills s ON s.id=trs.skill_id
               WHERE trs.training_request_id=%s""",
            (f["training_request_id"],),
        ) or []

    enrolled_ids   = [f["training_id"] for f in from_requests if f.get("training_id")]
    exclude_clause = ""
    params_direct  = [employee_id]
    if enrolled_ids:
        ph = ",".join(["%s"] * len(enrolled_ids))
        exclude_clause = f"AND et.training_id NOT IN ({ph})"
        params_direct += enrolled_ids

    direct = fetch_all(
        f"""SELECT et.id AS enrollment_id, NULL AS training_request_id, et.training_id,
                  et.status AS enrollment_status, COALESCE(et.progress,0) AS progress,
                  NULL AS attendance_rate, NULL AS final_score, NULL AS certificate_url,
                  NULL AS employee_rating, NULL AS confirmed_at, NULL AS completed_at,
                  t.title, t.description, 'direct' AS training_type,
                  NULL AS objectives, NULL AS expected_outcomes, 'hybride' AS format,
                  t.start_date, t.end_date, NULL AS estimated_hours, 'MEDIUM' AS priority,
                  COALESCE(u_tr.name,'')         AS trainer_name,
                  COALESCE(up_tr.avatar_url,NULL) AS trainer_avatar,
                  COALESCE(tr_info.speciality,'') AS trainer_speciality,
                  COALESCE(tr_info.experience_years,0) AS trainer_exp
           FROM employee_training et
           JOIN trainings t ON t.id=et.training_id
           LEFT JOIN trainers    tr_info ON tr_info.id=t.trainer_id
           LEFT JOIN users       u_tr    ON u_tr.id=tr_info.user_id
           LEFT JOIN user_profiles up_tr ON up_tr.user_id=u_tr.id
           WHERE et.employee_id=%s {exclude_clause}
           ORDER BY t.start_date DESC""",
        params_direct,
    ) or []

    for f in direct:
        f["source"] = "direct"
        f["target_skills"] = []

    all_formations = from_requests + direct
    total          = len(all_formations)
    completed      = sum(1 for f in all_formations if f["enrollment_status"] == "completed")
    in_progress    = sum(1 for f in all_formations if f["enrollment_status"] in ("in_progress","confirmed"))
    avg_progress   = round(sum(f.get("progress") or 0 for f in all_formations) / total) if total else 0

    return jsonify({
        "formations": all_formations, "total": total,
        "stats": {"completed": completed, "in_progress": in_progress,
                  "not_started": total - completed - in_progress, "avg_progress": avg_progress},
    }), 200


@interconnect_bp.get("/employee/formations/<int:enrollment_id>")
@jwt_user_required
@role_required("EMPLOYEE")
def employee_formation_detail(enrollment_id: int):
    user_id = _current_user_id()
    emp     = fetch_one("SELECT id FROM employees WHERE user_id=%s", (user_id,))
    if not emp:
        return jsonify({"error": "Employé introuvable"}), 404

    enrollment = fetch_one(
        """SELECT te.*,
                  tr.title, tr.description, tr.training_type,
                  tr.objectives, tr.expected_outcomes,
                  COALESCE(tr.format,'hybride') AS format,
                  tr.start_date, tr.end_date, tr.estimated_hours,
                  COALESCE(u_tr.name,'')          AS trainer_name,
                  COALESCE(up_tr.avatar_url,NULL)  AS trainer_avatar,
                  COALESCE(t.speciality,'')        AS speciality,
                  COALESCE(t.experience_years,0)   AS experience_years
           FROM training_enrollments te
           JOIN training_requests tr ON tr.id=te.training_request_id
           LEFT JOIN trainers t ON t.id=tr.trainer_id
           LEFT JOIN users u_tr ON u_tr.id=t.user_id
           LEFT JOIN user_profiles up_tr ON up_tr.user_id=u_tr.id
           WHERE te.id=%s AND te.employee_id=%s""",
        (enrollment_id, emp["id"]),
    )
    if not enrollment:
        return jsonify({"error": "Formation introuvable"}), 404

    enrollment["target_skills"] = fetch_all(
        """SELECT s.name AS skill_name, trs.target_level, COALESCE(s.category,'Autre') AS skill_category
           FROM training_request_skills trs JOIN skills s ON s.id=trs.skill_id
           WHERE trs.training_request_id=%s""",
        (enrollment["training_request_id"],),
    ) or []
    enrollment["sessions"] = fetch_all(
        """SELECT ts.id, ts.title, ts.session_date, ts.start_time, ts.end_time,
                  COALESCE(ts.location,'') AS location,
                  COALESCE(ts.is_online,0) AS is_online,
                  COALESCE(ts.meeting_link,'') AS meeting_link, ts.status
           FROM training_sessions ts
           WHERE ts.training_request_id=%s ORDER BY ts.session_date ASC""",
        (enrollment["training_request_id"],),
    ) or []
    enrollment["resources"] = []
    if enrollment.get("training_id"):
        enrollment["resources"] = fetch_all(
            "SELECT id, title, type, url FROM resources WHERE training_id=%s ORDER BY id",
            (enrollment["training_id"],),
        ) or []

    return jsonify({"formation": enrollment}), 200


@interconnect_bp.put("/employee/formations/<int:enrollment_id>/progress")
@jwt_user_required
@role_required("EMPLOYEE")
def employee_update_progress(enrollment_id: int):
    user_id  = _current_user_id()
    emp      = fetch_one("SELECT id FROM employees WHERE user_id=%s", (user_id,))
    if not emp:
        return jsonify({"error": "Employé introuvable"}), 404

    data     = request.get_json(silent=True) or {}
    progress = max(0, min(100, _safe_int(data.get("progress"), 0)))
    status   = "completed" if progress >= 100 else ("in_progress" if progress > 0 else "confirmed")

    if progress >= 100:
        execute_query(
            "UPDATE training_enrollments SET progress_percentage=%s, status=%s, completed_at=NOW() WHERE id=%s AND employee_id=%s",
            (progress, status, enrollment_id, emp["id"]),
        )
    else:
        execute_query(
            "UPDATE training_enrollments SET progress_percentage=%s, status=%s WHERE id=%s AND employee_id=%s",
            (progress, status, enrollment_id, emp["id"]),
        )
    return jsonify({"message": "Progression mise à jour", "progress": progress, "status": status}), 200


@interconnect_bp.post("/employee/formations/<int:enrollment_id>/feedback")
@jwt_user_required
@role_required("EMPLOYEE")
def employee_submit_feedback(enrollment_id: int):
    user_id = _current_user_id()
    emp     = fetch_one("SELECT id FROM employees WHERE user_id=%s", (user_id,))
    if not emp:
        return jsonify({"error": "Employé introuvable"}), 404

    data   = request.get_json(silent=True) or {}
    rating = data.get("rating")
    if rating is not None:
        rating = max(1, min(5, _safe_int(rating)))

    execute_query(
        "UPDATE training_enrollments SET employee_feedback=%s, employee_rating=%s WHERE id=%s AND employee_id=%s",
        (_safe_str(data.get("feedback")), rating, enrollment_id, emp["id"]),
    )
    return jsonify({"message": "Avis enregistré"}), 200


# ══════════════════════════════════════════════════════════════════════════════
# NOTIFICATIONS
# ══════════════════════════════════════════════════════════════════════════════

@interconnect_bp.get("/notifications")
@jwt_user_required
def get_notifications():
    user_id     = _current_user_id()
    unread_only = request.args.get("unread") == "true"
    limit       = min(_safe_int(request.args.get("limit"), 30), 100)
    where       = ["user_id = %s"]
    params      = [user_id]
    if unread_only:
        where.append("is_read = 0")

    notifs = fetch_all(
        f"SELECT id, title, message, type, reference_id, is_read, created_at FROM notifications WHERE {' AND '.join(where)} ORDER BY created_at DESC LIMIT %s",
        params + [limit],
    ) or []
    unread_count = fetch_one("SELECT COUNT(*) AS cnt FROM notifications WHERE user_id=%s AND is_read=0", (user_id,))
    return jsonify({"notifications": notifs, "unread_count": unread_count["cnt"] if unread_count else 0}), 200


@interconnect_bp.post("/notifications/<int:nid>/read")
@jwt_user_required
def mark_notification_read(nid: int):
    user_id = _current_user_id()
    execute_query("UPDATE notifications SET is_read=1 WHERE id=%s AND user_id=%s", (nid, user_id))
    return jsonify({"message": "Marqué comme lu"}), 200


@interconnect_bp.post("/notifications/read-all")
@jwt_user_required
def mark_all_notifications_read():
    user_id = _current_user_id()
    execute_query("UPDATE notifications SET is_read=1 WHERE user_id=%s AND is_read=0", (user_id,))
    return jsonify({"message": "Toutes les notifications lues"}), 200