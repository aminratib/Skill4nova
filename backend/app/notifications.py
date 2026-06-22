# app/notifications.py
from app.extensions import execute_query, fetch_one, fetch_all

# Création de la table notifications si elle n'existe pas
def init_notifications_table():
    execute_query("""
        CREATE TABLE IF NOT EXISTS notifications (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            title VARCHAR(255) NOT NULL,
            message TEXT,
            type VARCHAR(50),
            reference_id INT,
            is_read BOOLEAN DEFAULT FALSE,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
    """)

# ============================================================================
# NOTIFICATIONS POUR LES EMPLOYÉS
# ============================================================================

def notify_employee_new_training(employee_id: int, training_title: str, job_title: str = None):
    """Notification quand une nouvelle formation est disponible pour leur poste."""
    user_id = fetch_one("SELECT user_id FROM employees WHERE id = %s", (employee_id,))
    if user_id:
        create_notification(
            user_id=user_id["user_id"],
            title="Nouvelle formation disponible",
            message=f"Une formation '{training_title}' est disponible{f' pour le poste {job_title}' if job_title else ''}",
            notification_type="training"
        )

def notify_employee_training_assigned(employee_id: int, training_title: str):
    """Notification quand une formation leur est assignée."""
    user_id = fetch_one("SELECT user_id FROM employees WHERE id = %s", (employee_id,))
    if user_id:
        create_notification(
            user_id=user_id["user_id"],
            title="Formation assignée",
            message=f"Une formation '{training_title}' vous a été assignée",
            notification_type="training"
        )

def notify_employee_evaluation_due(employee_id: int, training_title: str):
    """Notification pour évaluation à compléter."""
    user_id = fetch_one("SELECT user_id FROM employees WHERE id = %s", (employee_id,))
    if user_id:
        create_notification(
            user_id=user_id["user_id"],
            title="Évaluation à compléter",
            message=f"Veuillez évaluer la formation '{training_title}'",
            notification_type="evaluation"
        )

def notify_employee_training_completed(employee_id: int, training_title: str):
    """Notification quand une formation est terminée."""
    user_id = fetch_one("SELECT user_id FROM employees WHERE id = %s", (employee_id,))
    if user_id:
        create_notification(
            user_id=user_id["user_id"],
            title="Formation terminée",
            message=f"Félicitations ! Vous avez terminé la formation '{training_title}'",
            notification_type="training"
        )

def notify_employee_session_reminder(employee_id: int, session_date: str, training_title: str):
    """Rappel de session de formation."""
    user_id = fetch_one("SELECT user_id FROM employees WHERE id = %s", (employee_id,))
    if user_id:
        create_notification(
            user_id=user_id["user_id"],
            title="Rappel de session",
            message=f"Session de formation '{training_title}' le {session_date}",
            notification_type="session"
        )

# ============================================================================
# NOTIFICATIONS POUR LES RH (HR_MANAGER)
# ============================================================================

def notify_hr_new_request(hr_manager_id: int, employee_name: str, request_title: str = None):
    """Notification quand un employé fait une demande de formation."""
    create_notification(
        user_id=hr_manager_id,
        title="Nouvelle demande de formation",
        message=f"{employee_name} a soumis une demande{f' : {request_title}' if request_title else ''} de formation",
        notification_type="training_request"
    )

def notify_hr_training_approved(hr_manager_id: int, employee_name: str, training_title: str):
    """Notification quand une formation est approuvée."""
    create_notification(
        user_id=hr_manager_id,
        title="Formation approuvée",
        message=f"La formation '{training_title}' pour {employee_name} a été approuvée",
        notification_type="training"
    )

def notify_hr_budget_alert(hr_manager_id: int, message: str):
    """Notification d'alerte budget."""
    create_notification(
        user_id=hr_manager_id,
        title="Alerte budget",
        message=message,
        notification_type="alert"
    )

def notify_hr_skill_gap(hr_manager_id: int, employee_name: str, skill_name: str):
    """Notification d'écart de compétence."""
    create_notification(
        user_id=hr_manager_id,
        title="Écart de compétence détecté",
        message=f"{employee_name} a un écart dans la compétence '{skill_name}'",
        notification_type="skill"
    )

