"""
TrainingService et EvaluationService - Services métiers pour formations et évaluations

TrainingService:
  - Créer formations
  - Gérer ressources
  - Orchestrer workflow

EvaluationService:
  - Évaluer employé
  - Mettre à jour compétences
  - Générer certificats
"""

from typing import List, Dict, Optional
from datetime import datetime, date
from sqlalchemy import and_, or_
from app.models_complete import (
    Training, TrainingRequest, EmployeeTraining, Resource,
    Evaluation, Employee, EmployeeSkill, TrainingStatus,
    EmployeeTrainingStatus, ResourceType, Skill
)
from app.extensions import db
import logging
import uuid
from pathlib import Path

logger = logging.getLogger(__name__)


# ═══════════════════════════════════════════════════════════════════════════════
# TRAINING SERVICE
# ═══════════════════════════════════════════════════════════════════════════════

class TrainingService:
    """Service pour gestion des formations"""

    CERTIFICATE_OUTPUT_DIR = "certificates"

    @staticmethod
    def create_training(
        trainer_id: int,
        training_request_id: int,
        title: str,
        description: Optional[str] = None,
        estimated_duration_hours: Optional[int] = None,
        price: Optional[float] = None
    ) -> Training:
        """
        Créer une formation quand un formateur accepte une demande

        Args:
            trainer_id: ID du formateur
            training_request_id: ID de la demande de formation
            title: Titre de la formation
            description: Description
            estimated_duration_hours: Durée estimée
            price: Prix de la formation

        Returns:
            Training créée
        """

        # Récupérer la demande
        training_request = TrainingRequest.query.get(training_request_id)
        if not training_request:
            raise ValueError(f"TrainingRequest {training_request_id} not found")

        try:
            # Créer la formation
            training = Training(
                trainer_id=trainer_id,
                request_id=training_request_id,
                title=title,
                description=description,
                estimated_duration_hours=estimated_duration_hours,
                price=price,
                status=TrainingStatus.CREATED.value
            )

            db.session.add(training)
            db.session.flush()  # Obtenir l'ID sans commit

            # Créer EmployeeTraining (enregistrement de l'employé)
            employee_training = EmployeeTraining(
                employee_id=training_request.employee_id,
                training_id=training.id,
                status=EmployeeTrainingStatus.NOT_STARTED.value,
                progress=0
            )

            db.session.add(employee_training)
            db.session.commit()

            logger.info(
                f"Training {training.id} created: "
                f"trainer={trainer_id}, "
                f"employee={training_request.employee_id}, "
                f"title={title}"
            )

            return training

        except Exception as e:
            db.session.rollback()
            logger.error(f"Error creating training: {str(e)}")
            raise

    @staticmethod
    def add_resources(
        training_id: int,
        resources_data: List[Dict]
    ) -> List[Resource]:
        """
        Ajouter ressources pédagogiques à une formation

        Args:
            training_id: ID de la formation
            resources_data: Liste de ressources
              [
                {
                  "type": "VIDEO",
                  "title": "...",
                  "url": "...",
                  "duration_minutes": 45,
                  "sort_order": 1
                },
                ...
              ]

        Returns:
            Liste des ressources créées
        """

        training = Training.query.get(training_id)
        if not training:
            raise ValueError(f"Training {training_id} not found")

        try:
            resources = []

            for res_data in resources_data:
                resource = Resource(
                    training_id=training_id,
                    type=res_data.get('type', ResourceType.DOCUMENT.value),
                    title=res_data['title'],
                    url=res_data.get('url'),
                    description=res_data.get('description'),
                    duration_minutes=res_data.get('duration_minutes'),
                    passing_score=res_data.get('passing_score'),
                    sort_order=res_data.get('sort_order', 0)
                )

                resources.append(resource)
                db.session.add(resource)

            # Mettre à jour statut formation
            training.status = TrainingStatus.IN_PROGRESS.value
            training.start_date = date.today()

            db.session.commit()

            logger.info(f"Added {len(resources)} resources to training {training_id}")

            return resources

        except Exception as e:
            db.session.rollback()
            logger.error(f"Error adding resources: {str(e)}")
            raise

    @staticmethod
    def update_progress(
        employee_training_id: int,
        progress: int,
        status: Optional[str] = None
    ) -> EmployeeTraining:
        """
        Mettre à jour la progression de l'employé

        Args:
            employee_training_id: ID EmployeeTraining
            progress: Progression (0-100%)
            status: Statut optionnel

        Returns:
            EmployeeTraining mise à jour
        """

        if progress < 0 or progress > 100:
            raise ValueError("Progress must be between 0 and 100")

        et = EmployeeTraining.query.get(employee_training_id)
        if not et:
            raise ValueError(f"EmployeeTraining {employee_training_id} not found")

        try:
            et.progress = progress

            if status:
                et.status = status

            # Marquer comme commencée si progress > 0
            if progress > 0 and not et.started_at:
                et.started_at = datetime.utcnow()
                et.status = EmployeeTrainingStatus.IN_PROGRESS.value

            # Marquer comme complétée si 100%
            if progress == 100:
                et.status = EmployeeTrainingStatus.COMPLETED.value
                et.completed_at = datetime.utcnow()

            et.updated_at = datetime.utcnow()
            db.session.commit()

            logger.info(f"EmployeeTraining {employee_training_id} progress updated to {progress}%")

            return et

        except Exception as e:
            db.session.rollback()
            logger.error(f"Error updating progress: {str(e)}")
            raise

    @staticmethod
    def complete_training(employee_training_id: int) -> EmployeeTraining:
        """Marquer une formation comme complétée"""
        return TrainingService.update_progress(
            employee_training_id=employee_training_id,
            progress=100,
            status=EmployeeTrainingStatus.COMPLETED.value
        )

    @staticmethod
    def get_training_resources(training_id: int) -> List[Resource]:
        """Récupérer les ressources d'une formation"""
        return Resource.query.filter(
            Resource.training_id == training_id
        ).order_by(Resource.sort_order).all()

    @staticmethod
    def get_employee_trainings(employee_id: int, status: Optional[str] = None) -> List[EmployeeTraining]:
        """Récupérer les formations d'un employé"""
        query = EmployeeTraining.query.filter(EmployeeTraining.employee_id == employee_id)

        if status:
            query = query.filter(EmployeeTraining.status == status)

        return query.all()


