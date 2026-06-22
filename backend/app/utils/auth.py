from functools import wraps

from flask import g, jsonify
from flask_jwt_extended import get_jwt_identity, jwt_required

from app.extensions import fetch_one



def get_current_user() -> dict | None:
    if hasattr(g, "current_user"):
        return g.current_user
    identity = get_jwt_identity()
    if identity is None:
        return None
    return fetch_one("SELECT * FROM users WHERE id = %s", (int(identity),))


def jwt_user_required(fn):
    """Runs after JWT validation; loads User into g.current_user."""

    @wraps(fn)
    @jwt_required()
    def wrapper(*args, **kwargs):
        uid = get_jwt_identity()
        user = fetch_one("SELECT * FROM users WHERE id = %s", (int(uid),))
        if not user:
            return jsonify({"error": "User not found"}), 401
        g.current_user = user
        return fn(*args, **kwargs)

    return wrapper


def role_required(*allowed_roles: str):
    def decorator(fn):
        @wraps(fn)
        @jwt_user_required
        def wrapper(*args, **kwargs):
            user_role = g.current_user.get("role") if isinstance(g.current_user, dict) else getattr(g.current_user, "role", None)
            if user_role not in allowed_roles:
                return jsonify({"error": "Insufficient permissions"}), 403
            return fn(*args, **kwargs)

        return wrapper

    return decorator
