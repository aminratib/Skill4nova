"""
SkillGapService - Service Core Business Logic pour Skill Gap Analysis

Responsabilités :
1. Analyser écarts entre compétences actuelles et requises
2. Calculer scores et priorités
3. Générer recommandations
4. Valider données
5. Créer TrainingRequest automatiquement
"""

from typing import List, Dict, Optional, Tuple
from datetime import datetime
from enum import Enum
from sqlalchemy import and_
from app.models_complete import (
    Employee, Job, Skill, JobSkill, EmployeeSkill,
    TrainingRequest, TrainingRequestStatus, PriorityLevel
)
from app.extensions import db
import logging

logger = logging.getLogger(__name__)


class SkillGapAnalysisResult:
    """Classe pour encapsuler le résultat d'analyse"""

    def __init__(
        self,
        employee_id: int,
        target_job_id: int,
        missing_skills: List[Dict],
        fulfilled_skills: List[Dict],
        overall_gap_score: float,
        estimated_total_hours: int,
        estimated_cost: float,
        hourly_rate: float,
        recommendation: str
    ):
        self.employee_id = employee_id
        self.target_job_id = target_job_id
        self.missing_skills = missing_skills
        self.fulfilled_skills = fulfilled_skills
        self.overall_gap_score = overall_gap_score
        self.estimated_total_hours = estimated_total_hours
        self.estimated_cost = estimated_cost
        self.hourly_rate = hourly_rate
        self.recommendation = recommendation
        self.analyzed_at = datetime.utcnow()

    def to_dict(self) -> Dict:
        """Convertir en dictionnaire pour sérialisation JSON"""
        return {
            "employee_id": self.employee_id,
            "target_job_id": self.target_job_id,
            "missing_skills": self.missing_skills,
            "fulfilled_skills": self.fulfilled_skills,
            "overall_gap_score": round(self.overall_gap_score, 2),
            "estimated_total_hours": self.estimated_total_hours,
            "estimated_cost": round(self.estimated_cost, 2),
            "currency": "EUR",
            "hourly_rate": self.hourly_rate,
            "recommendation": self.recommendation,
            "analyzed_at": self.analyzed_at.isoformat()
        }


