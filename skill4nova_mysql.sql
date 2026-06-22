-- ============================================================
-- SKILL4NOVA - Script SQL Complet pour MySQL
-- Crée toutes les tables + le compte Admin
-- ============================================================

-- 1. Créer la base de données
CREATE DATABASE IF NOT EXISTS skill4nova CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE skill4nova;

-- 2. Table des entreprises
CREATE TABLE IF NOT EXISTS company (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    industry VARCHAR(100),
    address VARCHAR(255),
    city VARCHAR(100),
    invite_code VARCHAR(50) UNIQUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 3. Table des utilisateurs
CREATE TABLE IF NOT EXISTS user (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'employee',
    status VARCHAR(50) DEFAULT 'active',
    company_id INT,
    justification_document VARCHAR(255),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES company(id)
);

-- 4. Table des employés
CREATE TABLE IF NOT EXISTS employee (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    company_id INT NOT NULL,
    job_id INT,
    hire_date DATE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES user(id),
    FOREIGN KEY (company_id) REFERENCES company(id)
);

-- 5. Table des formateurs
CREATE TABLE IF NOT EXISTS trainer (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    speciality VARCHAR(255),
    experience_years INT,
    trainer_type VARCHAR(50),
    certificate_url VARCHAR(255),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES user(id)
);

-- 6. Table des postes (jobs)
CREATE TABLE IF NOT EXISTS job (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_id INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    level VARCHAR(50),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES company(id)
);

-- 7. Table des compétences
CREATE TABLE IF NOT EXISTS skill (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(100),
    description TEXT,
    max_level INT DEFAULT 100
);

-- 8. Table des compétences requises par poste
CREATE TABLE IF NOT EXISTS job_skill (
    id INT AUTO_INCREMENT PRIMARY KEY,
    job_id INT NOT NULL,
    skill_id INT NOT NULL,
    required_level INT DEFAULT 70,
    FOREIGN KEY (job_id) REFERENCES job(id),
    FOREIGN KEY (skill_id) REFERENCES skill(id)
);

-- 9. Table des compétences des employés
CREATE TABLE IF NOT EXISTS employee_skill (
    id INT AUTO_INCREMENT PRIMARY KEY,
    employee_id INT NOT NULL,
    skill_id INT NOT NULL,
    current_level INT DEFAULT 0,
    FOREIGN KEY (employee_id) REFERENCES employee(id),
    FOREIGN KEY (skill_id) REFERENCES skill(id)
);

-- 10. Table des demandes de formation
CREATE TABLE IF NOT EXISTS training_request (
    id INT AUTO_INCREMENT PRIMARY KEY,
    employee_id INT NOT NULL,
    requested_by INT NOT NULL,
    status VARCHAR(50) DEFAULT 'pending',
    missing_skills JSON,
    budget DECIMAL(10,2),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (employee_id) REFERENCES employee(id),
    FOREIGN KEY (requested_by) REFERENCES user(id)
);

-- 11. Table des formations
CREATE TABLE IF NOT EXISTS training (
    id INT AUTO_INCREMENT PRIMARY KEY,
    trainer_id INT,
    request_id INT,
    title VARCHAR(255) NOT NULL,
    status VARCHAR(50) DEFAULT 'published',
    start_date DATE,
    end_date DATE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (trainer_id) REFERENCES trainer(id),
    FOREIGN KEY (request_id) REFERENCES training_request(id)
);

-- 12. Table des formations des employés
CREATE TABLE IF NOT EXISTS employee_training (
    id INT AUTO_INCREMENT PRIMARY KEY,
    employee_id INT NOT NULL,
    training_id INT NOT NULL,
    progress INT DEFAULT 0,
    status VARCHAR(50) DEFAULT 'not_started',
    FOREIGN KEY (employee_id) REFERENCES employee(id),
    FOREIGN KEY (training_id) REFERENCES training(id)
);

-- 13. Table des ressources
CREATE TABLE IF NOT EXISTS resource (
    id INT AUTO_INCREMENT PRIMARY KEY,
    training_id INT NOT NULL,
    title VARCHAR(255),
    type VARCHAR(50),
    url VARCHAR(500),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (training_id) REFERENCES training(id)
);

-- 14. Table des évaluations
CREATE TABLE IF NOT EXISTS evaluation (
    id INT AUTO_INCREMENT PRIMARY KEY,
    employee_id INT NOT NULL,
    training_id INT NOT NULL,
    score INT,
    comment TEXT,
    evaluated_by INT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (employee_id) REFERENCES employee(id),
    FOREIGN KEY (training_id) REFERENCES training(id)
);

-- ============================================================
-- INSERTION DES DONNÉES DE DÉMONSTRATION
-- ============================================================

-- Entreprise TechNova Corp
INSERT INTO company (name, industry, address, city, invite_code) VALUES
('TechNova Corp', 'IT Services', '123 Innovation Drive', 'Paris', 'TN-2026-XYZ');

-- Compte Administrateur
INSERT INTO user (name, email, password_hash, role, status, created_at) VALUES
