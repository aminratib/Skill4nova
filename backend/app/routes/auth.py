from flask import Blueprint, jsonify, request
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
from marshmallow import ValidationError
from werkzeug.security import check_password_hash, generate_password_hash

from app.extensions import execute_query, fetch_one
from app.schemas import LoginSchema, RegisterSchema

auth_bp = Blueprint("auth", __name__)


@auth_bp.route("/register", methods=["POST"])
def register():
    try:
        data = RegisterSchema().load(request.get_json() or {})
    except ValidationError as err:
        return jsonify({"errors": err.messages}), 400

    email = data["email"].lower().strip()

    if fetch_one("SELECT id FROM users WHERE email = %s", (email,)):
        return jsonify({"error": "Email already registered"}), 409

    role = data.get("role", "EMPLOYEE").upper()

    if role == "ADMIN":
        return jsonify({"error": "Admin registration is not allowed publicly"}), 403

    password_hash = generate_password_hash(data["password"])

    result = execute_query(
        "INSERT INTO users (name, email, password_hash, role, status) VALUES (%s,%s,%s,%s,%s)",
        (data["name"], email, password_hash, role, "active")
    )

    if not result["success"]:
        return jsonify(result), 500

    user_id = result["lastrowid"]

    # ✅ Le rôle est inclus dans les claims JWT
    token = create_access_token(
        identity=str(user_id),
        additional_claims={"role": role}
    )

    return jsonify({
        "user":         {"id": user_id, "name": data["name"], "email": email, "role": role},
        "access_token": token,
    }), 201


@auth_bp.route("/login", methods=["POST"])
def login():
    try:
        data = LoginSchema().load(request.get_json() or {})
    except ValidationError as err:
        return jsonify({"errors": err.messages}), 400

    email = data["email"].lower().strip()
    user  = fetch_one("SELECT * FROM users WHERE email = %s", (email,))

    if not user or not check_password_hash(user["password_hash"], data["password"]):
        return jsonify({"error": "Invalid credentials"}), 401

    if user["status"] == "inactive":
        return jsonify({"error": "Compte désactivé. Contactez un administrateur."}), 403

    # ✅ Le rôle est inclus dans les claims JWT
    token = create_access_token(
        identity=str(user["id"]),
        additional_claims={"role": user["role"]}
    )

    return jsonify({
        "user": {
            "id":     user["id"],
            "name":   user["name"],
            "email":  user["email"],
            "role":   user["role"],
            "status": user["status"],
        },
        "access_token": token,
    }), 200


@auth_bp.route("/me", methods=["GET"])
@jwt_required()
def me():
    user_id = get_jwt_identity()
    user = fetch_one(
        """SELECT u.id, u.name, u.email, u.role, u.status,
                  up.avatar_url, up.department, up.phone
           FROM users u
           LEFT JOIN user_profiles up ON up.user_id = u.id
           WHERE u.id = %s""",
        (user_id,)
    )
    if not user:
        return jsonify({"error": "Utilisateur introuvable"}), 404
    return jsonify({"user": user}), 200


@auth_bp.route("/logout", methods=["POST"])
def logout():
    return jsonify({"message": "Logged out"}), 200