from flask import Blueprint, jsonify, request, g
from app.extensions import execute_query, fetch_all, fetch_one
from app.utils.auth import jwt_user_required, role_required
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

admin_bp = Blueprint("admin", __name__)