# ═══════════════════════════════════════════════════════════════════════════════
# EVALUATION SERVICE
# ═══════════════════════════════════════════════════════════════════════════════

class EvaluationService:
    """Service pour évaluation et mise à jour compétences"""

    PASSING_SCORE = 70  # Note minimum pour passer

    @staticmethod
    def evaluate_employee(
        employee_id: int,
        trainer_id: int,
        training_id: int,
        score: float,
        comment: Optional[str] = None,
        skills_to_update: Optional[List[Dict]] = None
    ) -> Evaluation:
        """
        Évaluer un employé après formation

        RÈGLE MÉTIER IMPORTANTE : Mise à jour automatique des compétences

        Args:
            employee_id: ID employé
            trainer_id: ID formateur
            training_id: ID formation
            score: Note (0-100)
            comment: Commentaire
            skills_to_update: Liste de compétences à mettre à jour
              [
                {
                  "skill_id": 2,
                  "new_level": 3,  # Nouveau niveau de compétence
                  "notes": "Démonstration de leadership"
                }
              ]

        Returns:
            Evaluation créée
        """

        # Validation
        if score < 0 or score > 100:
            raise ValueError("Score must be between 0 and 100")

        employee = Employee.query.get(employee_id)
        if not employee:
            raise ValueError(f"Employee {employee_id} not found")

        training = Training.query.get(training_id)
        if not training:
            raise ValueError(f"Training {training_id} not found")

        # Déterminer si réussi
        passed = score >= EvaluationService.PASSING_SCORE

        try:
            # Créer l'évaluation
            evaluation = Evaluation(
                employee_id=employee_id,
                trainer_id=trainer_id,
                training_id=training_id,
                score=score,
                comment=comment,
                passed=passed,
                date=date.today()
            )

            db.session.add(evaluation)
            db.session.flush()

            # 🔥 RÈGLE MÉTIER : Mettre à jour les compétences de l'employé
            if passed and skills_to_update:
                EvaluationService._update_employee_skills(
                    employee_id=employee_id,
                    skills_data=skills_to_update,
                    evaluation_id=evaluation.id
                )

            # Générer certificat si réussi
            if passed:
                certificate_url = EvaluationService._generate_certificate(
                    employee_id=employee_id,
                    training_id=training_id,
                    trainer_id=trainer_id,
                    score=score
                )
                evaluation.certificate_url = certificate_url

                # Mettre à jour EmployeeTraining
                et = EmployeeTraining.query.filter(and_(
                    EmployeeTraining.employee_id == employee_id,
                    EmployeeTraining.training_id == training_id
                )).first()

                if et:
                    et.final_score = score
                    et.certified = True

            # Marquer formation comme complétée
            training.status = TrainingStatus.COMPLETED.value
            training.end_date = date.today()

            db.session.commit()

            logger.info(
                f"Evaluation created: "
                f"emp={employee_id}, "
                f"training={training_id}, "
                f"score={score}, "
                f"passed={passed}"
            )

            return evaluation

        except Exception as e:
            db.session.rollback()
            logger.error(f"Error evaluating employee: {str(e)}")
            raise

    @staticmethod
    def _update_employee_skills(
        employee_id: int,
        skills_data: List[Dict],
        evaluation_id: int
    ) -> List[EmployeeSkill]:
        """
        Mettre à jour les compétences de l'employé

        Skills data:
        [
          {
            "skill_id": 2,
            "new_level": 3,
            "notes": "Amélioration démontrable"
          }
        ]

        IMPORTANT : Ceci est la mise à jour des compétences réelles
        """

        employee = Employee.query.get(employee_id)
        if not employee:
            raise ValueError(f"Employee {employee_id} not found")

        updated_skills = []

        for skill_data in skills_data:
            skill_id = skill_data.get('skill_id')
            new_level = skill_data.get('new_level')

            if not skill_id or new_level is None:
                continue

            # Valider niveau
            if new_level < 0 or new_level > 100:
                logger.warning(f"Invalid skill level {new_level}, skipping")
                continue

            # Obtenir ou créer EmployeeSkill
            emp_skill = EmployeeSkill.query.filter(and_(
                EmployeeSkill.employee_id == employee_id,
                EmployeeSkill.skill_id == skill_id
            )).first()

            if emp_skill:
                old_level = emp_skill.current_level
                emp_skill.current_level = new_level
                emp_skill.last_evaluation_date = date.today()
                emp_skill.updated_at = datetime.utcnow()

                logger.info(
                    f"Updated skill: emp={employee_id}, "
                    f"skill={skill_id}, "
                    f"level: {old_level} → {new_level}"
                )
            else:
                # Créer nouvelle compétence pour l'employé
                emp_skill = EmployeeSkill(
                    employee_id=employee_id,
                    skill_id=skill_id,
                    current_level=new_level,
                    last_evaluation_date=date.today()
                )

                logger.info(
                    f"Created new employee skill: "
                    f"emp={employee_id}, skill={skill_id}, level={new_level}"
                )

            db.session.add(emp_skill)
            updated_skills.append(emp_skill)

        if updated_skills:
            db.session.flush()

        return updated_skills

    @staticmethod
    def _generate_certificate(
        employee_id: int,
        training_id: int,
        trainer_id: int,
        score: float
    ) -> str:
        """
        Générer un certificat PDF

        Returns:
            URL du certificat (pour intégration S3 en production)
        """

        # Pour prototype : générer URL virtuelle
        # En production : utiliser reportlab ou wkhtmltopdf

        cert_id = str(uuid.uuid4())[:8]
        cert_url = f"https://certs.skill4nova.com/certificates/{cert_id}.pdf"

        logger.info(f"Certificate generated: {cert_url}")

        return cert_url

    @staticmethod
    def get_employee_evaluations(
        employee_id: int
    ) -> List[Evaluation]:
        """Récupérer l'historique d'évaluation d'un employé"""
        return Evaluation.query.filter(
            Evaluation.employee_id == employee_id
        ).order_by(Evaluation.date.desc()).all()

    @staticmethod
    def get_evaluation_summary(employee_id: int) -> Dict:
        """Obtenir un résumé des évaluations"""
        evaluations = Evaluation.query.filter(
            Evaluation.employee_id == employee_id
        ).all()

        if not evaluations:
            return {
                "total_evaluations": 0,
                "average_score": 0,
                "passed_count": 0,
                "failed_count": 0
            }

        scores = [float(e.score) for e in evaluations]
        passed = len([e for e in evaluations if e.passed])

        return {
            "total_evaluations": len(evaluations),
            "average_score": round(sum(scores) / len(scores), 2),
            "passed_count": passed,
            "failed_count": len(evaluations) - passed,
            "pass_rate": round((passed / len(evaluations) * 100), 2)
        }


# ═══════════════════════════════════════════════════════════════════════════════
# FIN SERVICES
# ═══════════════════════════════════════════════════════════════════════════════
