import os
from flask import Flask, request, jsonify, send_from_directory


def create_app(config_name: str | None = None) -> Flask:
    app = Flask(__name__)
    cfg_name = config_name or os.environ.get("FLASK_ENV", "development")

    from app.config import config_by_name
    app.config.from_object(config_by_name.get(cfg_name, config_by_name["default"]))

    # ── Extensions ─────────────────────────────────────────────────────────────
    from app.extensions import jwt, cors, init_mysql_pool
    jwt.init_app(app)
    init_mysql_pool()

    # ── CORS ────────────────────────────────────────────────────────────────────
    origins = os.environ.get(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000",
    ).split(",")

    cors.init_app(app, resources={
        r"/*": {
            "origins":             [o.strip() for o in origins if o.strip()],
            "methods":             ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
            "allow_headers":       ["Content-Type", "Authorization", "X-Requested-With"],
            "supports_credentials": True,
        }
    })

    app.config.setdefault("JWT_TOKEN_LOCATION", ["headers"])

    # ── MySQL / uploads ─────────────────────────────────────────────────────────
    app.config.setdefault("MYSQL_HOST",          os.environ.get("MYSQL_HOST",     "localhost"))
    app.config.setdefault("MYSQL_USER",          os.environ.get("MYSQL_USER",     "root"))
    app.config.setdefault("MYSQL_PASSWORD",      os.environ.get("MYSQL_PASSWORD", ""))
    app.config.setdefault("MYSQL_DB",            os.environ.get("MYSQL_DB",       "skill4nova"))
    app.config.setdefault("UPLOAD_FOLDER",       os.environ.get("UPLOAD_FOLDER",  "uploads"))
    app.config.setdefault("STATIC_BASE_URL",     "/static/uploads")
    app.config.setdefault("MAX_CONTENT_LENGTH",  500 * 1024 * 1024)

    # ── Teardown DB ─────────────────────────────────────────────────────────────
    from app.routes.trainer_content_routes import close_db
    app.teardown_appcontext(close_db)

    # ── Preflight OPTIONS ───────────────────────────────────────────────────────
    @app.before_request
    def handle_preflight():
        if request.method == "OPTIONS":
            return jsonify({"status": "ok"}), 200

    # ── Health check ────────────────────────────────────────────────────────────
    @app.get("/health")
    def health():
        return {"status": "ok", "service": "skill4nova-api"}, 200

    # ── Fichiers uploadés (dev) ─────────────────────────────────────────────────
    @app.route("/static/uploads/<path:filename>")
    def serve_upload(filename):
        upload_dir = os.path.join(app.root_path, "..", app.config["UPLOAD_FOLDER"])
        return send_from_directory(os.path.abspath(upload_dir), filename)

    # ── Blueprints (admin_bp is registered inside register_routes) ─────────────
    from app.routes import register_routes
    register_routes(app)

    return app