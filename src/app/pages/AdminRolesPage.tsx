import { useState, useEffect, useCallback } from "react";
import {
  Shield, Users, UserCheck, GraduationCap, Briefcase,
  CheckCircle2, RefreshCw, ChevronRight, TrendingUp, Lock,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";

const API_BASE = (import.meta as any).env?.VITE_API_BASE_URL ?? "http://localhost:5000";

interface RoleStat { role: string; count: number; }
interface StatusStat { status: string; count: number; }
interface CompanyStat { name: string; user_count: number; }

interface TopUser {
  id: number;
  name: string;
  email: string;
  avatar_url?: string;
}

const AVATAR_GRADIENTS = [
  "from-indigo-400 to-violet-500", "from-emerald-400 to-teal-500",
  "from-rose-400 to-pink-500",     "from-amber-400 to-orange-500",
  "from-sky-400 to-blue-500",      "from-fuchsia-400 to-pink-500",
];

function MiniAvatar({ user }: { user: TopUser }) {
  const grad = AVATAR_GRADIENTS[user.id % AVATAR_GRADIENTS.length];
  const initials = user.name?.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase() || "?";
  if (user.avatar_url) {
    return <img src={user.avatar_url} alt={user.name} title={user.name} className="w-7 h-7 rounded-full object-cover ring-2 ring-white dark:ring-slate-800 flex-shrink-0" />;
  }
  return (
    <div title={user.name} className={`w-7 h-7 rounded-full bg-gradient-to-br ${grad} flex items-center justify-center text-white text-[9px] font-bold flex-shrink-0 ring-2 ring-white dark:ring-slate-800`}>
      {initials}
    </div>
  );
}

const ROLES = [
  {
    key: "ADMIN",
    label: "Administrateur",
    icon: Shield,
    gradient: "from-rose-500 to-pink-600",
    bg: "bg-rose-50 dark:bg-rose-900/10",
    border: "border-rose-200 dark:border-rose-800",
    textAccent: "text-rose-600 dark:text-rose-400",
    description: "Accès complet. Gestion totale des utilisateurs, rôles, paramètres et logs.",
    permissions: [
      { label: "Tableau de bord stratégique complet", tier: "full" },
      { label: "Gestion de tous les utilisateurs",    tier: "full" },
      { label: "Modification des rôles et statuts",   tier: "full" },
      { label: "Accès aux logs & audit complets",     tier: "full" },
      { label: "Paramètres système & maintenance",    tier: "full" },
      { label: "Gestion des entreprises",             tier: "full" },
      { label: "Suppression définitive de comptes",   tier: "full" },
    ],
  },
  {
    key: "HR_MANAGER",
    label: "Responsable RH",
    icon: UserCheck,
    gradient: "from-indigo-500 to-blue-600",
    bg: "bg-indigo-50 dark:bg-indigo-900/10",
    border: "border-indigo-200 dark:border-indigo-800",
    textAccent: "text-indigo-600 dark:text-indigo-400",
    description: "Gestion des équipes, formations et compétences. Vue d'ensemble RH.",
    permissions: [
      { label: "Dashboard RH",                        tier: "full" },
      { label: "Gestion des employés de l'entreprise",tier: "full" },
      { label: "Création de demandes de formation",   tier: "full" },
      { label: "Suivi et analyse des compétences",    tier: "full" },
      { label: "Organigramme de l'entreprise",        tier: "full" },
      { label: "Rapports d'équipe & exports",         tier: "full" },
      { label: "Paramètres système",                  tier: "none" },
    ],
  },
  
  {
    key: "EMPLOYEE",
    label: "Employé",
    icon: Briefcase,
    gradient: "from-emerald-500 to-teal-600",
    bg: "bg-emerald-50 dark:bg-emerald-900/10",
    border: "border-emerald-200 dark:border-emerald-800",
    textAccent: "text-emerald-600 dark:text-emerald-400",
    description: "Accès personnel à son parcours de formation et ses compétences.",
    permissions: [
      { label: "Dashboard personnel",                  tier: "full" },
      { label: "Mes formations en cours",              tier: "full" },
      { label: "Mes compétences & score",              tier: "full" },
      { label: "Catalogue de formations",              tier: "full" },
      { label: "Profil & préférences",                 tier: "full" },
      { label: "Gestion des autres utilisateurs",      tier: "none" },
      { label: "Accès RH & paramètres",               tier: "none" },
    ],
  },
];

const STATUS_COLORS: Record<string, { bar: string; label: string }> = {
  active:   { bar: "bg-emerald-500", label: "Actifs" },
  pending:  { bar: "bg-amber-400",   label: "En attente" },
  inactive: { bar: "bg-slate-300 dark:bg-slate-600", label: "Inactifs" },
};

export default function AdminRolesPage() {
  const { token } = useAuth();
  const [roleStats,    setRoleStats]    = useState<RoleStat[]>([]);
  const [statusStats,  setStatusStats]  = useState<StatusStat[]>([]);
  const [companyStats, setCompanyStats] = useState<CompanyStat[]>([]);
  const [topUsers,     setTopUsers]     = useState<Record<string, TopUser[]>>({});
  const [loading,      setLoading]      = useState(true);

  const fetchStats = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      // System stats
      const res  = await fetch(`${API_BASE}/admin/system-stats`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setRoleStats(data.role_stats     ?? []);
      setStatusStats(data.status_stats ?? []);
      setCompanyStats(data.company_stats ?? []);

      // Top users per role (from users list)
      const usersRes  = await fetch(`${API_BASE}/admin/users`, { headers: { Authorization: `Bearer ${token}` } });
      const usersData = await usersRes.json();
      const users: any[] = usersData.users ?? [];
      const grouped: Record<string, TopUser[]> = {};
      for (const u of users) {
        if (!grouped[u.role]) grouped[u.role] = [];
        if (grouped[u.role].length < 5) {
          grouped[u.role].push({ id: u.id, name: u.name, email: u.email, avatar_url: u.avatar_url });
        }
      }
      setTopUsers(grouped);
    } catch {
      setRoleStats([]);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { fetchStats(); }, [fetchStats]);

  const countFor    = (role: string)   => roleStats.find(s => s.role === role)?.count ?? 0;
  const totalUsers  = roleStats.reduce((a, s) => a + s.count, 0);
  const statusTotal = statusStats.reduce((a, s) => a + s.count, 0);

  return (
    <div className="p-4 lg:p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Shield className="w-5 h-5 text-indigo-500" />
            Rôles &amp; Permissions
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Matrice des droits d'accès · {totalUsers} utilisateurs répartis
          </p>
        </div>
        <button onClick={fetchStats}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Actualiser
        </button>
      </div>

      {/* Distribution bar */}
      {totalUsers > 0 && (
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-indigo-500" /> Distribution des rôles
            </h2>
            <span className="text-xs text-slate-400">{totalUsers} total</span>
          </div>
          <div className="flex h-3 rounded-full overflow-hidden gap-0.5">
            {ROLES.map(r => {
              const count = countFor(r.key);
              const pct   = totalUsers > 0 ? (count / totalUsers) * 100 : 0;
              if (pct === 0) return null;
              return (
                <div key={r.key} style={{ width: `${pct}%` }}
                  className={`bg-gradient-to-r ${r.gradient} transition-all duration-700`}
                  title={`${r.label}: ${count} (${pct.toFixed(1)}%)`} />
              );
            })}
          </div>
          <div className="flex flex-wrap gap-4 mt-3">
            {ROLES.map(r => {
              const count = countFor(r.key);
              const Icon  = r.icon;
              return (
                <div key={r.key} className="flex items-center gap-1.5">
                  <div className={`w-2.5 h-2.5 rounded-full bg-gradient-to-br ${r.gradient}`} />
                  <Icon className={`w-3.5 h-3.5 ${r.textAccent}`} />
                  <span className="text-xs text-slate-600 dark:text-slate-400">{r.label}</span>
                  <span className="text-xs font-bold text-slate-800 dark:text-white">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Role cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {ROLES.map(role => {
          const Icon  = role.icon;
          const count = countFor(role.key);
          const pct   = totalUsers > 0 ? Math.round((count / totalUsers) * 100) : 0;
          const users = topUsers[role.key] ?? [];

          return (
            <div key={role.key} className={`bg-white dark:bg-slate-800 rounded-xl border ${role.border} overflow-hidden flex flex-col`}>
              {/* Card header */}
              <div className={`${role.bg} p-4 border-b ${role.border}`}>
                <div className="flex items-start gap-3">
                  <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${role.gradient} flex items-center justify-center flex-shrink-0 shadow-md`}>
                    <Icon className="w-5 h-5 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-bold text-slate-800 dark:text-white text-sm">{role.label}</h3>
                      <div className="flex items-center gap-1.5">
                        <span className={`text-lg font-black ${role.textAccent}`}>{count}</span>
                        <span className="text-xs text-slate-400">({pct}%)</span>
                      </div>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">{role.description}</p>
                  </div>
                </div>

                {/* Progress bar */}
                {totalUsers > 0 && (
                  <div className="mt-3 h-1.5 bg-white/60 dark:bg-slate-700/60 rounded-full overflow-hidden">
                    <div className={`h-full bg-gradient-to-r ${role.gradient} rounded-full transition-all duration-700`} style={{ width: `${pct}%` }} />
                  </div>
                )}

                {/* Avatars des utilisateurs de ce rôle */}
                {users.length > 0 && (
                  <div className="flex items-center gap-1 mt-3">
                    <div className="flex -space-x-1.5">
                      {users.map(u => <MiniAvatar key={u.id} user={u} />)}
                    </div>
                    {count > users.length && (
                      <span className="text-xs text-slate-400 ml-2">+{count - users.length} autres</span>
                    )}
                  </div>
                )}
              </div>

              {/* Permissions list */}
              <div className="p-4 space-y-2 flex-1">
                {role.permissions.map((perm, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm">
                    {perm.tier === "full" ? (
                      <CheckCircle2 className={`w-4 h-4 ${role.textAccent} flex-shrink-0`} />
                    ) : (
                      <Lock className="w-4 h-4 text-slate-300 dark:text-slate-600 flex-shrink-0" />
                    )}
                    <span className={perm.tier === "none" ? "text-slate-400 dark:text-slate-600 line-through text-xs" : "text-slate-700 dark:text-slate-300"}>
                      {perm.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Status distribution */}
      {statusStats.length > 0 && (
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4">
          <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-3 flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-500" /> Statuts des comptes
          </h2>
          <div className="space-y-2.5">
            {statusStats.map(s => {
              const cfg = STATUS_COLORS[s.status] ?? { bar: "bg-slate-400", label: s.status };
              const pct = statusTotal > 0 ? Math.round((s.count / statusTotal) * 100) : 0;
              return (
                <div key={s.status} className="flex items-center gap-3">
                  <span className="text-xs text-slate-500 dark:text-slate-400 w-20 flex-shrink-0">{cfg.label}</span>
                  <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div className={`h-full ${cfg.bar} rounded-full transition-all duration-700`} style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 w-8 text-right">{s.count}</span>
                  <span className="text-xs text-slate-400 w-8">{pct}%</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Company distribution */}
      

      {/* Info notice */}
      <div className="bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800 rounded-xl p-4 flex gap-3">
        <Shield className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-amber-700 dark:text-amber-300">Les rôles s'assignent individuellement</p>
          <p className="text-xs text-amber-600 dark:text-amber-400 mt-0.5">
            Pour modifier le rôle ou le statut d'un utilisateur, rendez-vous dans <strong>Gestion des utilisateurs</strong> et utilisez le menu d'action contextuel.
          </p>
        </div>
      </div>
    </div>
  );
}