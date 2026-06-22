import os
import mysql.connector
from mysql.connector import Error
from mysql.connector.pooling import MySQLConnectionPool

# POOL DE CONNEXION MYSQL NATIF
# 100% PUR, AUCUNE COUCHE INTERMEDIAIRE
# ---------------------------------------------------

pool = None

def init_mysql_pool():
    """Initialise le pool de connexions MySQL au démarrage du serveur"""
    global pool
    
    try:
        pool = MySQLConnectionPool(
            pool_name="skill4nova_pool",
            pool_size=10,
            host=os.environ.get("MYSQL_HOST", "localhost"),
            port=int(os.environ.get("MYSQL_PORT", 3306)),
            user=os.environ.get("MYSQL_USER", "root"),
            password=os.environ.get("MYSQL_PASSWORD", ""),
            database=os.environ.get("MYSQL_DATABASE", "skill4nova"),
            charset='utf8mb4',
            autocommit=True,
            connection_timeout=10
        )
        
        print("✅ POOL MYSQL NATIF INITIALISÉ AVEC SUCCES")
        print(f"✅ Connecté sur: {os.environ.get('MYSQL_HOST')}:{os.environ.get('MYSQL_PORT')}")
        print(f"✅ Base de données: {os.environ.get('MYSQL_DATABASE')}")
        return True
        
    except Error as e:
        print(f"❌ ERREUR CONNEXION MYSQL: {e}")
        pool = None
        return False


def get_db_connection():
    """Récupère une connexion depuis le pool"""
    global pool
    
    if not pool:
        init_mysql_pool()
    
    try:
        return pool.get_connection()
    except Error as e:
        print(f"❌ Erreur récupération connexion: {e}")
        return None


def execute_query(query, params=None):
    """Exécute une requête SQL (INSERT / UPDATE / DELETE)"""
    conn = get_db_connection()
    if not conn:
        return {"success": False, "error": "Connexion impossible"}
    
    cursor = None
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute(query, params or ())
        conn.commit()
        return {
            "success": True, 
            "lastrowid": cursor.lastrowid,
            "rowcount": cursor.rowcount
        }
    except Error as e:
        conn.rollback()
        return {"success": False, "error": str(e)}
    finally:
        if cursor: cursor.close()
        if conn: conn.close()


def fetch_all(query, params=None):
    """Récupère tous les résultats d'une requête SELECT"""
    conn = get_db_connection()
    if not conn:
        return []
    
    cursor = None
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute(query, params or ())
        return cursor.fetchall()
    except Error as e:
        print(f"❌ Erreur requête: {e}")
        return []
    finally:
        if cursor: cursor.close()
        if conn: conn.close()


def fetch_one(query, params=None):
    """Récupère un seul résultat"""
    conn = get_db_connection()
    if not conn:
        return None
    
    cursor = None
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute(query, params or ())
        return cursor.fetchone()
    except Error as e:
        print(f"❌ Erreur requête: {e}")
        return None
    finally:
        if cursor: cursor.close()
        if conn: conn.close()