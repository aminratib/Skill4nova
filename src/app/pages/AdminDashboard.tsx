import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router";
import {
  Users, Activity, MoreVertical, CheckCircle, XCircle, Clock,
  TrendingUp, TrendingDown, Shield, Zap, AlertTriangle, Brain,
  GraduationCap, Target, Flame, Award, RefreshCw, ChevronRight,
  AlertCircle, CheckCircle2, BarChart3, BookOpen, UserCheck,
  ArrowUpRight, ArrowDownRight,
} from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell,
  AreaChart, Area, Legend, RadarChart, PolarGrid,
  PolarAngleAxis, Radar,
} from "recharts";
import { useAuth } from "../contexts/AuthContext";

// ─── Types ────────────────────────────────────────────────────────────────────

interface DashStats {
  total_users: number;
  total_employees: number;
  total_trainers: number;
  active_24h: number;
  training_rate: number;
  completion_rate: number;
  active_trainings: number;
  critical_rate: number;
  critical_count: number;
  avg_score: number;
  uptime: string;
}

interface ApiData {
  stats: DashStats;
  score_by_dept: { department: string; avg_score: number; employee_count: number }[];
  critical_by_dept: { department: string; total: number; critical: number }[];
  top_missing_skills: { skill_name: string; category: string; employees_missing: number; total_gap: number }[];
  training_monthly: { month: string; total: number; active: number; completed_count: number }[];
  user_growth: { month: string; nouveaux: number }[];
  users_by_role: { role: string; count: number }[];
  recent_users: { id: number; name: string; email: string; role: string; status: string; company: string; created_at: string; avatar_url?: string }[];
  critical_employees: { id?: number; name: string; email: string; job_title: string; department: string; score: number; gaps: number; avatar_url?: string }[];
  trainer_performance: { trainer_name: string; trainings_count: number; trainees: number; avg_eval_score: number; completions: number; avatar_url?: string }[];
}

// ─── Constants ────────────────────────────────────────────────────────────────

const API_BASE = (import.meta as any).env?.VITE_API_BASE_URL ?? "http://localhost:5000";

const ROLE_LABELS: Record<string, string> = {
  HR_MANAGER: "Resp. RH", EMPLOYEE: "Employé",
  TRAINER: "Formateur", ADMIN: "Admin",
};

const ROLE_COLORS: Record<string, string> = {
  HR_MANAGER: "#6366f1", EMPLOYEE: "#10b981",
  TRAINER: "#a855f7", ADMIN: "#f43f5e",
};

const PIE_COLORS = ["#6366f1", "#10b981", "#a855f7", "#f59e0b", "#f43f5e", "#0ea5e9"];

// ─── Helpers ──────────────────────────────────────────────────────────────────

const AVATAR_GRADIENTS = [
  "from-indigo-400 to-violet-500", "from-emerald-400 to-teal-500",
  "from-rose-400 to-pink-500",     "from-amber-400 to-orange-500",
  "from-sky-400 to-blue-500",      "from-fuchsia-400 to-pink-500",
];

function Avatar({ user, size = "md" }: { user: { id: number; name: string; avatar_url?: string }; size?: "sm" | "md" | "lg" }) {
  const sizes = { sm: "w-7 h-7 text-[10px]", md: "w-9 h-9 text-xs", lg: "w-12 h-12 text-sm" };
  const grad = AVATAR_GRADIENTS[user.id % AVATAR_GRADIENTS.length];
  const inits = user.name?.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase() || "?";
  if (user.avatar_url) {
    return <img src={user.avatar_url} alt={user.name} className={`${sizes[size]} rounded-full object-cover ring-2 ring-white dark:ring-slate-800 flex-shrink-0`} />;
  }
  return (
    <div className={`${sizes[size]} rounded-full bg-gradient-to-br ${grad} flex items-center justify-center text-white font-bold flex-shrink-0 ring-2 ring-white dark:ring-slate-800`}>
      {inits}
    </div>
  );
}

function scoreColor(score: number) {
  if (score >= 80) return { text: "text-emerald-600 dark:text-emerald-400", bar: "bg-emerald-500", badge: "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800" };
  if (score >= 60) return { text: "text-amber-600 dark:text-amber-400",   bar: "bg-amber-500",   badge: "bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800" };
  return { text: "text-rose-600 dark:text-rose-400", bar: "bg-rose-500", badge: "bg-rose-50 dark:bg-rose-900/20 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800" };
}

function initials(name: string) {
  return name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase();
}

