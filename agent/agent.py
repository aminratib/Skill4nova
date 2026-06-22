import os
import subprocess
from langchain_openai import ChatOpenAI
from langchain_openai import ChatOpenAI
from langchain.agents import initialize_agent, Tool, AgentType

# 📁 Racine du projet
PROJECT_ROOT = os.path.dirname(os.path.dirname(__file__))

# =========================
# 🛠️ TOOLS
# =========================

# 📂 Lire fichier
def read_file(path):
    try:
        if ".." in path:
            return "Accès interdit"
        full_path = os.path.join(PROJECT_ROOT, path)
        with open(full_path, "r", encoding="utf-8") as f:
            return f.read()
    except Exception as e:
        return f"Erreur lecture fichier: {str(e)}"

# ✍️ Écrire fichier
def write_file(data):
    try:
        path, content = data.split("|||")
        if ".." in path:
            return "Accès interdit"
        full_path = os.path.join(PROJECT_ROOT, path)
        with open(full_path, "w", encoding="utf-8") as f:
            f.write(content)
        return "Fichier modifié avec succès"
    except Exception as e:
        return f"Erreur écriture: {str(e)}"

# 📂 Lister fichiers
def list_files(path="."):
    try:
        if ".." in path:
            return "Accès interdit"
        full_path = os.path.join(PROJECT_ROOT, path)
        files = os.listdir(full_path)
        return "\n".join(files)
    except Exception as e:
        return f"Erreur listing: {str(e)}"

# 🧪 Exécuter commande terminal
def run_command(cmd):
    try:
        result = subprocess.run(
            cmd, shell=True, capture_output=True, text=True
        )
        return result.stdout + result.stderr
    except Exception as e:
        return f"Erreur commande: {str(e)}"

# 🐍 Exécuter code Python
def run_python(code):
    try:
        exec_globals = {}
        exec(code, exec_globals)
        return "Code exécuté avec succès"
    except Exception as e:
        return f"Erreur Python: {str(e)}"

# =========================
# 🔧 TOOLS LIST
# =========================

tools = [
    Tool(
        name="ReadFile",
        func=read_file,
        description="Lire un fichier du projet. Input: src/app/pages/ProfilePage.tsx"
    ),
    Tool(
        name="WriteFile",
        func=write_file,
        description="Modifier un fichier. Format: src/app/pages/ProfilePage.tsx"
    ),
    Tool(
        name="ListFiles",
        func=list_files,
        description="Lister les fichiers de dossier src"
    ),
    Tool(
        name="RunCommand",
        func=run_command,
        description="Exécuter une commande terminal"
    ),
    Tool(
        name="RunPython",
        func=run_python,
        description="Exécuter du code Python"
    ),
]

# =========================
# 🧠 LLM NVIDIA (OpenAI Compatible)
# =========================

llm = ChatOpenAI(
    api_key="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",  # 🔑 Remplace ici
    base_url="https://integrate.api.nvidia.com/v1",
    model="qwen/qwen3-coder-480b-a35b-instruct",
    temperature=0.7,
    max_tokens=4096
)

# =========================
# 🤖 AGENT
# =========================

agent = initialize_agent(
    tools,
    llm,
    agent="zero-shot-react-description",
    verbose=True
)

# =========================
# 💬 INTERFACE CLI
# =========================

print("🤖 Agent LangChain NVIDIA prêt ! (tape 'exit' pour quitter)")

while True:
    user_input = input("🧠 Toi: ")

    if user_input.lower() in ["exit", "quit"]:
        break

    try:
        response = agent.run(user_input)
        print("🤖 Agent:", response)
    except Exception as e:
        print("❌ Erreur:", str(e))