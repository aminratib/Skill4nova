"""
trainer_content_routes.py
══════════════════════════════════════════════════════════════════════════════
Blueprint Flask  →  /api/trainer

Couvre l'intégralité du ContentCreatorPage + ResourceEditor :

 COURSES
   GET    /api/trainer/courses                   Liste des formations du trainer
   POST   /api/trainer/courses                   Créer une formation
   GET    /api/trainer/courses/<id>              Détail complet (modules + ressources)
   PUT    /api/trainer/courses/<id>              Mettre à jour
   DELETE /api/trainer/courses/<id>              Supprimer
   PUT    /api/trainer/courses/<id>/status       Changer le statut (publish/archive…)

 MODULES
   POST   /api/trainer/courses/<cid>/modules            Créer un module
   PUT    /api/trainer/courses/<cid>/modules/<mid>      Modifier
   DELETE /api/trainer/courses/<cid>/modules/<mid>      Supprimer
   PUT    /api/trainer/courses/<cid>/modules/reorder    Réordonner

 RESOURCES
   POST   /api/trainer/courses/<cid>/modules/<mid>/resources          Créer
   GET    /api/trainer/courses/<cid>/modules/<mid>/resources/<rid>    Détail
   PUT    /api/trainer/courses/<cid>/modules/<mid>/resources/<rid>    Modifier
   DELETE /api/trainer/courses/<cid>/modules/<mid>/resources/<rid>    Supprimer

 UPLOAD
   POST   /api/trainer/upload                    Upload d'un fichier binaire

 SLIDES
   POST   /api/trainer/resources/<rid>/slides            Créer une diapo
   PUT    /api/trainer/resources/<rid>/slides/<sid>      Modifier
   DELETE /api/trainer/resources/<rid>/slides/<sid>      Supprimer
   PUT    /api/trainer/resources/<rid>/slides/reorder    Réordonner

 SIMULATION STEPS
   POST   /api/trainer/resources/<rid>/steps             Créer une étape
   PUT    /api/trainer/resources/<rid>/steps/<sid>       Modifier
   DELETE /api/trainer/resources/<rid>/steps/<sid>       Supprimer
   PUT    /api/trainer/resources/<rid>/steps/reorder     Réordonner

 QUIZ (intégration QuizBuilder)
   POST   /api/trainer/resources/<rid>/quiz              Créer / remplacer le quiz
   GET    /api/trainer/resources/<rid>/quiz              Récupérer le quiz complet
   PUT    /api/trainer/resources/<rid>/quiz              Mettre à jour les paramètres
   DELETE /api/trainer/resources/<rid>/quiz              Supprimer le quiz

 COURSE SKILLS
   PUT    /api/trainer/courses/<cid>/skills              Sync des compétences ciblées

Dépendances :
   pip install flask flask-jwt-extended PyMySQL

Configuration app.py :
   app.config["MYSQL_HOST"]     = "localhost"
   app.config["MYSQL_USER"]     = "root"
   app.config["MYSQL_PASSWORD"] = ""
   app.config["MYSQL_DB"]       = "skill4nova"
   app.config["UPLOAD_FOLDER"]  = "uploads"
   app.config["STATIC_BASE_URL"]= "/static/uploads"
   app.config["MAX_CONTENT_LENGTH"] = 500 * 1024 * 1024
"""

import os
import json
import uuid
from datetime import datetime
import mimetypes

import pymysql
import pymysql.cursors
from flask import Blueprint, request, jsonify, current_app, g,  send_from_directory
from flask_jwt_extended import jwt_required, get_jwt_identity
from werkzeug.utils import secure_filename

# ── Blueprint ─────────────────────────────────────────────────────────────────
bp = Blueprint("trainer_content", __name__, url_prefix="/api/trainer")

# ── Types autorisés ───────────────────────────────────────────────────────────
RESOURCE_TYPES = {"video", "pdf", "quiz", "link", "image", "audio",
                  "text", "presentation", "simulation"}

ALLOWED_MIME_PREFIXES: dict[str, list[str]] = {
    "video":        ["video/"],
    "pdf":          ["application/pdf"],
    "image":        ["image/"],
    "audio":        ["audio/"],
    "presentation": ["application/pdf",
                     "application/vnd.ms-powerpoint",
                     "application/vnd.openxmlformats-officedocument"
                     ".presentationml.presentation"],
}

MAX_MB = {"video": 500, "pdf": 50, "image": 20, "audio": 100, "presentation": 100}

VALID_STATUSES = {"draft", "review", "published", "archived"}


# ══════════════════════════════════════════════════════════════════════════════
# Helpers DB
# ══════════════════════════════════════════════════════════════════════════════

def get_db() -> pymysql.connections.Connection:
    """Connexion MySQL par requête (stockée dans flask.g)."""
    if "db" not in g:
        g.db = pymysql.connect(
            host=current_app.config.get("MYSQL_HOST", "localhost"),
            user=current_app.config.get("MYSQL_USER", "root"),
            password=current_app.config.get("MYSQL_PASSWORD", ""),
            database=current_app.config.get("MYSQL_DB", "skill4nova"),
            charset="utf8mb4",
            cursorclass=pymysql.cursors.DictCursor,
            autocommit=False,
        )
    return g.db


def close_db(e=None):
    db = g.pop("db", None)
    if db is not None:
        db.close()


def get_trainer_id(user_id: int) -> int | None:
    """Résout trainers.id depuis users.id."""
    db = get_db()
    with db.cursor() as cur:
        cur.execute("SELECT id FROM trainers WHERE user_id = %s", (user_id,))
        row = cur.fetchone()
    return row["id"] if row else None


def err(msg: str, code: int = 400):
    return jsonify({"error": msg}), code


# ══════════════════════════════════════════════════════════════════════════════
# UPLOAD
# ══════════════════════════════════════════════════════════════════════════════


# ── MIME types acceptés par catégorie ─────────────────────────────────────────
ALLOWED_MIMES: dict[str, list[str]] = {
    "image": [
        "image/jpeg",
        "image/png",
        "image/gif",
        "image/webp",
        "image/svg+xml",
        "image/bmp",
        "image/tiff",
    ],
    "video": [
        "video/mp4",
        "video/webm",
        "video/ogg",
        "video/quicktime",
        "video/x-msvideo",
        "video/mpeg",
    ],
    "audio": [
        "audio/mpeg",
        "audio/mp3",
        "audio/ogg",
        "audio/wav",
        "audio/webm",
        "audio/aac",
        "audio/flac",
    ],
    "pdf": [
        "application/pdf",
    ],
    "presentation": [
        # PowerPoint ancien format
        "application/vnd.ms-powerpoint",
        # PowerPoint nouveau format (PPTX)
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        # Certains navigateurs / OS envoient ces MIME pour PPTX
        "application/zip",
        "application/x-zip-compressed",
        "application/octet-stream",   # fallback générique Windows
        # LibreOffice Impress
        "application/vnd.oasis.opendocument.presentation",
    ],
}
 
# Extensions autorisées par type (double vérification côté extension)
ALLOWED_EXTENSIONS: dict[str, set[str]] = {
    "image":        {".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg", ".bmp", ".tiff"},
    "video":        {".mp4", ".webm", ".ogg", ".mov", ".avi", ".mpeg", ".mpg"},
    "audio":        {".mp3", ".ogg", ".wav", ".aac", ".flac", ".m4a"},
    "pdf":          {".pdf"},
    "presentation": {".ppt", ".pptx", ".odp"},
}
 
# Taille max en MB par type
MAX_SIZE_MB: dict[str, int] = {
    "image":        20,
    "video":        500,
    "audio":        100,
    "pdf":          50,
    "presentation": 100,
}
 