function statusBadge(status: string) {
  const cfg: Record<string, string> = {
    active:  "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
    pending: "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300 border-amber-200 dark:border-amber-800",
    inactive:"bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-400 border-slate-200 dark:border-slate-700",
  };
  const labels: Record<string, string> = { active: "Actif", pending: "En attente", inactive: "Inactif" };
  return (
    <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full border ${cfg[status] || cfg.inactive}`}>
      {labels[status] || status}
    </span>
  );
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-xl text-xs min-w-[130px]">
      {label && <p className="font-semibold text-slate-700 dark:text-slate-200 mb-1.5 pb-1 border-b border-slate-100 dark:border-slate-700">{label}</p>}
      {payload.map((p: any, i: number) => (
        <div key={i} className="flex items-center gap-2 mt-1">
          <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: p.color }} />
          <span className="text-slate-500 dark:text-slate-400">{p.name}:</span>
          <span className="font-bold text-slate-800 dark:text-white">{p.value}</span>
        </div>
      ))}
    </div>
  );
};

// ─── ScoreRing ────────────────────────────────────────────────────────────────

function ScoreRing({ score, size = 52 }: { score: number; size?: number }) {
  const r = 20; const circ = 2 * Math.PI * r;
  const col = score >= 80 ? "#10b981" : score >= 60 ? "#f59e0b" : "#ef4444";
  return (
    <svg width={size} height={size} viewBox="0 0 48 48">
      <circle cx="24" cy="24" r={r} fill="none" stroke="currentColor" strokeWidth="5" className="text-slate-100 dark:text-slate-700" />
      <circle cx="24" cy="24" r={r} fill="none" stroke={col} strokeWidth="5"
        strokeDasharray={`${(score / 100) * circ} ${circ}`} strokeLinecap="round"
        transform="rotate(-90 24 24)" style={{ transition: "stroke-dasharray .5s ease" }} />
      <text x="24" y="28" textAnchor="middle" fontSize="9" fontWeight="700" fill={col}>{score}%</text>
    </svg>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═════════════════════════════════════════════════════════════════════════════

export default function AdminDashboard() {
  const { token } = useAuth();
  const [data, setData]         = useState<ApiData | null>(null);
  const [loading, setLoading]   = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab]   = useState<"overview" | "capital" | "users">("overview");

  const fetchData = useCallback(async (quiet = false) => {
    if (!token) return;
    if (quiet) setRefreshing(true); else setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/admin/dashboard-stats`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!json.error) setData(json);
    } catch (e) { console.error(e); }
    finally { setLoading(false); setRefreshing(false); }
  }, [token]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // ── Loading ────────────────────────────────────────────────────────────────
  if (loading) return (
    <div className="p-6 flex items-center justify-center min-h-[500px]">
      <div className="text-center space-y-3">
        <div className="w-10 h-10 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-slate-500 dark:text-slate-400 text-sm">Chargement du tableau de bord…</p>
      </div>
    </div>
  );

  const s = data?.stats;

  // ── KPI Cards config ───────────────────────────────────────────────────────
  const kpis = [
    {
      label: "Total employés",
      value: s?.total_employees ?? 0,
      sub: `${s?.total_users ?? 0} utilisateurs total`,
      icon: Users,
      iconBg: "bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400",
      trend: `${s?.active_24h ?? 0} actifs 24h`,
      trendUp: true,
    },
    {
      label: "En formation",
      value: `${s?.training_rate ?? 0}%`,
      sub: `${s?.active_trainings ?? 0} formations actives`,
      icon: GraduationCap,
      iconBg: "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400",
      trend: `${s?.completion_rate ?? 0}% complétion`,
      trendUp: (s?.completion_rate ?? 0) >= 50,
    },
    {
      label: "Employés critiques",
      value: s?.critical_count ?? 0,
      sub: `${s?.critical_rate ?? 0}% de l'effectif`,
      icon: Flame,
      iconBg: "bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400",
      trend: (s?.critical_count ?? 0) === 0 ? "Aucune alerte" : "Action requise",
      trendUp: (s?.critical_count ?? 0) === 0,
    },
    {
      label: "Score moyen",
      value: `${s?.avg_score ?? 0}%`,
      sub: "Conformité capital humain",
      icon: Target,
      iconBg: "bg-violet-50 dark:bg-violet-900/20 text-violet-600 dark:text-violet-400",
      trend: (s?.avg_score ?? 0) >= 70 ? "Niveau satisfaisant" : "À améliorer",
      trendUp: (s?.avg_score ?? 0) >= 70,
    },
    
    {
      label: "Taux complétion",
      value: `${s?.completion_rate ?? 0}%`,
      sub: "Formations terminées",
      icon: CheckCircle2,
      iconBg: "bg-sky-50 dark:bg-sky-900/20 text-sky-600 dark:text-sky-400",
      trend: (s?.completion_rate ?? 0) >= 60 ? "Bon rythme" : "À surveiller",
      trendUp: (s?.completion_rate ?? 0) >= 60,
    },
  ];

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="p-4 lg:p-6 space-y-5">

      {/* ── HEADER ── */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h1 className="text-xl lg:text-2xl font-bold text-slate-900 dark:text-white">
            Tableau de bord Administrateur
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Vue stratégique — Capital humain & performance organisationnelle
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => fetchData(true)}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-indigo-600 transition-colors"
            title="Rafraîchir">
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
          </button>
          <Link to="/admin/utilisateurs" className="inline-flex items-center gap-1.5 px-3 py-2 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700 transition-colors">
            <Users className="w-4 h-4" /> Gérer les utilisateurs
          </Link>
        </div>
      </div>

      {/* ── ALERT BANNER — Employés critiques ── */}
      {(s?.critical_count ?? 0) > 0 && (
        <div className="flex items-center gap-3 p-3.5 bg-rose-50 dark:bg-rose-900/15 border border-rose-200 dark:border-rose-800 rounded-xl">
          <div className="w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-900/40 flex items-center justify-center flex-shrink-0">
            <Flame className="w-4 h-4 text-rose-600 dark:text-rose-400" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-rose-800 dark:text-rose-300">
              {s?.critical_count} employé{(s?.critical_count ?? 0) > 1 ? "s" : ""} en situation critique (score &lt; 60%)
            </p>
            <p className="text-xs text-rose-600/80 dark:text-rose-400 mt-0.5">
              Ces collaborateurs nécessitent une action de formation urgente
            </p>
          </div>
          <button onClick={() => setActiveTab("capital")}
            className="text-xs font-semibold text-rose-700 dark:text-rose-300 hover:underline flex-shrink-0">
            Voir le détail →
          </button>
        </div>
      )}

      {/* ── KPI GRID ── */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
        {kpis.map((k, i) => (
          <div key={i} className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
            <div className="flex items-start justify-between">
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${k.iconBg}`}>
                <k.icon className="w-4 h-4" />
              </div>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold inline-flex items-center gap-0.5 ${k.trendUp ? "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400" : "bg-rose-50 dark:bg-rose-900/20 text-rose-700 dark:text-rose-400"}`}>
                {k.trendUp ? <ArrowUpRight className="w-2.5 h-2.5" /> : <ArrowDownRight className="w-2.5 h-2.5" />}
                {k.trend}
              </span>
            </div>
            <div>
              <p className="text-xl font-bold text-slate-900 dark:text-white">{k.value}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-tight">{k.label}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">{k.sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── TABS ── */}
      <div className="flex gap-1 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl w-full sm:w-fit overflow-x-auto">
        {([
          { id: "overview",  label: "Vue globale",    Icon: BarChart3 },
          { id: "capital",   label: "Capital humain", Icon: Brain },
        
          { id: "users",     label: "Utilisateurs",   Icon: Users },
        ] as const).map(({ id, label, Icon }) => (
          <button key={id} onClick={() => setActiveTab(id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-all flex-shrink-0 ${activeTab === id ? "bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm" : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"}`}>
            <Icon className="w-3.5 h-3.5" />{label}
            {id === "capital" && (s?.critical_count ?? 0) > 0 && (
              <span className="w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">{s?.critical_count}</span>
            )}
          </button>
        ))}
      </div>

      {/* ══════════════ TAB: OVERVIEW ══════════════ */}
      {activeTab === "overview" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

            {/* Score par département */}
            <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5">
              <h3 className="font-semibold text-slate-900 dark:text-white text-sm mb-1">Score de conformité par département</h3>
              <p className="text-xs text-slate-400 mb-4">Niveau moyen de maîtrise des compétences requises</p>
              {(data?.score_by_dept?.length ?? 0) === 0 ? (
                <div className="flex items-center justify-center h-40 text-slate-400 text-sm">Aucun département configuré</div>
              ) : (
                <div className="space-y-3">
                  {data?.score_by_dept?.map((d, i) => (
                    <div key={i}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-medium text-slate-700 dark:text-slate-300 truncate max-w-[160px]">{d.department}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-slate-400">{d.employee_count} emp.</span>
                          <span className={`font-bold ${scoreColor(d.avg_score).text}`}>{d.avg_score}%</span>
                        </div>
                      </div>
                      <div className="w-full h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${scoreColor(d.avg_score).bar} transition-all duration-700`} style={{ width: `${d.avg_score}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Répartition rôles */}
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5">
              <h3 className="font-semibold text-slate-900 dark:text-white text-sm mb-1">Répartition par rôle</h3>
              <p className="text-xs text-slate-400 mb-3">Distribution des rôles utilisateurs</p>
              {(data?.users_by_role?.length ?? 0) === 0 ? (
                <div className="flex items-center justify-center h-40 text-slate-400 text-sm">Aucune donnée</div>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={150}>
                    <PieChart>
                      <Pie data={data?.users_by_role ?? []} cx="50%" cy="50%" innerRadius={40} outerRadius={65} paddingAngle={3} dataKey="count">
                        {data?.users_by_role?.map((e, i) => <Cell key={i} fill={ROLE_COLORS[e.role] ?? PIE_COLORS[i % PIE_COLORS.length]} />)}
                      </Pie>
                      <Tooltip content={<CustomTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="space-y-1.5 mt-1">
                    {data?.users_by_role?.map((r, i) => (
                      <div key={i} className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: ROLE_COLORS[r.role] ?? PIE_COLORS[i] }} />
                          <span className="text-slate-600 dark:text-slate-400">{ROLE_LABELS[r.role] ?? r.role}</span>
                        </div>
                        <span className="font-semibold text-slate-800 dark:text-white">{r.count}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Croissance utilisateurs */}
          <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5">
            <h3 className="font-semibold text-slate-900 dark:text-white text-sm mb-1">Croissance des utilisateurs (6 mois)</h3>
            <p className="text-xs text-slate-400 mb-4">Nouveaux utilisateurs enregistrés par mois</p>
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={data?.user_growth ?? []}>
                <defs>
                  <linearGradient id="ugFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" className="dark:stroke-slate-700" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(99,102,241,0.04)" }} />
                <Area type="monotone" dataKey="nouveaux" name="Nouveaux" stroke="#6366f1" strokeWidth={2} fill="url(#ugFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* ══════════════ TAB: CAPITAL HUMAIN ══════════════ */}
      {activeTab === "capital" && (
        <div className="space-y-5">
          {/* Top compétences manquantes */}
          <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5">
            <div className="flex items-center gap-2 mb-1">
              <Flame className="w-4 h-4 text-rose-500" />
              <h3 className="font-semibold text-slate-900 dark:text-white text-sm">Top compétences manquantes</h3>
            </div>
            <p className="text-xs text-slate-400 mb-4">Compétences requises non maîtrisées par le plus grand nombre d'employés</p>
            {(data?.top_missing_skills?.length ?? 0) === 0 ? (
              <div className="flex flex-col items-center gap-2 py-8 text-emerald-600">
                <CheckCircle2 className="w-10 h-10" />
                <p className="font-medium text-sm">Aucun écart critique détecté</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={(data?.top_missing_skills ?? []).map(s => ({ name: s.skill_name.length > 14 ? s.skill_name.slice(0, 13) + "…" : s.skill_name, "Employés en écart": s.employees_missing }))} barSize={24}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" className="dark:stroke-slate-700" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(239,68,68,0.04)" }} />
                  <Bar dataKey="Employés en écart" fill="#ef4444" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Criticité par département */}
          <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5">
            <h3 className="font-semibold text-slate-900 dark:text-white text-sm mb-1">Taux de criticité par département</h3>
            <p className="text-xs text-slate-400 mb-4">Proportion d'employés avec un score inférieur à 60%</p>
            {(data?.critical_by_dept?.length ?? 0) === 0 ? (
              <p className="text-sm text-slate-400 text-center py-8">Aucun département configuré</p>
            ) : (
              <div className="space-y-3">
                {data?.critical_by_dept?.map((d, i) => {
                  const rate = d.total > 0 ? Math.round((d.critical / d.total) * 100) : 0;
                  return (
                    <div key={i} className="flex items-center gap-4">
                      <span className="text-sm text-slate-700 dark:text-slate-300 font-medium min-w-[120px] truncate">{d.department}</span>
                      <div className="flex-1">
                        <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full transition-all ${rate > 30 ? "bg-rose-500" : rate > 15 ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${rate}%` }} />
                        </div>
                      </div>
                      <div className="text-right min-w-[60px]">
                        <span className={`text-xs font-bold ${rate > 30 ? "text-rose-600" : rate > 15 ? "text-amber-600" : "text-emerald-600"}`}>{rate}%</span>
                        <p className="text-[10px] text-slate-400">{d.critical}/{d.total}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Employés critiques — liste */}
          <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
            <div className="p-5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-slate-900 dark:text-white text-sm">Employés nécessitant une action urgente</h3>
                <p className="text-xs text-slate-400 mt-0.5">Score de conformité &lt; 60% — formations requises immédiatement</p>
              </div>
              <Link to="/admin/utilisateurs" className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline">Voir tout →</Link>
            </div>
            {(data?.critical_employees?.length ?? 0) === 0 ? (
              <div className="flex flex-col items-center gap-2 py-10 text-emerald-600">
                <CheckCircle2 className="w-10 h-10" />
                <p className="font-medium text-sm">Aucun employé en situation critique</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-700/50">
                {data?.critical_employees?.map((emp, i) => (
                  <div key={i} className="flex items-center gap-3 p-4 hover:bg-slate-50 dark:hover:bg-slate-700/20 transition-colors">
                    <Avatar user={{ id: i, name: emp.name, avatar_url: emp.avatar_url }} size="md" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-800 dark:text-white truncate">{emp.name}</p>
                      <p className="text-xs text-slate-400 truncate">{emp.job_title} · {emp.department}</p>
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0">
                      <div className="text-right hidden sm:block">
                        <p className="text-xs text-slate-400">{emp.gaps} écart{emp.gaps > 1 ? "s" : ""}</p>
                      </div>
                      <ScoreRing score={emp.score} size={44} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      

      {/* ══════════════ TAB: UTILISATEURS ══════════════ */}
      {activeTab === "users" && (
        <div className="space-y-5">
          {/* Quick actions */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              { label: "Gérer les utilisateurs", to: "/admin/utilisateurs", icon: Users,    color: "from-indigo-50 to-indigo-100 dark:from-indigo-900/20 dark:to-indigo-900/10 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300" },
              { label: "Rôles & permissions",     to: "/admin/roles",       icon: Shield,    color: "from-violet-50 to-violet-100 dark:from-violet-900/20 dark:to-violet-900/10 border-violet-200 dark:border-violet-800 text-violet-700 dark:text-violet-300" },
              { label: "Paramètres système",      to: "/admin/parametres",  icon: Zap,       color: "from-amber-50 to-amber-100 dark:from-amber-900/20 dark:to-amber-900/10 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300" },
            ].map((a, i) => (
              <Link key={i} to={a.to} className={`flex items-center gap-2.5 p-3.5 rounded-xl border bg-gradient-to-br ${a.color} hover:shadow-md transition-all hover:-translate-y-0.5`}>
                <a.icon className="w-4 h-4 flex-shrink-0" />
                <span className="text-xs font-semibold leading-tight">{a.label}</span>
                <ChevronRight className="w-3.5 h-3.5 ml-auto flex-shrink-0 opacity-60" />
              </Link>
            ))}
          </div>

          {/* Utilisateurs récents */}
          <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
            <div className="p-5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
              <h3 className="font-semibold text-slate-900 dark:text-white text-sm">Utilisateurs récents</h3>
              <Link to="/admin/utilisateurs" className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline">Voir tout →</Link>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-700/50">
              {(data?.recent_users ?? []).map((user, i) => (
                <div key={i} className="flex items-center gap-3 p-4 hover:bg-slate-50 dark:hover:bg-slate-700/20 transition-colors">
                  <Avatar user={user} size="md" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-800 dark:text-white truncate">{user.name}</p>
                    <p className="text-xs text-slate-400 truncate">{ROLE_LABELS[user.role] ?? user.role} · {user.company}</p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {statusBadge(user.status)}
                    <button className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300">
                      <MoreVertical className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
              {(data?.recent_users?.length ?? 0) === 0 && (
                <p className="p-6 text-center text-sm text-slate-400">Aucun utilisateur récent</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Footer ── */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400 pt-1">
        <span className="flex items-center gap-1">
          <Activity className="w-3 h-3" />
          Données en temps réel · Uptime {s?.uptime ?? "99.9%"}
        </span>
        <span className="flex items-center gap-1">
          <CheckCircle2 className="w-3 h-3 text-emerald-500" /> Synchronisé
        </span>
      </div>
    </div>
  );
}