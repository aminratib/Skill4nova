import { Link, useNavigate } from "react-router";
import { useState, useEffect } from "react";
import {
  GraduationCap,
  Mail,
  Lock,
  ArrowRight,
  AlertCircle,
  Eye,
  EyeOff,
  Users,
  Shield,
  UserCog,
  Zap,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { dashboardPathForRole } from "../config/demoAccounts";

type DemoAccount = {
  role: string;
  label: string;
  hint: string;
  email: string;
  password: string;
  icon: typeof Users;
  color: string;
  ring: string;
};

const demoAccounts: DemoAccount[] = [
  {
    role: "Responsable RH",
    label: "Se connecter en tant que Responsable RH",
    hint: "Référentiel, écarts, plans de formation",
    email: "S.Tahiri@atlasfresh.ma",
    password: "AtlasFresh@123",
    icon: Users,
    color: "from-indigo-500 to-violet-500",
    ring: "focus-visible:ring-indigo-500/40",
  },
  {
    role: "Employé",
    label: "Se connecter en tant qu'Employé",
    hint: "Mes compétences, mes formations",
    email: "s.elfassi@atlasfresh.com",
    password: "AtlasFresh@123",
    icon: UserCog,
    color: "from-emerald-500 to-teal-500",
    ring: "focus-visible:ring-emerald-500/40",
  },
  {
    role: "Administrateur",
    label: "Se connecter en tant qu'Administrateur",
    hint: "Utilisateurs, paramètres, marketplace",
    email: "y.elmansouri@atlasfresh.com",
    password: "AtlasFresh@123",
    icon: Shield,
    color: "from-orange-500 to-amber-500",
    ring: "focus-visible:ring-orange-500/40",
  },
];

export default function Login() {
  const navigate = useNavigate();
  const { user, login } = useAuth();

  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [demoPending, setDemoPending] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    if (user) {
      navigate(dashboardPathForRole(user.role), { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    const t = setTimeout(() => setIsLoaded(true), 100);
    return () => clearTimeout(t);
  }, []);

  const busy = pending || demoPending !== null;

  async function handleDemoLogin(account: DemoAccount) {
    if (busy) return;
    setError(null);
    setDemoPending(account.email);
    setEmail(account.email);
    setPassword(account.password);

    const result = await login(account.email, account.password);
    setDemoPending(null);

    if (result.ok) {
      navigate(result.redirectPath, { replace: true });
    } else {
      setError(result.message);
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setPending(true);
    const result = await login(email, password);
    setPending(false);
    if (result.ok) {
      navigate(result.redirectPath, { replace: true });
    } else {
      setError(result.message);
    }
  }

  return (
    <div className="min-h-screen relative overflow-hidden bg-gradient-to-br from-slate-50 via-indigo-50/30 to-violet-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      {/* Fond décoratif */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-[600px] h-[600px] rounded-full bg-gradient-to-br from-indigo-500/10 to-violet-500/10 blur-3xl" />
        <div className="absolute -bottom-60 -left-40 w-[500px] h-[500px] rounded-full bg-gradient-to-br from-blue-500/8 to-cyan-500/8 blur-3xl" />
        <div className="absolute top-1/3 left-1/4 w-80 h-80 rounded-full bg-gradient-to-br from-violet-500/5 to-indigo-500/5 blur-2xl" />
        <div
          className="absolute inset-0 opacity-[0.03] dark:opacity-[0.02]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)",
            backgroundSize: "40px 40px",
          }}
        />
      </div>

      <div className="px-4 sm:px-6 py-10 md:py-0 min-h-screen flex items-center relative z-10">
        <div className="w-full max-w-7xl mx-auto grid md:grid-cols-2 gap-12 lg:gap-16 items-center">
          {/* Colonne gauche - Marque */}
          <div
            className={`hidden md:block transition-all duration-1000 ease-out motion-reduce:transition-none ${
              isLoaded ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-12"
            }`}
          >
            <div className="backdrop-blur-2xl bg-white/70 dark:bg-slate-800/50 rounded-3xl p-10 lg:p-12 border border-white/40 dark:border-white/10 shadow-2xl shadow-indigo-500/5">
              <div className="flex items-center gap-4 mb-10">
                <div className="w-16 h-16 bg-gradient-to-br from-indigo-600 via-violet-600 to-purple-600 rounded-2xl flex items-center justify-center shadow-xl shadow-indigo-500/30 relative overflow-hidden">
                  <div className="absolute inset-0 bg-gradient-to-t from-transparent via-white/10 to-transparent" />
                  <GraduationCap className="w-9 h-9 text-white relative z-10" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                    Skill4Nova
                  </h1>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Plateforme de gestion des compétences
                  </p>
                </div>
              </div>

              <h2 className="text-3xl lg:text-4xl font-bold text-slate-900 dark:text-white mb-5 leading-tight tracking-tight">
                Cartographiez, formez et pilotez vos talents
              </h2>
              <p className="text-slate-600 dark:text-slate-400 mb-10 leading-relaxed text-lg">
                Référentiel métier, moteur d'écarts de compétences, LMS intégré et
                marketplace formateurs. Une solution complète pour les équipes RH
                modernes.
              </p>

              <div className="space-y-5 mb-10">
                {[
                  "Analyse intelligente des écarts de compétences",
                  "Parcours de formation personnalisés automatiques",
                  "Tableaux de bord analytiques en temps réel",
                ].map((t) => (
                  <div key={t} className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-gradient-to-br from-emerald-500 to-teal-500 rounded-xl flex items-center justify-center shrink-0 shadow-sm">
                      <span className="text-white font-semibold text-sm">✓</span>
                    </div>
                    <p className="text-base text-slate-700 dark:text-slate-300">{t}</p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-6 text-sm">
                <Link
                  to="/features"
                  className="text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 font-medium transition-colors"
                >
                  Fonctionnalités
                </Link>
                <Link
                  to="/pricing"
                  className="text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 font-medium transition-colors"
                >
                  Tarifs
                </Link>
                <Link
                  to="/contact"
                  className="text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 font-medium transition-colors"
                >
                  Contact
                </Link>
              </div>
            </div>
          </div>

          {/* Colonne droite - Connexion */}
          <div
            className={`w-full max-w-md mx-auto transition-all duration-1000 ease-out delay-300 motion-reduce:transition-none ${
              isLoaded ? "opacity-100 translate-x-0" : "opacity-0 translate-x-12"
            }`}
          >
            {/* Logo mobile */}
            <div className="md:hidden mb-8 flex items-center justify-center gap-4">
              <div className="w-14 h-14 bg-gradient-to-br from-indigo-600 to-violet-600 rounded-2xl flex items-center justify-center shadow-xl">
                <GraduationCap className="w-8 h-8 text-white" />
              </div>
              <div>
                <p className="text-xl font-bold text-slate-900 dark:text-white">
                  Skill4Nova
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Connexion sécurisée
                </p>
              </div>
            </div>

            <div className="backdrop-blur-2xl bg-white/85 dark:bg-slate-800/70 rounded-3xl shadow-2xl shadow-black/5 border border-white/50 dark:border-white/10 p-8 sm:p-10 relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 via-violet-500 to-purple-500" />

              <div className="text-center mb-7">
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
                  Bienvenue
                </h2>
                <p className="text-slate-500 dark:text-slate-400">
                  Choisissez un profil pour entrer directement
                </p>
              </div>

              {error && (
                <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-200">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* ── Connexion instantanée par rôle ── */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
                  <Zap className="w-4 h-4" />
                  <p className="text-sm font-semibold">Accès démo en un clic</p>
                </div>

                {demoAccounts.map((account) => {
                  const Icon = account.icon;
                  const loading = demoPending === account.email;
                  return (
                    <button
                      key={account.email}
                      type="button"
                      onClick={() => handleDemoLogin(account)}
                      disabled={busy}
                      aria-label={account.label}
                      className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700/40 text-left shadow-sm hover:shadow-md hover:border-indigo-300 dark:hover:border-indigo-500 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 focus:outline-none focus-visible:ring-2 ${account.ring} disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-sm motion-reduce:transition-none`}
                    >
                      <div
                        className={`w-10 h-10 rounded-xl bg-gradient-to-br ${account.color} flex items-center justify-center shrink-0 shadow-sm`}
                      >
                        {loading ? (
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <Icon className="w-5 h-5 text-white" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                          {loading
                            ? "Connexion en cours…"
                            : `Se connecter en tant que ${account.role}`}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {account.hint}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 shrink-0 text-slate-300 dark:text-slate-500" />
                    </button>
                  );
                })}
              </div>

              {/* Séparateur */}
              <div className="flex items-center gap-4 my-7">
                <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
                <span className="text-xs text-slate-400 dark:text-slate-500">
                  ou avec vos identifiants
                </span>
                <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
              </div>

              {/* ── Formulaire classique ── */}
              <form className="space-y-5" onSubmit={handleSubmit}>
                <div className="group">
                  <label
                    htmlFor="email"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 ml-1"
                  >
                    Adresse email
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 dark:text-slate-500 group-focus-within:text-indigo-500 transition-colors" />
                    <input
                      id="email"
                      type="email"
                      autoComplete="username"
                      placeholder="nom@atlasfresh.com"
                      className="w-full pl-12 pr-4 py-3.5 bg-white dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 transition-all hover:border-slate-300 dark:hover:border-slate-500"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>

                <div className="group">
                  <label
                    htmlFor="password"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 ml-1"
                  >
                    Mot de passe
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 dark:text-slate-500 group-focus-within:text-indigo-500 transition-colors" />
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="••••••••"
                      className="w-full pl-12 pr-12 py-3.5 bg-white dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 transition-all hover:border-slate-300 dark:hover:border-slate-500"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={
                        showPassword
                          ? "Masquer le mot de passe"
                          : "Afficher le mot de passe"
                      }
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 transition-colors"
                    >
                      {showPassword ? (
                        <EyeOff className="w-5 h-5" />
                      ) : (
                        <Eye className="w-5 h-5" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-sm">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="text-slate-600 dark:text-slate-400">
                      Se souvenir de moi
                    </span>
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 font-medium transition-colors"
                  >
                    Mot de passe oublié ?
                  </Link>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 hover:from-indigo-700 hover:via-violet-700 hover:to-purple-700 text-white py-3.5 rounded-xl font-semibold transition-all duration-300 flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/35 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {pending ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    "Se connecter"
                  )}
                </button>
              </form>

              <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-700/50">
                <p className="text-center text-sm text-slate-600 dark:text-slate-400">
                  Pas encore de compte ?{" "}
                  <Link
                    to="/register"
                    className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                  >
                    Créer un compte
                  </Link>
                </p>
              </div>
            </div>

            <p className="text-center mt-8 text-xs text-slate-500 dark:text-slate-400">
              © 2026 Skill4Nova. Protection des données et connexion sécurisée.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}