# Content-Type forcé lors du rendu (navigateur)
SERVE_CONTENT_TYPE: dict[str, str] = {
    "image":        "",          # détecté automatiquement
    "video":        "",          # détecté automatiquement
    "audio":        "",          # détecté automatiquement
    "pdf":          "application/pdf",
    "presentation": "application/octet-stream",  # force le téléchargement
}
 
 
# ══════════════════════════════════════════════════════════════════════════════
#  POST /api/trainer/upload
# ══════════════════════════════════════════════════════════════════════════════
@bp.route("/upload", methods=["POST"])
@jwt_required()
def upload_file():
    """
    Upload d'un fichier binaire.
 
    Form-data :
        file        — fichier binaire  (required)
        type        — image | video | audio | pdf | presentation  (required)
        resource_id — id de la course_resource à lier  (optionnel)
 
    Retourne :
        {
          "url":        "https://…/api/trainer/files/image/abc123.jpg",
          "file_name":  "photo.jpg",
          "file_size":  48320,
          "mime_type":  "image/jpeg",
          "type":       "image"
        }
    """
    # ── 1. Validation présence fichier ────────────────────────────────────────
    if "file" not in request.files:
        return _err("Aucun fichier fourni dans form-data (clé 'file')")
 
    file        = request.files["file"]
    upload_type = (request.form.get("type") or "").strip().lower()
 
    if not file.filename:
        return _err("Nom de fichier vide")
 
    if upload_type not in ALLOWED_MIMES:
        return _err(
            f"Type '{upload_type}' non supporté. "
            f"Valeurs acceptées : {', '.join(ALLOWED_MIMES)}"
        )
 
    # ── 2. Validation extension ───────────────────────────────────────────────
    original_name = secure_filename(file.filename)
    ext = os.path.splitext(original_name)[1].lower()
 
    if ext not in ALLOWED_EXTENSIONS[upload_type]:
        return _err(
            f"Extension '{ext}' non autorisée pour le type '{upload_type}'. "
            f"Extensions acceptées : {', '.join(ALLOWED_EXTENSIONS[upload_type])}"
        , 415)
 
    # ── 3. Validation MIME (souple pour PPT/ZIP) ──────────────────────────────
    mime = file.mimetype or ""
 
    # Si le browser envoie un MIME vide ou générique, on le détecte depuis l'extension
    if not mime or mime in ("application/octet-stream", "application/zip"):
        guessed, _ = mimetypes.guess_type(original_name)
        if guessed:
            mime = guessed
 
    allowed_mimes = ALLOWED_MIMES[upload_type]
    if mime not in allowed_mimes:
        # Pour les présentations, on est tolérant sur le MIME si l'extension est bonne
        if upload_type != "presentation":
            return _err(
                f"Type MIME '{mime}' non autorisé pour '{upload_type}'."
            , 415)
 
    # ── 4. Validation taille ──────────────────────────────────────────────────
    max_bytes = MAX_SIZE_MB[upload_type] * 1024 * 1024
    # content_length peut être absent — on lit quand même et vérifie après
    content_length = request.content_length or 0
    if content_length > max_bytes:
        return _err(
            f"Fichier trop volumineux. Max autorisé : {MAX_SIZE_MB[upload_type]} Mo"
        , 413)
 
    # ── 5. Sauvegarde fichier ─────────────────────────────────────────────────
    upload_folder = current_app.config.get("UPLOAD_FOLDER", "uploads")
    type_folder   = os.path.join(upload_folder, upload_type)
    os.makedirs(type_folder, exist_ok=True)
 
    # Nom unique garanti — on conserve l'extension originale
    unique_name = f"{uuid.uuid4().hex}{ext}"
    dest_path   = os.path.join(type_folder, unique_name)
 
    file.save(dest_path)
    file_size = os.path.getsize(dest_path)
 
    # Vérification taille réelle après sauvegarde
    if file_size > max_bytes:
        os.remove(dest_path)
        return _err(
            f"Fichier trop volumineux après upload. Max autorisé : {MAX_SIZE_MB[upload_type]} Mo"
        , 413)
 
    # ── 6. Construction de l'URL absolue ──────────────────────────────────────
    #  On expose les fichiers via GET /api/trainer/files/<type>/<filename>
    #  → l'URL est absolue et toujours accessible par le navigateur
    base_url = _get_base_url()
    file_url  = f"{base_url}/api/trainer/files/{upload_type}/{unique_name}"
 
    # ── 7. Mise à jour de course_resources si resource_id fourni ─────────────
    resource_id = request.form.get("resource_id", "")
    if resource_id.isdigit():
        try:
            from app.extensions import get_db_connection
            conn = get_db_connection()
            cur  = conn.cursor()
            cur.execute(
                """UPDATE course_resources
                   SET url = %s, file_name = %s, file_size = %s
                   WHERE id = %s""",
                (file_url, original_name, file_size, int(resource_id))
            )
            conn.commit()
            cur.close()
            conn.close()
        except Exception as e:
            current_app.logger.warning(f"upload: MAJ resource_id {resource_id} échouée — {e}")
 
    return jsonify({
        "url":       file_url,
        "file_name": original_name,
        "file_size": file_size,
        "mime_type": mime,
        "type":      upload_type,
    }), 200
 
 
# ══════════════════════════════════════════════════════════════════════════════
#  GET /api/trainer/files/<upload_type>/<filename>
#  Sert les fichiers uploadés avec les bons headers (CORS + Cache + Content-Type)
# ══════════════════════════════════════════════════════════════════════════════
@bp.route("/files/<upload_type>/<path:filename>", methods=["GET"])
def serve_uploaded_file(upload_type: str, filename: str):
    """
    Endpoint de lecture des fichiers uploadés.
    Accessible sans JWT pour que <img src="..."> fonctionne directement
    dans le navigateur sans token dans l'URL.
    """
    if upload_type not in ALLOWED_MIMES:
        return jsonify({"error": "Type inconnu"}), 404
 
    upload_folder = current_app.config.get("UPLOAD_FOLDER", "uploads")
    directory     = os.path.join(os.getcwd(), upload_folder, upload_type)
 
    # Sécurité : empêche la traversée de répertoires
    safe_filename = secure_filename(filename)
    file_path     = os.path.join(directory, safe_filename)
 
    if not os.path.exists(file_path):
        return jsonify({"error": "Fichier introuvable"}), 404
 
    # Détection automatique du Content-Type
    forced_ct = SERVE_CONTENT_TYPE.get(upload_type, "")
    if not forced_ct:
        forced_ct, _ = mimetypes.guess_type(safe_filename)
        forced_ct    = forced_ct or "application/octet-stream"
 
    response = send_from_directory(
        directory,
        safe_filename,
        mimetype=forced_ct,
        # inline = affiché dans le browser ; attachment = téléchargé
        as_attachment=(upload_type == "presentation"),
    )
 
    # ── Headers CORS — nécessaires pour <img> cross-origin ───────────────────
    response.headers["Access-Control-Allow-Origin"]  = "*"
    response.headers["Access-Control-Allow-Methods"] = "GET, OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
 
    # ── Cache — 7 jours pour images/vidéos ───────────────────────────────────
    if upload_type in ("image", "audio", "video"):
        response.headers["Cache-Control"] = "public, max-age=604800, immutable"
    else:
        response.headers["Cache-Control"] = "no-cache"
 
    return response
 
 
# ══════════════════════════════════════════════════════════════════════════════
#  OPTIONS /api/trainer/upload  — preflight CORS
# ══════════════════════════════════════════════════════════════════════════════
@bp.route("/upload", methods=["OPTIONS"])
def upload_options():
    from flask import make_response
    response = make_response("", 204)
    response.headers["Access-Control-Allow-Origin"]  = "*"
    response.headers["Access-Control-Allow-Methods"] = "POST, OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
    return response
 
 
