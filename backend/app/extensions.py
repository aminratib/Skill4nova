import os
from mysql.connector import Error
from mysql.connector.pooling import MySQLConnectionPool
from flask_jwt_extended import JWTManager
from flask_cors import CORS

cors = CORS()
pool = None
jwt = JWTManager()
db = None  # compatibility shim for legacy routes still importing `db`


def _ensure_schema():
    conn = None
    cursor = None
    try:
        conn = pool.get_connection()
        cursor = conn.cursor()
        statements = [
            """CREATE TABLE IF NOT EXISTS companies (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                industry VARCHAR(100),
                address VARCHAR(255),
                city VARCHAR(100),
                invite_code VARCHAR(50) UNIQUE,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )""",
            """CREATE TABLE IF NOT EXISTS users (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                email VARCHAR(255) UNIQUE NOT NULL,
                password_hash VARCHAR(255) NOT NULL,
            )""",
            """CREATE TABLE IF NOT EXISTS jobs (
                id INT AUTO_INCREMENT PRIMARY KEY,
                company_id INT NOT NULL,
                title VARCHAR(255) NOT NULL,
                description TEXT,
                level VARCHAR(50),
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
            )""",
            """CREATE TABLE IF NOT EXISTS employees (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                company_id INT NOT NULL,
                job_id INT NULL,
                manager_id INT NULL,
                hire_date DATE,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
                FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE SET NULL,
                FOREIGN KEY (manager_id) REFERENCES employees(id) ON DELETE SET NULL
            )""",
            """CREATE TABLE IF NOT EXISTS trainers (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                speciality VARCHAR(255),
                experience_years INT,
                trainer_type VARCHAR(50),
                certificate_url VARCHAR(255),
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )""",
            """CREATE TABLE IF NOT EXISTS skills (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                category VARCHAR(100),
                description TEXT,
                max_level INT DEFAULT 100
            )""",
            """CREATE TABLE IF NOT EXISTS job_skills (
                id INT AUTO_INCREMENT PRIMARY KEY,
                job_id INT NOT NULL,
                skill_id INT NOT NULL,
                required_level INT DEFAULT 70,
                FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE,
                FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE CASCADE
            )""",
            """CREATE TABLE IF NOT EXISTS employee_skills (
                id INT AUTO_INCREMENT PRIMARY KEY,
                employee_id INT NOT NULL,
                skill_id INT NOT NULL,
                current_level INT DEFAULT 0,
                FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
                FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE CASCADE
            )""",
            """CREATE TABLE IF NOT EXISTS training_requests (
                id INT AUTO_INCREMENT PRIMARY KEY,
                employee_id INT NOT NULL,
                target_job_id INT NULL,
                requested_by INT NULL,
                title VARCHAR(255) NULL,
                priority VARCHAR(50) DEFAULT 'MEDIUM',
                deadline DATE NULL,
                status VARCHAR(50) DEFAULT 'pending',
                missing_skills JSON,
                budget DECIMAL(10,2),
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
                FOREIGN KEY (target_job_id) REFERENCES jobs(id) ON DELETE SET NULL,
                FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE SET NULL
            )""",
            """CREATE TABLE IF NOT EXISTS trainings (
                id INT AUTO_INCREMENT PRIMARY KEY,
                trainer_id INT NULL,
                request_id INT NULL,
                title VARCHAR(255) NOT NULL,
                description TEXT,
                status VARCHAR(50) DEFAULT 'draft',
                start_date DATE,
                end_date DATE,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (trainer_id) REFERENCES trainers(id) ON DELETE SET NULL,
                FOREIGN KEY (request_id) REFERENCES training_requests(id) ON DELETE SET NULL
            )""",
            """CREATE TABLE IF NOT EXISTS employee_training (
                id INT AUTO_INCREMENT PRIMARY KEY,
                employee_id INT NOT NULL,
                training_id INT NOT NULL,
                progress INT DEFAULT 0,
                status VARCHAR(50) DEFAULT 'not_started',
                FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
                FOREIGN KEY (training_id) REFERENCES trainings(id) ON DELETE CASCADE
            )""",
            """CREATE TABLE IF NOT EXISTS resources (
                id INT AUTO_INCREMENT PRIMARY KEY,
                training_id INT NOT NULL,
                title VARCHAR(255),
                type VARCHAR(50),
                url VARCHAR(500),
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (training_id) REFERENCES trainings(id) ON DELETE CASCADE
            )""",
            """CREATE TABLE IF NOT EXISTS evaluations (
                id INT AUTO_INCREMENT PRIMARY KEY,
                employee_id INT NOT NULL,
                training_id INT NOT NULL,
                trainer_id INT NULL,
                score INT,
                comment TEXT,
                date DATE,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
                FOREIGN KEY (training_id) REFERENCES trainings(id) ON DELETE CASCADE,
                FOREIGN KEY (trainer_id) REFERENCES trainers(id) ON DELETE SET NULL
            )""",
            """CREATE TABLE IF NOT EXISTS contact_messages (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                email VARCHAR(255) NOT NULL,
                message TEXT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )""",
            """CREATE TABLE IF NOT EXISTS orgchart_nodes (
                id INT AUTO_INCREMENT PRIMARY KEY,
                company_id INT NOT NULL,
                employee_id INT NULL,
                name VARCHAR(255) NOT NULL,
                email VARCHAR(255) NOT NULL,
                position VARCHAR(255),
                department VARCHAR(255),
                avatar_url TEXT,
                manager_node_id INT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
                FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE SET NULL,
                FOREIGN KEY (manager_node_id) REFERENCES orgchart_nodes(id) ON DELETE CASCADE,
                UNIQUE KEY uq_orgchart_company_email (company_id, email)
            )""",
        ]
        for stmt in statements:
            cursor.execute(stmt)
        cursor.execute("ALTER TABLE orgchart_nodes MODIFY COLUMN avatar_url LONGTEXT NULL")
        conn.commit()
    except Error as e:
        print(f"MySQL schema bootstrap warning: {e}")
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


def init_mysql_pool():
    global pool
    try:
        pool = MySQLConnectionPool(
            pool_name="skill4nova_pool",
            pool_size=20,
            pool_reset_session=True,
            host=os.environ.get("MYSQL_HOST", "localhost"),
            port=int(os.environ.get("MYSQL_PORT", 3306)),
            user=os.environ.get("MYSQL_USER", "root"),
            password=os.environ.get("MYSQL_PASSWORD", ""),
            database=os.environ.get("MYSQL_DATABASE", "skill4nova"),
        )
        print("MySQL pool ready")
        _ensure_schema()
    except Error as e:
        print(f"MySQL error: {e}")
        pool = None


def get_db_connection():
    global pool
    if not pool:
        init_mysql_pool()
    return pool.get_connection()


def execute_query(query, params=None):
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(query, params or ())
        conn.commit()
        return {
            "success": True,
            "lastrowid": cursor.lastrowid
        }
    except Error as e:
        conn.rollback()
        return {"success": False, "error": str(e)}
    finally:
        cursor.close()
        conn.close()


def fetch_one(query, params=None):
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(query, params or ())
        return cursor.fetchone()
    finally:
        cursor.close()
        conn.close()


def fetch_all(query, params=None):
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(query, params or ())
        return cursor.fetchall()
    finally:
        cursor.close()
        conn.close()


 