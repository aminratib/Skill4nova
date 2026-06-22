from flask import Blueprint, jsonify, request

from app.extensions import execute_query

public_bp = Blueprint("public", __name__)


@public_bp.post("/contact")
def contact_submit():
    data = request.get_json() or {}
    if not data.get("name") or not data.get("email") or not data.get("message"):
        return jsonify({"error": "name, email and message are required"}), 400

    execute_query(
        """
        CREATE TABLE IF NOT EXISTS contact_messages (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            email VARCHAR(255) NOT NULL,
            message TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
        """
    )
    result = execute_query(
        "INSERT INTO contact_messages (name, email, message) VALUES (%s, %s, %s)",
        (data["name"], data["email"], data["message"]),
    )
    if not result.get("success"):
        return jsonify(result), 500
    return jsonify({"message": "Message sent"}), 201
