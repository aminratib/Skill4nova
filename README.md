
# Skill4Nova — Plateforme de Gestion des Compétences & Formations

> Système de gestion de l'apprentissage (LMS) complet pour entreprises : suivi des compétences, demandes de formation, gestion des formateurs et tableaux de bord multi-rôles.

---

## Table des matières

- [Apercu du projet](#apercu-du-projet)
- [Architecture technique](#architecture-technique)
- [Prerequis](#prerequis)d
- [Installation rapide](#installation-rapide)
- [Configuration detaillee](#configuration-detaillee)
  - [1. Base de donnees MySQL](#1-base-de-donnees-mysql)
  - [2. Backend Flask](#2-backend-flask)
  - [3. Frontend React](#3-frontend-react)
- [Lancement du projet](#lancement-du-projet)
- [Comptes de demonstration](#comptes-de-demonstration)
- [Structure du projet](#structure-du-projet)
- [Variables d'environnement](#variables-denvironnement)
- [Scripts disponibles](#scripts-disponibles)
- [Fonctionnalites principales](#fonctionnalites-principales)
- [Depannage](#depannage)

---

## Apercu du projet

**Skill4Nova** est une application web full-stack de gestion des compétences et formations professionnelles. Elle permet aux entreprises de :

- Suivre les compétences actuelles de chaque employé par rapport aux exigences de son poste
- Analyser les écarts de compétences (*skill gap*) et générer des recommandations de formation
- Gérer les demandes de formation avec un workflow de validation complet
- Offrir des tableaux de bord dédiés pour chaque rôle (Admin, RH, Formateur, Employé)
- Créer et diffuser du contenu pédagogique (vidéo, PDF, quiz, présentations)

---

## Architecture technique

| Couche | Technologie | Version |
|--------|-------------|---------|
| **Frontend** | React + TypeScript | 18.3.1 |
| **Build tool** | Vite | 6.3.5 |
| **Styles** | Tailwind CSS + Radix UI | 4.1.12 |
| **Backend** | Flask (Python) | 3.0+ |
| **Authentification** | Flask-JWT-Extended | 4.6+ |
| **Base de données** | MySQL (via XAMPP) | 8.0 |
| **ORM / Queries** | SQLAlchemy + mysqlclient | 2.2+ |

```
┌─────────────────────┐         ┌──────────────────────┐
│  React Frontend     │ ──/api──>│  Flask Backend API   │
│  localhost:5173     │         │  localhost:5000       │
└─────────────────────┘         └──────────┬───────────┘
                                            │
                                 ┌──────────▼───────────┐
                                 │  MySQL Database       │
                                 │  localhost:3306       │
                                 │  (via XAMPP)          │
                                 └──────────────────────┘
```

---

## Prerequis

Avant de commencer, assurez-vous d'avoir installé :

| Outil | Version minimale | Téléchargement |
|-------|-----------------|----------------|
| **Node.js** | 18.x LTS | [nodejs.org](https://nodejs.org) |
| **npm** | 9.x (inclus avec Node) | — |
| **Python** | 3.11+ | [python.org](https://python.org) |
| **XAMPP** | 8.0+ | [apachefriends.org](https://www.apachefriends.org) |
| **Git** | 2.x+ | [git-scm.com](https://git-scm.com) |

> **Note Windows :** XAMPP fournit MySQL 8.0 et phpMyAdmin prêts à l'emploi. C'est l'option recommandée pour ce projet sous Windows.

---

## Installation rapide

> Pour les utilisateurs pressés — les étapes détaillées sont dans la section suivante.

```bash
# 1. Cloner le dépôt
git clone <url-du-repo>
cd skill4nova

# 2. Démarrer MySQL via XAMPP (panneau de contrôle XAMPP)

# 3. Créer la base de données
# (via phpMyAdmin ou terminal MySQL)

# 4. Backend
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env   # Puis éditer .env si besoin
python run.py

# 5. Frontend (nouveau terminal)
cd ..
npm install
npm run dev
```

Application disponible sur **http://localhost:5173**

---

## Configuration detaillee

### 1. Base de donnees MySQL

#### a) Démarrer MySQL avec XAMPP

1. Ouvrir le **Panneau de contrôle XAMPP**
2. Cliquer sur **Start** à côté de **MySQL**
3. Le service doit passer au vert (port 3306)

#### b) Créer la base de données

**Option A — via phpMyAdmin (interface graphique) :**

1. Aller sur [http://localhost/phpmyadmin](http://localhost/phpmyadmin)
2. Cliquer sur **Nouvelle base de données**
3. Nom : `skill4nova` — Interclassement : `utf8mb4_unicode_ci`
4. Cliquer sur **Créer**

**Option B — via terminal MySQL :**

```bash
# Ouvrir le terminal MySQL (chemin XAMPP par défaut)
"C:\xampp\mysql\bin\mysql.exe" -u root -p

# Dans le prompt MySQL :
CREATE DATABASE skill4nova CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
EXIT;
```

#### c) Importer le schéma SQL (optionnel)

Si vous souhaitez partir d'un schéma préexistant :

```bash
"C:\xampp\mysql\bin\mysql.exe" -u root skill4nova < backend\mysql_phase2_schema.sql
```

> Le backend crée automatiquement les tables manquantes au premier démarrage si elles n'existent pas.

---

### 2. Backend Flask

#### a) Créer l'environnement virtuel Python

```bash
cd backend
python -m venv venv
```

#### b) Activer l'environnement virtuel

```bash
# Windows (PowerShell)
venv\Scripts\Activate.ps1

# Windows (CMD)
venv\Scripts\activate.bat

# macOS / Linux
source venv/bin/activate
```

> Le prompt de votre terminal doit afficher `(venv)` pour confirmer l'activation.

#### c) Installer les dépendances Python

```bash
pip install -r requirements.txt
```

Dépendances installées :

| Package | Rôle |
|---------|------|
| `flask` | Framework web API |
| `flask-jwt-extended` | Authentification JWT |
| `flask-cors` | Gestion du CORS (cross-origin) |
| `mysqlclient` | Driver MySQL natif |
| `mysql-connector-python` | Driver MySQL alternatif |
| `python-dotenv` | Chargement des variables `.env` |
| `marshmallow` | Validation et sérialisation des données |
| `werkzeug` | Utilitaires HTTP et sécurité |

> **Problème avec `mysqlclient` sous Windows ?** Installez d'abord les [Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) ou utilisez PyMySQL (voir [Depannage](#depannage)).

#### d) Configurer les variables d'environnement

```bash
cp .env.example .env
```

Ouvrir `.env` et vérifier / adapter les valeurs :

```env
FLASK_APP=run.py
FLASK_ENV=development

SECRET_KEY=change-me-in-production-use-long-random-string
JWT_SECRET_KEY=change-me-jwt-secret-different-from-secret-key

# XAMPP sans mot de passe (configuration par défaut)
DATABASE_URL=mysql+pymysql://root:@localhost:3306/skill4nova

MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=
MYSQL_DATABASE=skill4nova

CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

> Si vous avez défini un mot de passe MySQL : `DATABASE_URL=mysql+pymysql://root:VOTRE_MOT_DE_PASSE@localhost:3306/skill4nova`

#### e) (Optionnel) Peupler la base avec des données de démonstration

```bash
python seed_db.py
```

---

### 3. Frontend React

```bash
# Depuis la racine du projet
cd ..         # si vous étiez dans backend/

npm install
```

> `npm install` installe toutes les dépendances définies dans `package.json` (~60 packages).

---

## Lancement du projet

Le projet nécessite **deux terminaux** ouverts simultanément.

### Terminal 1 — Backend Flask

```bash
cd backend
venv\Scripts\activate      # Windows
# source venv/bin/activate  # macOS / Linux
python run.py
```

Sortie attendue :

```
* Serving Flask app 'run'
* Debug mode: on
* Running on http://127.0.0.1:5000
```

### Terminal 2 — Frontend React

```bash
# Depuis la racine du projet
npm run dev
```

Sortie attendue :

```
  VITE v6.3.5  ready in 800 ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: use --host to expose
```

### Verification

| Service | URL | Statut attendu |
|---------|-----|----------------|
| **Frontend** | http://localhost:5173 | Page d'accueil Skill4Nova |
| **Backend API** | http://localhost:5000 | Réponse JSON Flask |
| **phpMyAdmin** | http://localhost/phpmyadmin | Interface MySQL |

---

## Comptes de demonstration

Une fois l'application lancée, connectez-vous avec ces comptes préconfigurés :

| Rôle | Email | Mot de passe | Dashboard |
|------|-------|-------------|-----------|
| **Administrateur** | `admin@skill4nova.demo` | `AdminSkill2026!` | `/admin` |
| **RH Manager** | `rh@skill4nova.demo` | `RhSkill2026!` | `/hr` |
| **Formateur** | `formateur@skill4nova.demo` | `Formateur2026!` | `/trainer` |
| **Employé** | `employe@skill4nova.demo` | `Employe2026!` | `/employee` |

---

## Structure du projet

```
skill4nova/
│
├── backend/                        # API Flask (Python)
│   ├── app/
│   │   ├── __init__.py             # Factory de l'application Flask
│   │   ├── config.py               # Configuration Dev / Prod
│   │   ├── extensions.py           # Pool MySQL, JWT, CORS
│   │   ├── models.py               # Modèles SQLAlchemy
│   │   ├── routes/                 # 20 blueprints d'API
│   │   │   ├── auth.py             # POST /auth/login, /auth/register
│   │   │   ├── admin_routes.py     # GET|POST /admin/*
│   │   │   ├── hr.py               # GET|POST /hr/*
│   │   │   ├── employee.py         # GET|POST /employee/*
│   │   │   ├── trainer.py          # GET|POST /trainer/*
│   │   │   └── ...
│   │   └── services/
│   │       └── skill_gap_engine.py # Moteur d'analyse des écarts de compétences
│   ├── run.py                      # Point d'entrée Flask
│   ├── requirements.txt            # Dépendances Python
│   ├── .env.example                # Template des variables d'environnement
│   ├── seed_db.py                  # Script de peuplement de la BDD
│   ├── mysql_phase2_schema.sql     # Schéma SQL complet
│   └── uploads/                    # Fichiers uploadés (audio, video, pdf...)
│
├── src/                            # Frontend React + TypeScript
│   ├── main.tsx                    # Point d'entrée React
│   ├── app/
│   │   ├── App.tsx                 # Composant racine
│   │   ├── routes.tsx              # Configuration React Router v7
│   │   ├── pages/                  # 23 pages (Admin, HR, Employee, Trainer...)
│   │   ├── components/             # Composants réutilisables + UI Radix/Shadcn
│   │   ├── contexts/               # AuthContext, ThemeContext
│   │   └── lib/
│   │       └── api.ts              # Utilitaires requêtes HTTP
│   └── styles/
│       └── index.css               # Styles globaux
│
├── package.json                    # Dépendances et scripts frontend
├── vite.config.ts                  # Configuration Vite + proxy API
├── index.html                      # Point d'entrée HTML
└── README.md                       # Ce fichier
```

---

## Variables d'environnement

Fichier : `backend/.env` (copié depuis `backend/.env.example`)

| Variable | Description | Valeur par défaut |
|----------|-------------|------------------|
| `FLASK_APP` | Point d'entrée Flask | `run.py` |
| `FLASK_ENV` | Environnement | `development` |
| `SECRET_KEY` | Clé secrète Flask (sessions) | À changer en prod |
| `JWT_SECRET_KEY` | Clé secrète JWT | À changer en prod |
| `DATABASE_URL` | URL de connexion MySQL | `mysql+pymysql://root:@localhost:3306/skill4nova` |
| `MYSQL_HOST` | Hôte MySQL | `localhost` |
| `MYSQL_PORT` | Port MySQL | `3306` |
| `MYSQL_USER` | Utilisateur MySQL | `root` |
| `MYSQL_PASSWORD` | Mot de passe MySQL | *(vide par défaut XAMPP)* |
| `MYSQL_DATABASE` | Nom de la base | `skill4nova` |
| `CORS_ORIGINS` | Origines CORS autorisées | `http://localhost:5173` |

---

## Scripts disponibles

### Frontend

```bash
npm run dev      # Démarrer le serveur de développement (port 5173)
npm run build    # Construire pour la production (output: dist/)
```

### Backend

```bash
python run.py          # Démarrer l'API Flask (port 5000, mode debug)
python seed_db.py      # Peupler la base avec les données de démo
```

---

## Fonctionnalites principales

| Fonctionnalité | Description |
|----------------|-------------|
| **Authentification JWT** | Login / Register avec tokens, rôles par accès |
| **Analyse des écarts** | Moteur de skill gap : compare compétences actuelles vs requises par poste |
| **Workflow formations** | Demandes de formation avec statuts (en attente, accepté, refusé, terminé) |
| **Tableaux de bord** | Dashboards dédiés : Admin, RH, Formateur, Employé |
| **Gestion de contenu** | Upload de vidéos, PDF, audio, présentations, quiz |
| **Organigramme** | Visualisation et gestion hiérarchique des employés |
| **Évaluations** | Notation et suivi des progrès post-formation |
| **Thème sombre/clair** | Basculement via ThemeContext |

---

## Depannage

### `mysqlclient` échoue à l'installation

```bash
# Solution 1 — Utiliser PyMySQL à la place
pip install pymysql
```

Puis dans `backend/.env`, changer :

```env
DATABASE_URL=mysql+pymysql://root:@localhost:3306/skill4nova
```

---

### Le backend démarre mais ne trouve pas la BDD

Vérifier que :
1. MySQL est **démarré** dans XAMPP (voyant vert)
2. La base `skill4nova` existe dans phpMyAdmin
3. Les variables dans `.env` correspondent à votre configuration MySQL

---

### Erreur `CORS` dans la console du navigateur

Vérifier que `CORS_ORIGINS` dans `.env` contient bien `http://localhost:5173` :

```env
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

Puis redémarrer le backend.

---

### Port 5173 déjà utilisé

Vite est configuré en `strictPort: true`. Arrêter le processus occupant ce port :

```bash
# Windows
netstat -ano | findstr :5173
taskkill /PID <PID> /F
```

---

### `venv\Scripts\activate` refusé par PowerShell

```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

---

### Les comptes de démo ne fonctionnent pas

Exécuter le script de seed pour créer les données initiales :

```bash
cd backend
venv\Scripts\activate
python seed_db.py
```

---

## Licence

Projet académique — tous droits réservés.

  
