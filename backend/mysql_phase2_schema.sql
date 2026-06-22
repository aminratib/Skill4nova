-- Phase 2 MySQL alignment for full frontend integration

ALTER TABLE employees
    ADD COLUMN IF NOT EXISTS manager_id INT NULL,
    ADD CONSTRAINT IF NOT EXISTS fk_employees_manager
        FOREIGN KEY (manager_id) REFERENCES employees(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS contact_messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
