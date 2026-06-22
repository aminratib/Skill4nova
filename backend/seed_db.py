import json
import os
from datetime import datetime, timedelta, date
import random
from werkzeug.security import generate_password_hash

from run import app
from app.extensions import db
from app.models import (
    User, Company, Job, Skill, JobSkill, Employee, EmployeeSkill,
    Trainer, TrainingRequest, Training, EmployeeTraining, Resource, Evaluation,
    UserRole, UserStatus, TrainingStatus, EmployeeTrainingStatus, TrainingRequestStatus, ResourceType
)


def seed():
    with app.app_context():
        print("Nettoyage de la base de données...")
        db.drop_all()
        db.create_all()

        print("1. Création de l'Entreprise et du compte Admin...")
        # ADMIN
        admin = User(
            name="Super Admin",
            email="admin@skill4nova.com",
            password_hash=generate_password_hash("Admin@123"),
            role=UserRole.ADMIN.value,
            status=UserStatus.ACTIVE.value,
            created_at=datetime.utcnow() - timedelta(days=90)
        )
        db.session.add(admin)

        # COMPANY
        company = Company(
            name="TechNova Corp",
            industry="IT Services",
            address="123 Innovation Drive",
            city="Paris",
            invite_code="TN-2026-XYZ",
            created_at=datetime.utcnow() - timedelta(days=60)
        )
        db.session.add(company)
        db.session.flush()

        print("2. Création du compte RH Manager...")
        hr = User(
            name="Sophie RH",
            email="rh@technova.com",
            password_hash=generate_password_hash("RH@123"),
            role=UserRole.HR_MANAGER.value,
            status=UserStatus.ACTIVE.value,
            company_id=company.id,
            justification_document="rh_certif_valide.pdf",
            created_at=datetime.utcnow() - timedelta(days=58)
        )
        db.session.add(hr)

        print("3. Création du compte Formateur (Trainer)...")
        trainer_user = User(
            name="Marc Formateur",
            email="marc@training-expert.com",
            password_hash=generate_password_hash("Trainer@123"),
            role=UserRole.TRAINER.value,
            status=UserStatus.ACTIVE.value,
            created_at=datetime.utcnow() - timedelta(days=45)
        )
        db.session.add(trainer_user)
        db.session.flush()

        trainer = Trainer(
            user_id=trainer_user.id,
            speciality="Frontend Development",
            experience_years=8,
            trainer_type="Interne",
            certificate_url="certif_react_avancé.pdf"
        )
        db.session.add(trainer)

        print("4. Création des emplois et compétences (Skills)...")
        job1 = Job(company_id=company.id, title="Développeur Frontend", level="Junior")
        job2 = Job(company_id=company.id, title="Lead Developer", level="Senior")
        db.session.add_all([job1, job2])
        db.session.flush()

        react = Skill(name="ReactJS", category="Frontend")
        python = Skill(name="Python", category="Backend")
        leadership = Skill(name="Leadership", category="Soft Skills")
        db.session.add_all([react, python, leadership])
        db.session.flush()

        db.session.add(JobSkill(job_id=job1.id, skill_id=react.id, required_level=70))
        db.session.add(JobSkill(job_id=job2.id, skill_id=react.id, required_level=90))
        db.session.add(JobSkill(job_id=job2.id, skill_id=leadership.id, required_level=80))

        print("5. Création des 3 employés pour le RH...")
        employees_data = [
            ("Jean Employé 1", "jean@technova.com", job1.id),
            ("Marie Employé 2", "marie@technova.com", job1.id),
            ("Paul Employé 3", "paul@technova.com", job2.id),
        ]

        employee_objects = []
        for index, (name, email, j_id) in enumerate(employees_data):
            emp_user = User(
                name=name,
                email=email,
                password_hash=generate_password_hash("Emp@123"),
                role=UserRole.EMPLOYEE.value,
                status=UserStatus.ACTIVE.value,
                company_id=company.id,
                created_at=datetime.utcnow() - timedelta(days=20 - index)
            )
            db.session.add(emp_user)
            db.session.flush()

            emp = Employee(
                user_id=emp_user.id,
                company_id=company.id,
                job_id=j_id,
                hire_date=date(2025, 1, 15)
            )
            db.session.add(emp)
            db.session.flush()
            employee_objects.append(emp)

            # Assign skills
            db.session.add(EmployeeSkill(employee_id=emp.id, skill_id=react.id, current_level=random.randint(40, 60)))
            db.session.add(EmployeeSkill(employee_id=emp.id, skill_id=leadership.id, current_level=random.randint(20, 50)))

        print("6. Simulation des Demandes de Formations et Formations...")
        
        req = TrainingRequest(
            employee_id=employee_objects[0].id,
            requested_by=hr.id,
            status=TrainingRequestStatus.PENDING.value,
            missing_skills=[{"skill": "ReactJS", "gap": 30}],
            budget=1500.00
        )
        db.session.add(req)
        db.session.flush()

        t1 = Training(
            trainer_id=trainer.id,
            request_id=req.id,
            title="React Advanced Patterns",
            status=TrainingStatus.IN_PROGRESS.value,
            start_date=date.today(),
            end_date=date.today() + timedelta(days=30)
        )
        t2 = Training(
            trainer_id=trainer.id,
            title="Node.js API Development",
            status=TrainingStatus.PUBLISHED.value if hasattr(TrainingStatus, 'PUBLISHED') else TrainingStatus.COMPLETED.value
        )
        db.session.add_all([t1, t2])
        db.session.flush()

        db.session.add(EmployeeTraining(
            employee_id=employee_objects[0].id,
            training_id=t1.id,
            progress=45,
            status=EmployeeTrainingStatus.IN_PROGRESS.value
        ))

        db.session.commit()
        print("Base de données alimentée avec succès !")

        # Écriture du fichier de comptes sur le bureau
        comptes_text = """=== COMPTES DE DEMONSTRATION SKILL4NOVA ===

1. ADMINISTRATEUR (Gère la validation RH / Formateur, Graphe global)
URL: http://localhost:5173/login
Email : admin@skill4nova.com
Mot de passe : Admin@123

2. FORMATEUR (Marc Formateur)
URL: http://localhost:5173/login
Email : marc@training-expert.com
Mot de passe : Trainer@123

3. MANAGER RH (Sophie RH de 'TechNova Corp')
URL: http://localhost:5173/login
Email : rh@technova.com
Mot de passe : RH@123

4. EMPLOYE 1 (Jean - TechNova Corp)
URL: http://localhost:5173/login
Email : jean@technova.com
Mot de passe : Emp@123

5. EMPLOYE 2 (Marie - TechNova Corp)
Email : marie@technova.com
Mot de passe : Emp@123

6. EMPLOYE 3 (Paul - Lead Developer - TechNova Corp)
Email : paul@technova.com
Mot de passe : Emp@123

Bonne navigation sur vos tableaux de bord dynamiques !
"""
        desktop_path = os.path.join(os.path.expanduser("~"), "Desktop", "PFE", "SKill4Nova", "comptes_demo.txt")
        with open(desktop_path, "w", encoding="utf-8") as f:
            f.write(comptes_text)
        print(f"Fichier de coordonnées généré : {desktop_path}")

if __name__ == "__main__":
    seed()