# ============================================================================
# NOTIFICATIONS POUR LES FORMATEURS (TRAINER)
# ============================================================================

def notify_trainer_new_student(trainer_id: int, student_name: str, course_title: str):
    """Notification quand un étudiant s'inscrit à un cours."""
    user_id = fetch_one("SELECT user_id FROM trainers WHERE id = %s", (trainer_id,))
    if user_id:
        create_notification(
            user_id=user_id["user_id"],
            title="Nouvel étudiant inscrit",
            message=f"{student_name} s'est inscrit à votre cours '{course_title}'",
            notification_type="training"
        )

def notify_trainer_new_rating(trainer_id: int, rating: float, student_name: str, course_title: str = None):
    """Notification quand un formateur reçoit une évaluation."""
    user_id = fetch_one("SELECT user_id FROM trainers WHERE id = %s", (trainer_id,))
    if user_id:
        create_notification(
            user_id=user_id["user_id"],
            title="Nouvelle évaluation reçue",
            message=f"{student_name} vous a noté {rating}/5{f' pour {course_title}' if course_title else ''}",
            notification_type="evaluation"
        )

def notify_trainer_session_reminder(trainer_id: int, session_date: str, session_title: str):
    """Rappel de session pour formateur."""
    user_id = fetch_one("SELECT user_id FROM trainers WHERE id = %s", (trainer_id,))
    if user_id:
        create_notification(
            user_id=user_id["user_id"],
            title="Rappel de session",
            message=f"Session '{session_title}' le {session_date}",
            notification_type="session"
        )

def notify_trainer_training_completed(trainer_id: int, student_name: str, training_title: str):
    """Notification quand un étudiant termine une formation."""
    user_id = fetch_one("SELECT user_id FROM trainers WHERE id = %s", (trainer_id,))
    if user_id:
        create_notification(
            user_id=user_id["user_id"],
            title="Formation terminée par l'étudiant",
            message=f"{student_name} a terminé la formation '{training_title}'",
            notification_type="training"
        )

# ============================================================================
# NOTIFICATIONS POUR L'ADMIN
# ============================================================================

def notify_admin_new_company(admin_id: int, company_name: str):
    """Notification de nouvelle entreprise."""
    create_notification(
        user_id=admin_id,
        title="Nouvelle entreprise inscrite",
        message=f"L'entreprise '{company_name}' s'est inscrite sur la plateforme",
        notification_type="system"
    )

def notify_admin_system_update(admin_id: int, update_message: str):
    """Notification de mise à jour système."""
    create_notification(
        user_id=admin_id,
        title="Mise à jour système",
        message=update_message,
        notification_type="system"
    )

# ============================================================================
# FONCTION PRINCIPALE POUR CRÉER UNE NOTIFICATION
# ============================================================================

def create_notification(user_id: int, title: str, message: str = "", 
                        notification_type: str = "system", reference_id: int = None):
    """Crée une notification pour un utilisateur."""
    execute_query(
        """INSERT INTO notifications (user_id, title, message, type, reference_id) 
           VALUES (%s, %s, %s, %s, %s)""",
        (user_id, title, message, notification_type, reference_id)
    )

# ============================================================================
# NOTIFICATIONS GROUPÉES
# ============================================================================

def notify_multiple_users(user_ids: list, title: str, message: str, notification_type: str = "system"):
    """Envoie une notification à plusieurs utilisateurs."""
    for user_id in user_ids:
        create_notification(user_id, title, message, notification_type)

def notify_company_users(company_id: int, title: str, message: str, notification_type: str = "system", exclude_role: str = None):
    """Notifie tous les utilisateurs d'une entreprise."""
    query = "SELECT id FROM users WHERE company_id = %s"
    params = [company_id]
    
    if exclude_role:
        query += " AND role != %s"
        params.append(exclude_role)
    
    users = fetch_all(query, tuple(params))
    for user in users:
        create_notification(user["id"], title, message, notification_type)

# ============================================================================
# INITIALISATION AUTOMATIQUE
# ============================================================================

# Appeler cette fonction au démarrage de l'application
def setup_notifications():
    init_notifications_table()