# ══════════════════════════════════════════════════════════════════════════════
#  Helpers
# ══════════════════════════════════════════════════════════════════════════════
def _err(message: str, code: int = 400):
    return jsonify({"error": message}), code
 
 
def _get_base_url() -> str:
    """
    Retourne l'URL de base du serveur Flask.
    Lit d'abord VITE_API_BASE_URL (partagé avec le frontend),
    puis construit depuis request.host_url en fallback.
    """
    configured = current_app.config.get(
        "API_BASE_URL",
        os.environ.get("VITE_API_BASE_URL", "")
    )
    if configured:
        return configured.rstrip("/")
 
    # Fallback : http://localhost:5000
    from flask import request as req
    return req.host_url.rstrip("/")


# ══════════════════════════════════════════════════════════════════════════════
# COURSES
# ══════════════════════════════════════════════════════════════════════════════

@bp.route("/courses", methods=["GET"])
@jwt_required()
def list_courses():
    """Liste des formations du formateur connecté (via trainer_courses_view)."""
    user_id = get_jwt_identity()
    trainer_id = get_trainer_id(user_id)
    if not trainer_id:
        return err("Formateur introuvable", 404)

    db = get_db()
    with db.cursor() as cur:
        cur.execute(
            """SELECT id, title, description, status, format, level,
                      estimated_hours, max_participants, is_confidential,
                      tags, version, published_at, created_at, updated_at,
                      modules_count, resources_count, enrolled_count,
                      completion_rate, avg_score
               FROM trainer_courses_view
               WHERE trainer_id = %s
               ORDER BY updated_at DESC""",
            (trainer_id,)
        )
        courses = cur.fetchall()

    for c in courses:
        c["tags"] = json.loads(c["tags"]) if c["tags"] else []
        _serialize_dates(c)

    return jsonify({"courses": courses}), 200


