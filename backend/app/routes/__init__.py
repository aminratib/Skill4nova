from flask import Flask

# from app.routes.admin import admin_bp
from app.routes.auth import auth_bp
from app.routes.employee import employee_bp
from app.routes.hr import hr_bp
from app.routes.public import public_bp
from app.routes.trainer import trainer_bp
from app.routes.training_requests_routes import training_bp
from app.routes.trainer_content_routes import bp as trainer_content_bp


def register_routes(app: Flask) -> None:
    app.register_blueprint(auth_bp, url_prefix="/auth")
    app.register_blueprint(employee_bp, url_prefix="/employee")
    app.register_blueprint(hr_bp, url_prefix="/hr")
    app.register_blueprint(public_bp, url_prefix="/public")
    app.register_blueprint(trainer_bp, url_prefix="/trainer")
    app.register_blueprint(training_bp, url_prefix="/training")
    app.register_blueprint(trainer_content_bp)
    
    # Lazy import - register interconnect_bp AFTER db is initialized
    from app.routes.interconnect import interconnect_bp
    app.register_blueprint(interconnect_bp, url_prefix="")
    from app.routes.admin_routes import admin_bp
    app.register_blueprint(admin_bp, url_prefix="/admin")