class SkillGapService:
    """Service pour l'analyse d'écarts de compétences"""

    # Configuration
    HOURLY_RATE = 40  # €/heure (configurable)
    PASSING_SCORE = 70  # Score minimum pour passer
    DIFFICULTY_WEIGHTS = {
        1: 20,   # Facile = 20 heures par niveau
        2: 30,   # Moyen = 30 heures par niveau
        3: 40,   # Challengeant = 40 heures par niveau
        4: 60,   # Difficile = 60 heures par niveau
        5: 100   # Très difficile = 100 heures par niveau
    }

    @staticmethod
    def analyze_skill_gap(
        employee_id: int,
        target_job_id: int,
        hourly_rate: float = HOURLY_RATE
    ) -> SkillGapAnalysisResult:
        """
        Analyser l'écart de compétences entre un employé et un poste cible

        Args:
            employee_id: ID de l'employé à analyser
            target_job_id: ID du poste cible
            hourly_rate: Tarif horaire pour estimation coûts

        Returns:
            SkillGapAnalysisResult avec tous les détails

        Raises:
            ValueError: Si employee ou job n'existe pas
            BusinessException: Si données invalides
        """

        # Validation
        employee = Employee.query.get(employee_id)
        if not employee:
            raise ValueError(f"Employee {employee_id} not found")

        target_job = Job.query.get(target_job_id)
        if not target_job:
            raise ValueError(f"Job {target_job_id} not found")

        logger.info(f"Analyzing skill gap for employee {employee_id} -> job {target_job_id}")

        # 1. Récupérer compétences requises du poste
        required_skills: List[JobSkill] = JobSkill.query.filter(
            JobSkill.job_id == target_job_id
        ).all()

        if not required_skills:
            logger.warning(f"Job {target_job_id} has no required skills defined")
            return SkillGapAnalysisResult(
                employee_id=employee_id,
                target_job_id=target_job_id,
                missing_skills=[],
                fulfilled_skills=[],
                overall_gap_score=0.0,
                estimated_total_hours=0,
                estimated_cost=0.0,
                hourly_rate=hourly_rate,
                recommendation="No required skills defined for this job"
            )

        # 2. Récupérer compétences actuelles de l'employé
        employee_skills: Dict[int, EmployeeSkill] = {
            es.skill_id: es
            for es in EmployeeSkill.query.filter(
                EmployeeSkill.employee_id == employee_id
            ).all()
        }

        # 3. Analyser chaque compétence requise
        missing_skills: List[Dict] = []
        fulfilled_skills: List[Dict] = []
        total_gap_score = 0.0

        for job_skill in required_skills:
            required_level = job_skill.required_level
            weight = float(job_skill.weight) if job_skill.weight else 1.0

            # Niveau actuel (0 si compétence non acquise)
            current_skill = employee_skills.get(job_skill.skill_id)
            current_level = current_skill.current_level if current_skill else 0

            # Calcul écart
            gap = required_level - current_level

            skill = job_skill.skill

            if gap <= 0:
                # Compétence suffisante
                fulfilled_skills.append({
                    "skill_id": skill.id,
                    "skill_name": skill.name,
                    "category": skill.category,
                    "current_level": current_level,
                    "required_level": required_level,
                    "status": "SUFFICIENT"
                })
            else:
                # Compétence à améliorer
                priority_score = gap * weight
                priority = SkillGapService._determine_priority(priority_score)
                estimated_hours = SkillGapService._estimate_hours(
                    gap,
                    skill.difficulty
                )

                missing_skills.append({
                    "skill_id": skill.id,
                    "skill_name": skill.name,
                    "category": skill.category,
                    "current_level": current_level,
                    "required_level": required_level,
                    "gap": gap,
                    "priority_score": round(priority_score, 2),
                    "priority": priority,
                    "difficulty": skill.difficulty,
                    "estimated_hours": estimated_hours,
                    "weight": round(weight, 2),
                    "estimated_cost": estimated_hours * hourly_rate
                })

                total_gap_score += priority_score

        # 4. Trier par priorité (décroissant)
        missing_skills.sort(key=lambda x: x["priority_score"], reverse=True)

        # 5. Calculer statistiques globales
        total_estimated_hours = sum(s["estimated_hours"] for s in missing_skills)
        total_estimated_cost = sum(s["estimated_cost"] for s in missing_skills)

        # 6. Générer recommandation
        recommendation = SkillGapService._generate_recommendation(missing_skills)

        logger.info(
            f"Skill gap analysis complete: "
            f"gaps={len(missing_skills)}, "
            f"score={total_gap_score:.2f}, "
            f"hours={total_estimated_hours}, "
            f"cost={total_estimated_cost:.2f}€"
        )

        return SkillGapAnalysisResult(
            employee_id=employee_id,
            target_job_id=target_job_id,
            missing_skills=missing_skills,
            fulfilled_skills=fulfilled_skills,
            overall_gap_score=total_gap_score,
            estimated_total_hours=total_estimated_hours,
            estimated_cost=total_estimated_cost,
            hourly_rate=hourly_rate,
            recommendation=recommendation
        )

    @staticmethod
    def _determine_priority(priority_score: float) -> str:
        """
        Déterminer le niveau de priorité basé sur le score

        Score = gap × weight

        VERY_HIGH : >= 1.5
        HIGH      : >= 1.0
        MEDIUM    : >= 0.5
        LOW       : < 0.5
        """
        if priority_score >= 1.5:
            return PriorityLevel.VERY_HIGH.value
        elif priority_score >= 1.0:
            return PriorityLevel.HIGH.value
        elif priority_score >= 0.5:
            return PriorityLevel.MEDIUM.value
        else:
            return PriorityLevel.LOW.value

    @staticmethod
    def _estimate_hours(gap: int, difficulty: int) -> int:
        """
        Estimer le nombre d'heures de formation requises

        gap: écart de niveau (1-5)
        difficulty: difficulté de la compétence (1-5)

        Formule : base_hours_per_level × difficulty × gap
        """
        base_hours_per_level = 20

        if gap == 0:
            return 0
        elif gap == 1:
            return base_hours_per_level * (difficulty or 1)
        elif gap == 2:
            return (base_hours_per_level * 2) * (difficulty or 1)
        elif gap == 3:
            return (base_hours_per_level * 4) * (difficulty or 1)
        else:  # gap >= 4
            return (base_hours_per_level * 7) * (difficulty or 1)

    @staticmethod
    def _generate_recommendation(missing_skills: List[Dict]) -> str:
        """Générer une recommandation basée sur les écarts"""
        if not missing_skills:
            return "Aucune formation recommandée. L'employé possède toutes les compétences requises."

        # Top 3 compétences prioritaires
        top_3 = missing_skills[:3]
        skill_names = ", ".join([s["skill_name"] for s in top_3])

        if len(missing_skills) <= 3:
            return f"Prioritiser la formation sur : {skill_names}"
        else:
            return f"Prioritiser la formation sur : {skill_names} (et {len(missing_skills) - 3} autres)"

    @staticmethod
    def create_training_request(
        employee_id: int,
        target_job_id: int,
        analysis_result: SkillGapAnalysisResult,
        requested_by_user_id: int,
        budget: Optional[float] = None,
        notes: Optional[str] = None
    ) -> TrainingRequest:
        """
        Créer automatiquement une TrainingRequest basée sur l'analyse

        Args:
            employee_id: ID employé
            target_job_id: ID poste cible
            analysis_result: Résultat SkillGapAnalysisResult
            requested_by_user_id: Utilisateur qui crée la demande (RH)
            budget: Budget optionnel (par défaut = estimated_cost)
            notes: Notes optionnelles

        Returns:
            TrainingRequest créée

        Raises:
            ValueError: Si données invalides
        """

        # Déterminer la priorité (plus haute priorité parmi les compétences)
        if analysis_result.missing_skills:
            top_priority = analysis_result.missing_skills[0]["priority"]
        else:
            top_priority = PriorityLevel.LOW.value

        # Utiliser estimated_cost comme budget par défaut
        if budget is None:
            budget = analysis_result.estimated_cost

        # Créer la TrainingRequest
        training_request = TrainingRequest(
            employee_id=employee_id,
            target_job_id=target_job_id,
            requested_by=requested_by_user_id,
            status=TrainingRequestStatus.PENDING.value,
            priority=top_priority,
            budget=budget,
            missing_skills=analysis_result.to_dict()["missing_skills"],
            notes=notes or f"Auto-generated from skill gap analysis. {analysis_result.recommendation}"
        )

        db.session.add(training_request)
        db.session.commit()

        logger.info(
            f"TrainingRequest created: "
            f"id={training_request.id}, "
            f"employee={employee_id}, "
            f"job={target_job_id}, "
            f"priority={top_priority}, "
            f"budget={budget}€"
        )

        return training_request

    @staticmethod
    def get_employee_current_job(employee_id: int) -> Optional[Job]:
        """Récupérer le poste actuel d'un employé"""
        employee = Employee.query.get(employee_id)
        return employee.job if employee else None

    @staticmethod
    def get_recommended_trainers_for_skills(
        missing_skills: List[Dict],
        company_id: int
    ) -> List[Dict]:
        """
        Recommander les formateurs basé sur les compétences manquantes

        Note: Cette méthode peut être implémentée avec un moteur
        de recommandation plus avancé à l'avenir
        """
        from app.models_complete import Trainer

        # Rechercher formateurs ayant les spécialités requises
        skill_names = [s["skill_name"] for s in missing_skills[:3]]

        # Pour maintenant, retourner tous les formateurs avec tarifs
        trainers = Trainer.query.filter(Trainer.user.has(company_id=company_id)).all()

        return [
            {
                "trainer_id": t.id,
                "name": t.user.name,
                "speciality": t.speciality,
                "experience_years": t.experience_years,
                "hourly_rate": float(t.hourly_rate) if t.hourly_rate else None,
                "relevant_skills": [s for s in skill_names if s.lower() in (t.speciality or "").lower()]
            }
            for t in trainers
        ]


# ═══════════════════════════════════════════════════════════════════════════════
# UTILITY FUNCTIONS
# ═══════════════════════════════════════════════════════════════════════════════

def validate_skill_gap_inputs(employee_id: int, target_job_id: int) -> Tuple[bool, str]:
    """Valider les inputs d'une analyse Skill Gap"""
    employee = Employee.query.get(employee_id)
    if not employee:
        return False, f"Employee {employee_id} not found"

    job = Job.query.get(target_job_id)
    if not job:
        return False, f"Job {target_job_id} not found"

    # Vérifier que l'employé et le poste sont dans la même entreprise
    if employee.company_id != job.company_id:
        return False, "Employee and job must be in the same company"

    return True, "Valid"


# ═══════════════════════════════════════════════════════════════════════════════
# FIN SKILLGAPSERVICE
# ═══════════════════════════════════════════════════════════════════════════════