@bp.route("/courses", methods=["POST"])
@jwt_required()
def create_course():
    """
    Créer une nouvelle formation.
    Body JSON : CourseData (ContentCreatorPage)
    """
    user_id = get_jwt_identity()
    trainer_id = get_trainer_id(user_id)
    if not trainer_id:
        return err("Formateur introuvable", 404)

    data = request.get_json(force=True) or {}
    if not data.get("title", "").strip():
        return err("Le titre est obligatoire")

    tags_json = json.dumps(data.get("tags") or [])
    db = get_db()

    try:
        with db.cursor() as cur:
            cur.execute(
                """INSERT INTO courses
                   (trainer_id, title, description, objectives, expected_outcomes,
                    prerequisites, target_audience, level, format,
                    estimated_hours, max_participants, status,
                    is_confidential, tags)
                   VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                (
                    trainer_id,
                    data["title"].strip(),
                    data.get("description", ""),
                    data.get("objectives", ""),
                    data.get("expected_outcomes", ""),
                    data.get("prerequisites", ""),
                    data.get("target_audience", ""),
                    data.get("level", "intermediaire"),
                    data.get("format", "hybride"),
                    int(data.get("estimated_hours") or 8),
                    int(data.get("max_participants") or 20),
                    data.get("status", "draft"),
                    1 if data.get("is_confidential") else 0,
                    tags_json,
                )
            )
            course_id = cur.lastrowid

            # ── Modules ───────────────────────────────────────────────────────
            modules = data.get("modules") or []
            module_id_map: dict[str, int] = {}
            for mod in modules:
                mid = _insert_module(cur, course_id, mod)
                module_id_map[mod.get("id", "")] = mid

            # ── Compétences ciblées ───────────────────────────────────────────
            _sync_skills(cur, course_id, data.get("target_skills") or [])

        db.commit()

        # ── Log activité ──────────────────────────────────────────────────────
        _log(db, user_id, "create_course", f"course:{course_id}")

    except Exception as exc:
        db.rollback()
        current_app.logger.exception("create_course failed")
        return err(str(exc), 500)

    return jsonify({"course_id": course_id}), 201


@bp.route("/courses/<int:course_id>", methods=["GET"])
@jwt_required()
def get_course(course_id: int):
    """Détail complet : course + modules + resources + skills."""
    user_id = get_jwt_identity()
    trainer_id = get_trainer_id(user_id)
    if not trainer_id:
        return err("Formateur introuvable", 404)

    db = get_db()
    with db.cursor() as cur:
        # Course
        cur.execute(
            "SELECT * FROM courses WHERE id = %s AND trainer_id = %s",
            (course_id, trainer_id)
        )
        course = cur.fetchone()
        if not course:
            return err("Formation introuvable", 404)

        # Modules
        cur.execute(
            """SELECT * FROM course_modules
               WHERE course_id = %s ORDER BY sort_order""",
            (course_id,)
        )
        modules = cur.fetchall()

        # Resources pour tous les modules
        cur.execute(
            """SELECT * FROM course_resources
               WHERE course_id = %s ORDER BY module_id, sort_order""",
            (course_id,)
        )
        all_resources = cur.fetchall()

        # Slides + Simulation steps
        cur.execute(
            """SELECT * FROM course_resource_slides
               WHERE course_id = %s ORDER BY resource_id, sort_order""",
            (course_id,)
        )
        all_slides = cur.fetchall()

        cur.execute(
            """SELECT * FROM course_simulation_steps
               WHERE course_id = %s ORDER BY resource_id, sort_order""",
            (course_id,)
        )
        all_steps = cur.fetchall()

        # Skills
        cur.execute(
            """SELECT cs.skill_id, cs.target_level, s.name AS skill_name
               FROM course_skills cs
               JOIN skills s ON s.id = cs.skill_id
               WHERE cs.course_id = %s""",
            (course_id,)
        )
        skills = cur.fetchall()

        # Quiz par resource
        cur.execute(
            """SELECT q.*, GROUP_CONCAT(qq.id) AS q_ids
               FROM quizzes q
               LEFT JOIN quiz_questions qq ON qq.quiz_id = q.id
               WHERE q.course_id = %s
               GROUP BY q.id""",
            (course_id,)
        )
        quizzes = {q["resource_id"]: q for q in cur.fetchall()}

    # ── Assemblage ────────────────────────────────────────────────────────────
    slides_by_res:  dict[int, list] = {}
    for sl in all_slides:
        slides_by_res.setdefault(sl["resource_id"], []).append(sl)

    steps_by_res: dict[int, list] = {}
    for st in all_steps:
        steps_by_res.setdefault(st["resource_id"], []).append(st)

    res_by_module: dict[int, list] = {}
    for r in all_resources:
        r["slides"] = slides_by_res.get(r["id"], [])
        r["simulation_steps"] = steps_by_res.get(r["id"], [])
        if r["id"] in quizzes:
            r["quiz"] = quizzes[r["id"]]
        _serialize_dates(r)
        res_by_module.setdefault(r["module_id"], []).append(r)

    for m in modules:
        m["resources"] = res_by_module.get(m["id"], [])
        _serialize_dates(m)

    course["modules"] = modules
    course["target_skills"] = list(skills)
    course["tags"] = json.loads(course["tags"]) if course["tags"] else []
    _serialize_dates(course)

    return jsonify({"course": course}), 200


@bp.route("/courses/<int:course_id>", methods=["PUT"])
@jwt_required()
def update_course(course_id: int):
    """Mise à jour complète d'une formation (metadata + modules + skills)."""
    user_id = get_jwt_identity()
    trainer_id = get_trainer_id(user_id)
    if not trainer_id:
        return err("Formateur introuvable", 404)

    data = request.get_json(force=True) or {}
    db = get_db()

    # Vérifier ownership
    with db.cursor() as cur:
        cur.execute(
            "SELECT id FROM courses WHERE id = %s AND trainer_id = %s",
            (course_id, trainer_id)
        )
        if not cur.fetchone():
            return err("Formation introuvable", 404)

    tags_json = json.dumps(data.get("tags") or [])

    try:
        with db.cursor() as cur:
            cur.execute(
                """UPDATE courses SET
                   title            = %s,
                   description      = %s,
                   objectives       = %s,
                   expected_outcomes= %s,
                   prerequisites    = %s,
                   target_audience  = %s,
                   level            = %s,
                   format           = %s,
                   estimated_hours  = %s,
                   max_participants = %s,
                   is_confidential  = %s,
                   tags             = %s
                   WHERE id = %s AND trainer_id = %s""",
                (
                    data.get("title", ""),
                    data.get("description", ""),
                    data.get("objectives", ""),
                    data.get("expected_outcomes", ""),
                    data.get("prerequisites", ""),
                    data.get("target_audience", ""),
                    data.get("level", "intermediaire"),
                    data.get("format", "hybride"),
                    int(data.get("estimated_hours") or 8),
                    int(data.get("max_participants") or 20),
                    1 if data.get("is_confidential") else 0,
                    tags_json,
                    course_id, trainer_id,
                )
            )

            # ── Sync modules (upsert) ─────────────────────────────────────────
            if "modules" in data:
                _sync_modules(cur, db, course_id, data["modules"])

            # ── Sync skills ───────────────────────────────────────────────────
            if "target_skills" in data:
                _sync_skills(cur, course_id, data["target_skills"])

        db.commit()
        _log(db, user_id, "update_course", f"course:{course_id}")

    except Exception as exc:
        db.rollback()
        current_app.logger.exception("update_course failed")
        return err(str(exc), 500)

    return jsonify({"updated": True}), 200


@bp.route("/courses/<int:course_id>", methods=["DELETE"])
@jwt_required()
def delete_course(course_id: int):
    """Supprimer une formation (CASCADE sur modules/resources via FK)."""
    user_id = get_jwt_identity()
    trainer_id = get_trainer_id(user_id)
    if not trainer_id:
        return err("Formateur introuvable", 404)

    db = get_db()
    try:
        with db.cursor() as cur:
            cur.execute(
                "DELETE FROM courses WHERE id = %s AND trainer_id = %s",
                (course_id, trainer_id)
            )
            if cur.rowcount == 0:
                return err("Formation introuvable", 404)
        db.commit()
        _log(db, user_id, "delete_course", f"course:{course_id}")
    except Exception as exc:
        db.rollback()
        return err(str(exc), 500)

    return jsonify({"deleted": True}), 200


@bp.route("/courses/<int:course_id>/status", methods=["PUT"])
@jwt_required()
def update_course_status(course_id: int):
    """
    Changer le statut : draft → review → published → archived.
    Le trigger trg_version_on_publish incrémente la version automatiquement.
    """
    user_id = get_jwt_identity()
    trainer_id = get_trainer_id(user_id)
    if not trainer_id:
        return err("Formateur introuvable", 404)

    data = request.get_json(force=True) or {}
    new_status = data.get("status", "")
    if new_status not in VALID_STATUSES:
        return err(f"Statut invalide. Valeurs acceptées : {VALID_STATUSES}")

    db = get_db()
    try:
        with db.cursor() as cur:
            cur.execute(
                """UPDATE courses SET status = %s
                   WHERE id = %s AND trainer_id = %s""",
                (new_status, course_id, trainer_id)
            )
            if cur.rowcount == 0:
                return err("Formation introuvable", 404)
        db.commit()
        _log(db, user_id, f"status_{new_status}", f"course:{course_id}")
    except Exception as exc:
        db.rollback()
        return err(str(exc), 500)

    return jsonify({"status": new_status}), 200


# ══════════════════════════════════════════════════════════════════════════════
# MODULES
# ══════════════════════════════════════════════════════════════════════════════

@bp.route("/courses/<int:course_id>/modules", methods=["POST"])
@jwt_required()
def create_module(course_id: int):
    user_id = get_jwt_identity()
    trainer_id = get_trainer_id(user_id)
    if not trainer_id:
        return err("Formateur introuvable", 404)

    if not _owns_course(trainer_id, course_id):
        return err("Accès refusé", 403)

    data = request.get_json(force=True) or {}
    db = get_db()

    try:
        with db.cursor() as cur:
            module_id = _insert_module(cur, course_id, data)
        db.commit()
    except Exception as exc:
        db.rollback()
        return err(str(exc), 500)

    return jsonify({"module_id": module_id}), 201


@bp.route("/courses/<int:course_id>/modules/<int:module_id>", methods=["PUT"])
@jwt_required()
def update_module(course_id: int, module_id: int):
    user_id = get_jwt_identity()
    trainer_id = get_trainer_id(user_id)
    if not trainer_id:
        return err("Formateur introuvable", 404)

    if not _owns_course(trainer_id, course_id):
        return err("Accès refusé", 403)

    data = request.get_json(force=True) or {}
    db = get_db()

    try:
        with db.cursor() as cur:
            cur.execute(
                """UPDATE course_modules SET
                   title                  = %s,
                   description            = %s,
                   objectives             = %s,
                   sort_order             = %s,
                   duration_minutes       = %s,
                   prerequisite_module_id = %s,
                   is_mandatory           = %s
                   WHERE id = %s AND course_id = %s""",
                (
                    data.get("title", ""),
                    data.get("description", ""),
                    data.get("objectives"),
                    int(data.get("order") or 0),
                    data.get("duration_minutes"),
                    data.get("prerequisite_module_id"),
                    1 if data.get("is_mandatory", True) else 0,
                    module_id, course_id,
                )
            )
            if cur.rowcount == 0:
                return err("Module introuvable", 404)
        db.commit()
    except Exception as exc:
        db.rollback()
        return err(str(exc), 500)

    return jsonify({"updated": True}), 200


@bp.route("/courses/<int:course_id>/modules/<int:module_id>", methods=["DELETE"])
@jwt_required()
def delete_module(course_id: int, module_id: int):
    user_id = get_jwt_identity()
    trainer_id = get_trainer_id(user_id)
    if not trainer_id:
        return err("Formateur introuvable", 404)

    if not _owns_course(trainer_id, course_id):
        return err("Accès refusé", 403)

    db = get_db()
    try:
        with db.cursor() as cur:
            cur.execute(
                "DELETE FROM course_modules WHERE id = %s AND course_id = %s",
                (module_id, course_id)
            )
            if cur.rowcount == 0:
                return err("Module introuvable", 404)
        db.commit()
    except Exception as exc:
        db.rollback()
        return err(str(exc), 500)

    return jsonify({"deleted": True}), 200


@bp.route("/courses/<int:course_id>/modules/reorder", methods=["PUT"])
@jwt_required()
def reorder_modules(course_id: int):
    """Body : { "order": [module_id1, module_id2, …] }"""
    user_id = get_jwt_identity()
    trainer_id = get_trainer_id(user_id)
    if not trainer_id:
        return err("Formateur introuvable", 404)

    if not _owns_course(trainer_id, course_id):
        return err("Accès refusé", 403)

    order: list[int] = (request.get_json(force=True) or {}).get("order", [])
    db = get_db()
    try:
        with db.cursor() as cur:
            for i, mid in enumerate(order):
                cur.execute(
                    "UPDATE course_modules SET sort_order = %s WHERE id = %s AND course_id = %s",
                    (i, mid, course_id)
                )
        db.commit()
    except Exception as exc:
        db.rollback()
        return err(str(exc), 500)

    return jsonify({"reordered": True}), 200


# ══════════════════════════════════════════════════════════════════════════════
# RESOURCES
# ══════════════════════════════════════════════════════════════════════════════

@bp.route("/courses/<int:course_id>/modules/<int:module_id>/resources",
          methods=["POST"])
@jwt_required()
def create_resource(course_id: int, module_id: int):
    """
    Créer une ressource dans un module.
    Pour les types riches (video, pdf…), le contenu est inclus directement.
    """
    user_id = get_jwt_identity()
    trainer_id = get_trainer_id(user_id)
    if not trainer_id:
        return err("Formateur introuvable", 404)

    if not _owns_course(trainer_id, course_id):
        return err("Accès refusé", 403)

    data = request.get_json(force=True) or {}
    if data.get("type") not in RESOURCE_TYPES:
        return err("Type de ressource invalide")

    db = get_db()
    try:
        with db.cursor() as cur:
            resource_id = _insert_resource(cur, course_id, module_id, data)

            # Slides (type=presentation)
            if data.get("slides"):
                _sync_slides(cur, resource_id, course_id, data["slides"])

            # Steps (type=simulation)
            if data.get("simulation_steps"):
                _sync_steps(cur, resource_id, course_id, data["simulation_steps"])

            # Quiz
            if data.get("type") == "quiz" and data.get("quiz"):
                _upsert_quiz(cur, resource_id, course_id, data["quiz"])

        db.commit()
    except Exception as exc:
        db.rollback()
        current_app.logger.exception("create_resource failed")
        return err(str(exc), 500)

    return jsonify({"resource_id": resource_id}), 201


@bp.route("/courses/<int:course_id>/modules/<int:module_id>/resources/<int:resource_id>",
          methods=["GET"])
@jwt_required()
def get_resource(course_id: int, module_id: int, resource_id: int):
    """Détail complet d'une ressource (avec slides, steps, quiz)."""
    user_id = get_jwt_identity()
    trainer_id = get_trainer_id(user_id)
    if not trainer_id:
        return err("Formateur introuvable", 404)

    db = get_db()
    with db.cursor() as cur:
        cur.execute(
            """SELECT * FROM course_resources
               WHERE id = %s AND module_id = %s AND course_id = %s""",
            (resource_id, module_id, course_id)
        )
        resource = cur.fetchone()
        if not resource:
            return err("Ressource introuvable", 404)

        cur.execute(
            "SELECT * FROM course_resource_slides WHERE resource_id = %s ORDER BY sort_order",
            (resource_id,)
        )
        resource["slides"] = cur.fetchall()

        cur.execute(
            "SELECT * FROM course_simulation_steps WHERE resource_id = %s ORDER BY sort_order",
            (resource_id,)
        )
        resource["simulation_steps"] = cur.fetchall()

        cur.execute(
            """SELECT q.*,
                      JSON_ARRAYAGG(
                        JSON_OBJECT(
                          'id', qq.id, 'type', qq.type, 'question', qq.question,
                          'points', qq.points, 'sort_order', qq.sort_order,
                          'explanation', qq.explanation,
                          'options', (
                            SELECT JSON_ARRAYAGG(
                              JSON_OBJECT('id',qo.id,'text',qo.text,
                                         'is_correct',qo.is_correct,
                                         'sort_order',qo.sort_order)
                            ) FROM quiz_options qo WHERE qo.question_id = qq.id
                          )
                        )
                      ) AS questions
               FROM quizzes q
               LEFT JOIN quiz_questions qq ON qq.quiz_id = q.id
               WHERE q.resource_id = %s
               GROUP BY q.id""",
            (resource_id,)
        )
        quiz_row = cur.fetchone()
        if quiz_row:
            quiz_row["questions"] = json.loads(quiz_row["questions"] or "[]")
            resource["quiz"] = quiz_row

    _serialize_dates(resource)
    return jsonify({"resource": resource}), 200


@bp.route("/courses/<int:course_id>/modules/<int:module_id>/resources/<int:resource_id>",
          methods=["PUT"])
@jwt_required()
def update_resource(course_id: int, module_id: int, resource_id: int):
    """
    Mise à jour complète d'une ressource :
    metadata + content + url + slides + simulation_steps + quiz
    """
    user_id = get_jwt_identity()
    trainer_id = get_trainer_id(user_id)
    if not trainer_id:
        return err("Formateur introuvable", 404)

    if not _owns_course(trainer_id, course_id):
        return err("Accès refusé", 403)

    data = request.get_json(force=True) or {}
    db = get_db()

    try:
        with db.cursor() as cur:
            cur.execute(
                """UPDATE course_resources SET
                   title            = %s,
                   description      = %s,
                   duration_minutes = %s,
                   sort_order       = %s,
                   url              = %s,
                   file_name        = %s,
                   file_size        = %s,
                   content          = %s,
                   is_mandatory     = %s
                   WHERE id = %s AND module_id = %s AND course_id = %s""",
                (
                    data.get("title", ""),
                    data.get("description"),
                    data.get("duration_minutes"),
                    int(data.get("order") or 0),
                    data.get("url") or data.get("file_url"),
                    data.get("file_name"),
                    data.get("file_size"),
                    data.get("content"),
                    1 if data.get("is_mandatory", True) else 0,
                    resource_id, module_id, course_id,
                )
            )
            if cur.rowcount == 0:
                return err("Ressource introuvable", 404)

            # Slides
            if "slides" in data:
                _sync_slides(cur, resource_id, course_id, data["slides"])

            # Simulation steps
            if "simulation_steps" in data:
                _sync_steps(cur, resource_id, course_id, data["simulation_steps"])

            # Quiz
            if data.get("type") == "quiz" and "quiz" in data:
                _upsert_quiz(cur, resource_id, course_id, data["quiz"])

        db.commit()
    except Exception as exc:
        db.rollback()
        current_app.logger.exception("update_resource failed")
        return err(str(exc), 500)

    return jsonify({"updated": True}), 200


@bp.route("/courses/<int:course_id>/modules/<int:module_id>/resources/<int:resource_id>",
          methods=["DELETE"])
@jwt_required()
def delete_resource(course_id: int, module_id: int, resource_id: int):
    """Supprimer une ressource (CASCADE sur slides, steps, quiz via FK)."""
    user_id = get_jwt_identity()
    trainer_id = get_trainer_id(user_id)
    if not trainer_id:
        return err("Formateur introuvable", 404)

    if not _owns_course(trainer_id, course_id):
        return err("Accès refusé", 403)

    db = get_db()
    try:
        with db.cursor() as cur:
            # Supprimer le fichier physique si stocké localement
            cur.execute(
                "SELECT url FROM course_resources WHERE id = %s", (resource_id,)
            )
            row = cur.fetchone()
            if row and row["url"]:
                _try_delete_file(row["url"])

            cur.execute(
                "DELETE FROM course_resources WHERE id = %s AND module_id = %s AND course_id = %s",
                (resource_id, module_id, course_id)
            )
            if cur.rowcount == 0:
                return err("Ressource introuvable", 404)
        db.commit()
    except Exception as exc:
        db.rollback()
        return err(str(exc), 500)

    return jsonify({"deleted": True}), 200


# ══════════════════════════════════════════════════════════════════════════════
# SLIDES
# ══════════════════════════════════════════════════════════════════════════════

@bp.route("/resources/<int:resource_id>/slides", methods=["POST"])
@jwt_required()
def create_slide(resource_id: int):
    data = request.get_json(force=True) or {}
    db = get_db()
    res = _get_resource_or_404(db, resource_id)
    if isinstance(res, tuple):
        return res

    try:
        with db.cursor() as cur:
            cur.execute(
                """INSERT INTO course_resource_slides
                   (resource_id, course_id, title, content, layout,
                    background_color, image_url, sort_order)
                   VALUES (%s,%s,%s,%s,%s,%s,%s,%s)""",
                (
                    resource_id, res["course_id"],
                    data.get("title", ""),
                    data.get("content", ""),
                    data.get("layout", "content"),
                    data.get("background_color"),
                    data.get("image_url"),
                    int(data.get("order") or 0),
                )
            )
            slide_id = cur.lastrowid
        db.commit()
    except Exception as exc:
        db.rollback()
        return err(str(exc), 500)

    return jsonify({"slide_id": slide_id}), 201


@bp.route("/resources/<int:resource_id>/slides/<int:slide_id>", methods=["PUT"])
@jwt_required()
def update_slide(resource_id: int, slide_id: int):
    data = request.get_json(force=True) or {}
    db = get_db()
    try:
        with db.cursor() as cur:
            cur.execute(
                """UPDATE course_resource_slides SET
                   title = %s, content = %s, layout = %s,
                   background_color = %s, image_url = %s, sort_order = %s
                   WHERE id = %s AND resource_id = %s""",
                (
                    data.get("title", ""),
                    data.get("content", ""),
                    data.get("layout", "content"),
                    data.get("background_color"),
                    data.get("image_url"),
                    int(data.get("order") or 0),
                    slide_id, resource_id,
                )
            )
            if cur.rowcount == 0:
                return err("Diapositive introuvable", 404)
        db.commit()
    except Exception as exc:
        db.rollback()
        return err(str(exc), 500)

    return jsonify({"updated": True}), 200


@bp.route("/resources/<int:resource_id>/slides/<int:slide_id>", methods=["DELETE"])
@jwt_required()
def delete_slide(resource_id: int, slide_id: int):
    db = get_db()
    try:
        with db.cursor() as cur:
            cur.execute(
                "DELETE FROM course_resource_slides WHERE id = %s AND resource_id = %s",
                (slide_id, resource_id)
            )
            if cur.rowcount == 0:
                return err("Diapositive introuvable", 404)
        db.commit()
    except Exception as exc:
        db.rollback()
        return err(str(exc), 500)
    return jsonify({"deleted": True}), 200


@bp.route("/resources/<int:resource_id>/slides/reorder", methods=["PUT"])
@jwt_required()
def reorder_slides(resource_id: int):
    """Body : { "order": [slide_id1, slide_id2, …] }"""
    order: list[int] = (request.get_json(force=True) or {}).get("order", [])
    db = get_db()
    try:
        with db.cursor() as cur:
            for i, sid in enumerate(order):
                cur.execute(
                    "UPDATE course_resource_slides SET sort_order = %s WHERE id = %s AND resource_id = %s",
                    (i, sid, resource_id)
                )
        db.commit()
    except Exception as exc:
        db.rollback()
        return err(str(exc), 500)
    return jsonify({"reordered": True}), 200


# ══════════════════════════════════════════════════════════════════════════════
# SIMULATION STEPS
# ══════════════════════════════════════════════════════════════════════════════

@bp.route("/resources/<int:resource_id>/steps", methods=["POST"])
@jwt_required()
def create_step(resource_id: int):
    data = request.get_json(force=True) or {}
    db = get_db()
    res = _get_resource_or_404(db, resource_id)
    if isinstance(res, tuple):
        return res

    try:
        with db.cursor() as cur:
            cur.execute(
                """INSERT INTO course_simulation_steps
                   (resource_id, course_id, title, instruction,
                    expected_action, hint, image_url, sort_order)
                   VALUES (%s,%s,%s,%s,%s,%s,%s,%s)""",
                (
                    resource_id, res["course_id"],
                    data.get("title", ""),
                    data.get("instruction", ""),
                    data.get("expected_action"),
                    data.get("hint"),
                    data.get("image_url"),
                    int(data.get("order") or 0),
                )
            )
            step_id = cur.lastrowid
        db.commit()
    except Exception as exc:
        db.rollback()
        return err(str(exc), 500)

    return jsonify({"step_id": step_id}), 201


@bp.route("/resources/<int:resource_id>/steps/<int:step_id>", methods=["PUT"])
@jwt_required()
def update_step(resource_id: int, step_id: int):
    data = request.get_json(force=True) or {}
    db = get_db()
    try:
        with db.cursor() as cur:
            cur.execute(
                """UPDATE course_simulation_steps SET
                   title = %s, instruction = %s, expected_action = %s,
                   hint = %s, image_url = %s, sort_order = %s
                   WHERE id = %s AND resource_id = %s""",
                (
                    data.get("title", ""),
                    data.get("instruction", ""),
                    data.get("expected_action"),
                    data.get("hint"),
                    data.get("image_url"),
                    int(data.get("order") or 0),
                    step_id, resource_id,
                )
            )
            if cur.rowcount == 0:
                return err("Étape introuvable", 404)
        db.commit()
    except Exception as exc:
        db.rollback()
        return err(str(exc), 500)
    return jsonify({"updated": True}), 200


@bp.route("/resources/<int:resource_id>/steps/<int:step_id>", methods=["DELETE"])
@jwt_required()
def delete_step(resource_id: int, step_id: int):
    db = get_db()
    try:
        with db.cursor() as cur:
            cur.execute(
                "DELETE FROM course_simulation_steps WHERE id = %s AND resource_id = %s",
                (step_id, resource_id)
            )
            if cur.rowcount == 0:
                return err("Étape introuvable", 404)
        db.commit()
    except Exception as exc:
        db.rollback()
        return err(str(exc), 500)
    return jsonify({"deleted": True}), 200


@bp.route("/resources/<int:resource_id>/steps/reorder", methods=["PUT"])
@jwt_required()
def reorder_steps(resource_id: int):
    order: list[int] = (request.get_json(force=True) or {}).get("order", [])
    db = get_db()
    try:
        with db.cursor() as cur:
            for i, sid in enumerate(order):
                cur.execute(
                    "UPDATE course_simulation_steps SET sort_order = %s WHERE id = %s AND resource_id = %s",
                    (i, sid, resource_id)
                )
        db.commit()
    except Exception as exc:
        db.rollback()
        return err(str(exc), 500)
    return jsonify({"reordered": True}), 200


# ══════════════════════════════════════════════════════════════════════════════
# QUIZ  (intégration QuizBuilder)
# ══════════════════════════════════════════════════════════════════════════════

@bp.route("/resources/<int:resource_id>/quiz", methods=["GET"])
@jwt_required()
def get_quiz(resource_id: int):
    """Retourne le quiz avec toutes ses questions et options."""
    db = get_db()
    with db.cursor() as cur:
        cur.execute(
            "SELECT * FROM quizzes WHERE resource_id = %s", (resource_id,)
        )
        quiz = cur.fetchone()
        if not quiz:
            return err("Quiz introuvable", 404)

        cur.execute(
            "SELECT * FROM quiz_questions WHERE quiz_id = %s ORDER BY sort_order",
            (quiz["id"],)
        )
        questions = cur.fetchall()
        for q in questions:
            cur.execute(
                "SELECT * FROM quiz_options WHERE question_id = %s ORDER BY sort_order",
                (q["id"],)
            )
            q["options"] = cur.fetchall()
            q["pairs"] = json.loads(q["pairs"]) if q.get("pairs") else []

        quiz["questions"] = questions

    _serialize_dates(quiz)
    return jsonify({"quiz": quiz}), 200


@bp.route("/resources/<int:resource_id>/quiz", methods=["POST"])
@jwt_required()
def create_or_replace_quiz(resource_id: int):
    """
    Crée ou remplace entièrement le quiz d'une ressource.
    Body : { quiz_meta, questions: [{ type, question, points, options, pairs, … }] }
    """
    data = request.get_json(force=True) or {}
    db = get_db()
    res = _get_resource_or_404(db, resource_id)
    if isinstance(res, tuple):
        return res

    try:
        with db.cursor() as cur:
            quiz_id = _upsert_quiz(cur, resource_id, res["course_id"], data)
        db.commit()
    except Exception as exc:
        db.rollback()
        current_app.logger.exception("create_quiz failed")
        return err(str(exc), 500)

    return jsonify({"quiz_id": quiz_id}), 201


@bp.route("/resources/<int:resource_id>/quiz", methods=["PUT"])
@jwt_required()
def update_quiz(resource_id: int):
    """Mise à jour des paramètres du quiz (sans toucher aux questions)."""
    data = request.get_json(force=True) or {}
    db = get_db()
    try:
        with db.cursor() as cur:
            cur.execute(
                """UPDATE quizzes SET
                   title              = %s,
                   description        = %s,
                   time_limit_minutes = %s,
                   max_attempts       = %s,
                   min_score_percent  = %s,
                   shuffle_questions  = %s,
                   shuffle_options    = %s,
                   show_feedback      = %s
                   WHERE resource_id = %s""",
                (
                    data.get("title", ""),
                    data.get("description"),
                    data.get("time_limit_minutes"),
                    int(data.get("max_attempts") or 3),
                    int(data.get("min_score_percent") or 70),
                    1 if data.get("shuffle_questions") else 0,
                    1 if data.get("shuffle_options", True) else 0,
                    1 if data.get("show_feedback", True) else 0,
                    resource_id,
                )
            )
            if cur.rowcount == 0:
                return err("Quiz introuvable", 404)
        db.commit()
    except Exception as exc:
        db.rollback()
        return err(str(exc), 500)
    return jsonify({"updated": True}), 200


@bp.route("/resources/<int:resource_id>/quiz", methods=["DELETE"])
@jwt_required()
def delete_quiz(resource_id: int):
    db = get_db()
    try:
        with db.cursor() as cur:
            cur.execute(
                "DELETE FROM quizzes WHERE resource_id = %s", (resource_id,)
            )
            if cur.rowcount == 0:
                return err("Quiz introuvable", 404)
        db.commit()
    except Exception as exc:
        db.rollback()
        return err(str(exc), 500)
    return jsonify({"deleted": True}), 200


# ══════════════════════════════════════════════════════════════════════════════
# COURSE SKILLS
# ══════════════════════════════════════════════════════════════════════════════

@bp.route("/courses/<int:course_id>/skills", methods=["PUT"])
@jwt_required()
def sync_course_skills(course_id: int):
    """
    Remplace les compétences ciblées.
    Body : { "target_skills": [{ skill_id, target_level }] }
    """
    user_id = get_jwt_identity()
    trainer_id = get_trainer_id(user_id)
    if not trainer_id:
        return err("Formateur introuvable", 404)

    if not _owns_course(trainer_id, course_id):
        return err("Accès refusé", 403)

    data = request.get_json(force=True) or {}
    skills = data.get("target_skills") or []
    db = get_db()

    try:
        with db.cursor() as cur:
            _sync_skills(cur, course_id, skills)
        db.commit()
    except Exception as exc:
        db.rollback()
        return err(str(exc), 500)

    return jsonify({"synced": len(skills)}), 200


# ══════════════════════════════════════════════════════════════════════════════
# HELPERS PRIVÉS
# ══════════════════════════════════════════════════════════════════════════════

def _owns_course(trainer_id: int, course_id: int) -> bool:
    db = get_db()
    with db.cursor() as cur:
        cur.execute(
            "SELECT id FROM courses WHERE id = %s AND trainer_id = %s",
            (course_id, trainer_id)
        )
        return cur.fetchone() is not None


def _get_resource_or_404(db, resource_id: int):
    with db.cursor() as cur:
        cur.execute(
            "SELECT id, course_id, module_id FROM course_resources WHERE id = %s",
            (resource_id,)
        )
        row = cur.fetchone()
    if not row:
        return err("Ressource introuvable", 404)
    return row


def _insert_module(cur, course_id: int, data: dict) -> int:
    cur.execute(
        """INSERT INTO course_modules
           (course_id, title, description, objectives,
            sort_order, duration_minutes, prerequisite_module_id, is_mandatory)
           VALUES (%s,%s,%s,%s,%s,%s,%s,%s)""",
        (
            course_id,
            data.get("title", ""),
            data.get("description", ""),
            data.get("objectives"),
            int(data.get("order") or 0),
            data.get("duration_minutes"),
            data.get("prerequisite_module_id"),
            1 if data.get("is_mandatory", True) else 0,
        )
    )
    module_id = cur.lastrowid

    for res in (data.get("resources") or []):
        rid = _insert_resource(cur, course_id, module_id, res)
        if res.get("slides"):
            _sync_slides(cur, rid, course_id, res["slides"])
        if res.get("simulation_steps"):
            _sync_steps(cur, rid, course_id, res["simulation_steps"])
        if res.get("type") == "quiz" and res.get("quiz"):
            _upsert_quiz(cur, rid, course_id, res["quiz"])

    return module_id


def _insert_resource(cur, course_id: int, module_id: int, data: dict) -> int:
    cur.execute(
        """INSERT INTO course_resources
           (module_id, course_id, title, type, url, file_name, file_size,
            content, description, duration_minutes, sort_order, is_mandatory)
           VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
        (
            module_id, course_id,
            data.get("title", ""),
            data.get("type", "text"),
            data.get("url") or data.get("file_url"),
            data.get("file_name"),
            data.get("file_size"),
            data.get("content"),
            data.get("description"),
            data.get("duration_minutes"),
            int(data.get("order") or 0),
            1 if data.get("is_mandatory", True) else 0,
        )
    )
    return cur.lastrowid


def _sync_modules(cur, db, course_id: int, modules: list[dict]):
    """Upsert des modules reçus du frontend (full-replace par course)."""
    # Récupère les IDs existants
    cur.execute(
        "SELECT id FROM course_modules WHERE course_id = %s", (course_id,)
    )
    existing_ids = {r["id"] for r in cur.fetchall()}
    incoming_ids = set()

    for mod in modules:
        mid = mod.get("db_id")  # id réel MySQL (absent = nouveau)
        if mid and mid in existing_ids:
            # UPDATE
            cur.execute(
                """UPDATE course_modules SET
                   title = %s, description = %s, objectives = %s,
                   sort_order = %s, duration_minutes = %s
                   WHERE id = %s AND course_id = %s""",
                (
                    mod.get("title", ""), mod.get("description", ""),
                    mod.get("objectives"), int(mod.get("order") or 0),
                    mod.get("duration_minutes"), mid, course_id,
                )
            )
            incoming_ids.add(mid)
        else:
            mid = _insert_module(cur, course_id, mod)
            incoming_ids.add(mid)

        # Sync resources du module
        if "resources" in mod:
            _sync_resources(cur, course_id, mid, mod["resources"])

    # Supprimer les modules supprimés côté frontend
    to_delete = existing_ids - incoming_ids
    for dead_id in to_delete:
        cur.execute(
            "DELETE FROM course_modules WHERE id = %s AND course_id = %s",
            (dead_id, course_id)
        )


def _sync_resources(cur, course_id: int, module_id: int, resources: list[dict]):
    cur.execute(
        "SELECT id FROM course_resources WHERE module_id = %s AND course_id = %s",
        (module_id, course_id)
    )
    existing_ids = {r["id"] for r in cur.fetchall()}
    incoming_ids = set()

    for res in resources:
        rid = res.get("db_id")
        if rid and rid in existing_ids:
            cur.execute(
                """UPDATE course_resources SET
                   title = %s, description = %s, duration_minutes = %s,
                   sort_order = %s, url = %s, file_name = %s, file_size = %s,
                   content = %s
                   WHERE id = %s""",
                (
                    res.get("title", ""), res.get("description"),
                    res.get("duration_minutes"), int(res.get("order") or 0),
                    res.get("url") or res.get("file_url"),
                    res.get("file_name"), res.get("file_size"),
                    res.get("content"), rid,
                )
            )
            incoming_ids.add(rid)
        else:
            rid = _insert_resource(cur, course_id, module_id, res)
            incoming_ids.add(rid)

        if "slides" in res:
            _sync_slides(cur, rid, course_id, res["slides"])
        if "simulation_steps" in res:
            _sync_steps(cur, rid, course_id, res["simulation_steps"])
        if res.get("type") == "quiz" and res.get("quiz"):
            _upsert_quiz(cur, rid, course_id, res["quiz"])

    to_delete = existing_ids - incoming_ids
    for dead_id in to_delete:
        cur.execute("DELETE FROM course_resources WHERE id = %s", (dead_id,))


def _sync_slides(cur, resource_id: int, course_id: int, slides: list[dict]):
    cur.execute(
        "DELETE FROM course_resource_slides WHERE resource_id = %s", (resource_id,)
    )
    for i, sl in enumerate(slides):
        cur.execute(
            """INSERT INTO course_resource_slides
               (resource_id, course_id, title, content, layout,
                background_color, image_url, sort_order)
               VALUES (%s,%s,%s,%s,%s,%s,%s,%s)""",
            (
                resource_id, course_id,
                sl.get("title", ""), sl.get("content", ""),
                sl.get("layout", "content"),
                sl.get("background_color"),
                sl.get("image_url"), i,
            )
        )


def _sync_steps(cur, resource_id: int, course_id: int, steps: list[dict]):
    cur.execute(
        "DELETE FROM course_simulation_steps WHERE resource_id = %s", (resource_id,)
    )
    for i, st in enumerate(steps):
        cur.execute(
            """INSERT INTO course_simulation_steps
               (resource_id, course_id, title, instruction,
                expected_action, hint, image_url, sort_order)
               VALUES (%s,%s,%s,%s,%s,%s,%s,%s)""",
            (
                resource_id, course_id,
                st.get("title", ""), st.get("instruction", ""),
                st.get("expected_action"), st.get("hint"),
                st.get("image_url"), i,
            )
        )


def _upsert_quiz(cur, resource_id: int, course_id: int, data: dict) -> int:
    """Crée ou remplace complètement le quiz (questions + options)."""
    cur.execute(
        "SELECT id FROM quizzes WHERE resource_id = %s", (resource_id,)
    )
    existing = cur.fetchone()

    if existing:
        quiz_id = existing["id"]
        cur.execute(
            """UPDATE quizzes SET
               title = %s, description = %s, time_limit_minutes = %s,
               max_attempts = %s, min_score_percent = %s,
               shuffle_questions = %s, shuffle_options = %s, show_feedback = %s
               WHERE id = %s""",
            (
                data.get("title", "Quiz"),
                data.get("description"),
                data.get("time_limit_minutes"),
                int(data.get("max_attempts") or 3),
                int(data.get("min_score_percent") or 70),
                1 if data.get("shuffle_questions") else 0,
                1 if data.get("shuffle_options", True) else 0,
                1 if data.get("show_feedback", True) else 0,
                quiz_id,
            )
        )
        # Supprimer les anciennes questions (CASCADE sur options)
        cur.execute("DELETE FROM quiz_questions WHERE quiz_id = %s", (quiz_id,))
    else:
        cur.execute(
            """INSERT INTO quizzes
               (resource_id, course_id, title, description, time_limit_minutes,
                max_attempts, min_score_percent, shuffle_questions,
                shuffle_options, show_feedback)
               VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
            (
                resource_id, course_id,
                data.get("title", "Quiz"),
                data.get("description"),
                data.get("time_limit_minutes"),
                int(data.get("max_attempts") or 3),
                int(data.get("min_score_percent") or 70),
                1 if data.get("shuffle_questions") else 0,
                1 if data.get("shuffle_options", True) else 0,
                1 if data.get("show_feedback", True) else 0,
            )
        )
        quiz_id = cur.lastrowid

    # Insérer les nouvelles questions + options
    for i, q in enumerate(data.get("questions") or []):
        cur.execute(
            """INSERT INTO quiz_questions
               (quiz_id, type, question, blank_text, correct_answer,
                explanation, points, time_limit, sort_order, pairs)
               VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
            (
                quiz_id,
                q.get("type", "qcm"),
                q.get("question", ""),
                q.get("blank_text"),
                q.get("correct_answer"),
                q.get("explanation"),
                int(q.get("points") or 1),
                q.get("time_limit"),
                i,
                json.dumps(q["pairs"]) if q.get("pairs") else None,
            )
        )
        question_id = cur.lastrowid

        for j, opt in enumerate(q.get("options") or []):
            cur.execute(
                """INSERT INTO quiz_options
                   (question_id, text, is_correct, explanation, sort_order)
                   VALUES (%s,%s,%s,%s,%s)""",
                (
                    question_id,
                    opt.get("text", ""),
                    1 if opt.get("is_correct") else 0,
                    opt.get("explanation"),
                    j,
                )
            )

    return quiz_id


def _sync_skills(cur, course_id: int, skills: list[dict]):
    """Remplace les compétences ciblées d'une formation."""
    cur.execute("DELETE FROM course_skills WHERE course_id = %s", (course_id,))
    for sk in skills:
        if not sk.get("skill_id"):
            continue
        cur.execute(
            """INSERT IGNORE INTO course_skills (course_id, skill_id, target_level)
               VALUES (%s,%s,%s)""",
            (course_id, sk["skill_id"], int(sk.get("target_level") or 3))
        )


def _serialize_dates(d: dict):
    """Convertit les objets datetime en str ISO pour la sérialisation JSON."""
    for k, v in d.items():
        if isinstance(v, datetime):
            d[k] = v.isoformat()


def _log(db, user_id: int, action: str, target: str):
    try:
        with db.cursor() as cur:
            cur.execute(
                "INSERT INTO activity_logs (user_id, action, target) VALUES (%s,%s,%s)",
                (user_id, action, target)
            )
        db.commit()
    except Exception:
        pass  # Les logs ne doivent pas faire échouer la requête principale


def _try_delete_file(url: str):
    """Supprime le fichier local si l'URL pointe vers notre serveur."""
    base = current_app.config.get("STATIC_BASE_URL", "/static/uploads")
    upload_folder = current_app.config.get("UPLOAD_FOLDER", "uploads")
    if url.startswith(base):
        rel = url[len(base):].lstrip("/")
        full = os.path.join(upload_folder, rel)
        if os.path.exists(full):
            try:
                os.remove(full)
            except OSError:
                pass


# ══════════════════════════════════════════════════════════════════════════════
# Enregistrement dans app.py
# ══════════════════════════════════════════════════════════════════════════════
#
#   from trainer_content_routes import bp as trainer_content_bp
#   app.register_blueprint(trainer_content_bp)
#   app.teardown_appcontext(close_db)
#
#   app.config.update(
#       MYSQL_HOST      = "localhost",
#       MYSQL_USER      = "root",
#       MYSQL_PASSWORD  = "",
#       MYSQL_DB        = "skill4nova",
#       UPLOAD_FOLDER   = "uploads",
#       STATIC_BASE_URL = "/static/uploads",
#       MAX_CONTENT_LENGTH = 500 * 1024 * 1024,
#   )
#
#   # Servir les fichiers uploadés en dev
#   from flask import send_from_directory
#   @app.route("/static/uploads/<path:filename>")
#   def serve_upload(filename):
#       return send_from_directory("uploads", filename)