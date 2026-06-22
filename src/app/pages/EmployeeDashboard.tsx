import { useMemo, useState, useEffect, useCallback } from "react";
import { Link } from "react-router";
import { useAuth } from "../contexts/AuthContext";
import {
  Briefcase, Award, TrendingUp, BookOpen, Play, Clock, Target, Star,
  ArrowRight, CheckCircle, Flame, AlertCircle, TrendingDown, BarChart3,
  User, MapPin, Calendar, Zap, ChevronRight, RefreshCw, Filter,
  GraduationCap, Shield, Activity, ArrowUpRight, Download,
} from "lucide-react";
import {
  RadialBarChart, RadialBar, ResponsiveContainer, AreaChart, Area,
  XAxis, YAxis, Tooltip, CartesianGrid, Cell, PieChart, Pie,
} from "recharts";

// ─────────────────────────── Types ────────────────────────────────────────────

interface SkillGap {
  skill_id: number;
  skill_name: string;
  skill_category: string;
  current_level: number;
  required_level: number;
  gap: number;
  gap_status: "mastered" | "good" | "medium" | "critical";
}

interface OngoingCourse {
  training_id: number;
  title: string;
  progress: number;
  start_date: string;
  completed_modules: number;
  total_modules: number;
  status: string;
}

interface RecommendedCourse {
  id: number;
  title: string;
  description: string;
  duration_hours: number;
  level: string;
  instructor_name: string;
  thumbnail_url: string;
  module_count: number;
  skill_match: number;
  target_skill: string;
}

interface CompletedCourse {
  training_id: number;
  title: string;
  completed_at: string | null;
  completion_date: string | null;
  certificate_url: string | null;
}

interface Profile {
  name: string;
  email: string;
  position: string;
  department: string;
  level: string;
  experience: string;
  hire_date: string | null;
  company: string;
  avatar_url: string | null;
  bio: string | null;
  location: string | null;
}

interface ApiResponse {
  profile: Profile;
  target_position: { title: string; level: string; department: string; category: string };
  radial_score: number;
  skills_gap: SkillGap[];
  total_skills_required: number;
  skills_mastered: number;
  skills_to_develop: number;
  ongoing_courses: OngoingCourse[];
  completed_courses: CompletedCourse[];
  completed_count: number;
  in_progress_count: number;
  recommended_courses: RecommendedCourse[];
  streak_days: number;
  streak_week: { label: string; active: boolean }[];
  training_activity: { month: string; count: number; completed: number }[];
  stats: { total_trainings: number; completion_rate: number; avg_progress: number };
  employee_id: number;
  last_updated: string;
}

// ─────────────────────────── Helpers ──────────────────────────────────────────

const fmt = (dateStr: string | null | undefined): string => {
  if (!dateStr) return "N/A";
  return new Date(dateStr).toLocaleDateString("fr-FR", {
    day: "numeric", month: "short", year: "numeric",
  });
};

const gapColor = (status: string) => {
  const m: Record<string, string> = {
    mastered: "bg-emerald-500",
    good:     "bg-sky-500",
    medium:   "bg-amber-400",
    critical: "bg-rose-500",
  };
  return m[status] ?? "bg-slate-400";
};

const gapBadge = (status: string) => {
  const m: Record<string, string> = {
    mastered: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
    good:     "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300",
    medium:   "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
    critical: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300",
  };
  return m[status] ?? "bg-slate-100 text-slate-600";
};

const gapLabel = (status: string) => {
  const m: Record<string, string> = {
    mastered: "Maîtrisée", good: "Bon niveau", medium: "À améliorer", critical: "Critique",
  };
  return m[status] ?? status;
};

const progressColor = (p: number) => {
  if (p >= 80) return "bg-emerald-500";
  if (p >= 50) return "bg-sky-500";
  if (p >= 30) return "bg-violet-500";
  return "bg-amber-500";
};

// Calcul personnalisé : score de vélocité (formations complétées / mois actif)
const computeVelocity = (activity: { month: string; count: number; completed: number }[]) => {
  if (!activity.length) return 0;
  const totalCompleted = activity.reduce((s, a) => s + a.completed, 0);
  return Math.round((totalCompleted / activity.length) * 10) / 10;
};

// Calcul personnalisé : score de maîtrise pondéré par niveau requis
const computeMasteryScore = (skills: SkillGap[]) => {
  if (!skills.length) return 0;
  const totalWeight = skills.reduce((s, sk) => s + sk.required_level, 0);
  const totalCurrent = skills.reduce((s, sk) => s + Math.min(sk.current_level, sk.required_level), 0);
  return totalWeight > 0 ? Math.round((totalCurrent / totalWeight) * 100) : 0;
};

// Calcul personnalisé : indice de priorité = (nb critiques * 3 + nb medium * 1.5) / total
const computePriorityIndex = (skills: SkillGap[]) => {
  if (!skills.length) return 0;
  const score = skills.reduce((s, sk) => {
    if (sk.gap_status === "critical") return s + 3;
    if (sk.gap_status === "medium")   return s + 1.5;
    return s;
  }, 0);
  return Math.min(100, Math.round((score / (skills.length * 3)) * 100));
};

// Estimation mois pour atteindre conformité totale
const estimateMonths = (skills: SkillGap[], velocity: number) => {
  if (velocity <= 0) return "N/A";
  const totalGapPts = skills.reduce((s, sk) => s + Math.max(0, sk.gap), 0);
  const months = Math.ceil(totalGapPts / Math.max(velocity, 0.1));
  if (months <= 0) return "Atteint";
  if (months > 36) return "> 3 ans";
  return `~${months} mois`;
};

// ─────────────────────────── Composant principal ───────────────────────────────

const SKILL_CATS = ["Toutes", "Technique", "Soft Skills", "Management", "Frontend", "Backend"] as const;

export default function EmployeeDashboard() {
  const { token } = useAuth();
  const [apiData, setApiData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [skillCategory, setSkillCategory] = useState<(typeof SKILL_CATS)[number]>("Toutes");
  const [activeSkillTab, setActiveSkillTab] = useState<"all" | "gaps" | "mastered">("all");
  const [lastFetch, setLastFetch] = useState<Date | null>(null);

  const fetchData = useCallback((isRefresh = false) => {
    if (!token) return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    fetch("http://localhost:5000/hr/employee/dashboard-stats", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((d) => {
        if (!d.error) {
          setApiData(d);
          setLastFetch(new Date());
        }
      })
      .catch((e) => console.error(e))
      .finally(() => { setLoading(false); setRefreshing(false); });
  }, [token]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // ── Calculs dérivés personnalisés ─────────────────────────────────────────

  const derivedMetrics = useMemo(() => {
    if (!apiData) return null;
    const { skills_gap, training_activity, ongoing_courses, stats, radial_score } = apiData;

    const velocity     = computeVelocity(training_activity);
    const mastery      = computeMasteryScore(skills_gap);
    const priorityIdx  = computePriorityIndex(skills_gap);
    const etaMonths    = estimateMonths(skills_gap, velocity);
    const avgProgress  = stats.avg_progress;
    const criticalCnt  = skills_gap.filter(s => s.gap_status === "critical").length;
    const masteredCnt  = skills_gap.filter(s => s.gap_status === "mastered").length;
    const goodCnt      = skills_gap.filter(s => s.gap_status === "good").length;
    const mediumCnt    = skills_gap.filter(s => s.gap_status === "medium").length;

    // Radar distribué pour donut
    const skillDist = [
      { name: "Maîtrisées", value: masteredCnt, color: "#10b981" },
      { name: "Bon niveau",  value: goodCnt,     color: "#0ea5e9" },
      { name: "À améliorer", value: mediumCnt,   color: "#f59e0b" },
      { name: "Critiques",   value: criticalCnt, color: "#f43f5e" },
    ].filter(d => d.value > 0);

    return { velocity, mastery, priorityIdx, etaMonths, avgProgress,
             criticalCnt, masteredCnt, goodCnt, mediumCnt, skillDist };
  }, [apiData]);

  // ── Compétences filtrées ──────────────────────────────────────────────────

  const filteredSkills = useMemo(() => {
    if (!apiData?.skills_gap) return [];
    let list = apiData.skills_gap;
    if (skillCategory !== "Toutes") list = list.filter(s => s.skill_category === skillCategory);
    if (activeSkillTab === "gaps")    list = list.filter(s => s.gap_status !== "mastered");
    if (activeSkillTab === "mastered") list = list.filter(s => s.gap_status === "mastered");
    return list;
  }, [apiData, skillCategory, activeSkillTab]);

  // ── Couleur du score radial ───────────────────────────────────────────────
  const scoreColor = (s: number) => {
    if (s >= 80) return "#10b981";
    if (s >= 60) return "#0ea5e9";
    if (s >= 40) return "#f59e0b";
    return "#f43f5e";
  };

  // ── Initiales avatar ─────────────────────────────────────────────────────
  const initials = (name: string) =>
    name.split(" ").slice(0, 2).map(w => w[0]).join("").toUpperCase();

  // ── États de chargement / erreur ─────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[500px]">
        <div className="text-center space-y-5">
          <div className="relative w-20 h-20 mx-auto">
            <div className="absolute inset-0 rounded-full border-[3px] border-indigo-100 dark:border-indigo-900/60" />
            <div className="absolute inset-0 rounded-full border-[3px] border-t-indigo-600 dark:border-t-indigo-400 animate-spin" />
            <div className="absolute inset-0 flex items-center justify-center">
              <Activity className="w-7 h-7 text-indigo-600 dark:text-indigo-400" />
            </div>
          </div>
          <div>
            <p className="font-semibold text-slate-700 dark:text-slate-200">Chargement du tableau de bord…</p>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Calcul de vos métriques personnalisées</p>
          </div>
        </div>
      </div>
    );
  }

  if (!apiData || !derivedMetrics) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <AlertCircle className="w-14 h-14 mx-auto text-slate-300 dark:text-slate-600" />
          <div>
            <p className="font-semibold text-slate-700 dark:text-slate-300">Impossible de charger les données</p>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Vérifiez votre connexion et réessayez</p>
          </div>
          <button
            onClick={() => fetchData()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium"
          >
            <RefreshCw className="w-4 h-4" /> Réessayer
          </button>
        </div>
      </div>
    );
  }

  const { profile, target_position, radial_score, skills_gap,
    total_skills_required, skills_mastered, skills_to_develop,
    ongoing_courses, completed_courses, completed_count,
    in_progress_count, recommended_courses, streak_days,
    streak_week, training_activity, stats } = apiData;
  const dm = derivedMetrics;

  // ─────────────────────────── RENDU ────────────────────────────────────────

  return (
    <div className="p-4 lg:p-6 space-y-5 bg-slate-50 dark:bg-slate-950 min-h-screen">

      {/* ══ HEADER ══════════════════════════════════════════════════════════ */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Bonjour, {profile.name.split(" ")[0]} 
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-0.5 text-sm">
            {new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}
            {lastFetch && (
              <span className="ml-2 text-xs text-slate-400 dark:text-slate-500">
                · Mis à jour {lastFetch.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => fetchData(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            Actualiser
          </button>
          <Link
            to="/employee/formations"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition-colors text-sm font-medium shadow-sm"
          >
            <BookOpen className="w-4 h-4" />
            Demander une formation
          </Link>
        </div>
      </div>

      {/* ══ PROFIL HERO + SCORE RADIAL ══════════════════════════════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* Carte profil */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          {/* Bannière */}
          <div className="h-15  relative">
            <div className="absolute inset-0 opacity-20"
              style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg width='60' height='60' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M0 0h60v60H0z' fill='none'/%3E%3Ccircle cx='30' cy='30' r='20' stroke='%23fff' stroke-width='0.5' fill='none'/%3E%3C/svg%3E\")" }} />
          </div>
          <div className="px-5 pb-5">
            <div className="flex items-end gap-3 -mt-8 mb-4">
              {profile.avatar_url ? (
                <img src={profile.avatar_url} alt={profile.name}
                  className="w-16 h-16 rounded-xl ring-4 ring-white dark:ring-slate-900 object-cover shadow-md" />
              ) : (
                <div className="w-16 h-16 rounded-xl ring-4 ring-white dark:ring-slate-900 bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white font-bold text-xl shadow-md">
                  {initials(profile.name)}
                </div>
              )}
              <div className="pb-1">
                <h2 className="font-bold text-slate-900 dark:text-white leading-tight">{profile.name}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">{profile.email}</p>
              </div>
            </div>
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-sm">
                <Briefcase className="w-4 h-4 text-indigo-400 shrink-0" />
                <span className="text-slate-700 dark:text-slate-300 font-medium">{profile.position || "Non assigné"}</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <GraduationCap className="w-4 h-4 text-violet-400 shrink-0" />
                <span className="text-slate-600 dark:text-slate-400">{profile.department || "—"}</span>
              </div>
              {profile.location && (
                <div className="flex items-center gap-2 text-sm">
                  <MapPin className="w-4 h-4 text-rose-400 shrink-0" />
                  <span className="text-slate-600 dark:text-slate-400">{profile.location}</span>
                </div>
              )}
              <div className="flex items-center gap-2 text-sm">
                <Calendar className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-slate-600 dark:text-slate-400">
                  Embauche : {fmt(profile.hire_date)} · {profile.experience}
                </span>
              </div>
            </div>
            {profile.bio && (
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400 line-clamp-2 italic">
                {profile.bio}
              </p>
            )}
          </div>
        </div>

        {/* Score de conformité radial */}
       <div className="col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col items-center justify-center">          <p className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
            Score de conformité
          </p>
          <div className="relative w-44 h-44">
            <ResponsiveContainer width="100%" height="100%">
              <RadialBarChart cx="50%" cy="50%" innerRadius="65%" outerRadius="90%"
                data={[{ value: radial_score, fill: scoreColor(radial_score) }]}
                startAngle={225} endAngle={-45}>
                <RadialBar dataKey="value" cornerRadius={10} background={{ fill: "#f1f5f9" }} />
              </RadialBarChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-4xl font-black" style={{ color: scoreColor(radial_score) }}>
                {radial_score}%
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">vs. poste cible</span>
            </div>
          </div>
          <div className="mt-3 text-center">
            <p className="font-semibold text-slate-800 dark:text-slate-200 text-sm">{target_position.title}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {target_position.department} · {target_position.level}
            </p>
          </div>
          
        </div>

        {/* KPIs personnalisés */}
        
      </div>

      {/* ══ STATISTIQUES RAPIDES ════════════════════════════════════════════ */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {[
          {
            label: "Compétences requises",
            value: total_skills_required,
            detail: `${skills_mastered} maîtrisées`,
            icon: Award,
            accent: "indigo",
          },
          {
            label: "À développer",
            value: skills_to_develop,
            detail: `${dm.criticalCnt} critiques`,
            icon: Target,
            accent: dm.criticalCnt > 0 ? "rose" : "amber",
          },
          {
            label: "Formations en cours",
            value: in_progress_count,
            detail: `${stats.avg_progress}% avancement moyen`,
            icon: Play,
            accent: "sky",
          },
         
        ].map((s, i) => {
          const Icon = s.icon;
          const accentMap: Record<string, { txt: string; bg: string }> = {
            indigo: { txt: "text-indigo-600 dark:text-indigo-400", bg: "bg-indigo-50 dark:bg-indigo-900/20" },
            rose:   { txt: "text-rose-600 dark:text-rose-400",     bg: "bg-rose-50 dark:bg-rose-900/20" },
            amber:  { txt: "text-amber-600 dark:text-amber-400",   bg: "bg-amber-50 dark:bg-amber-900/20" },
            sky:    { txt: "text-sky-600 dark:text-sky-400",       bg: "bg-sky-50 dark:bg-sky-900/20" },
            orange: { txt: "text-orange-600 dark:text-orange-400", bg: "bg-orange-50 dark:bg-orange-900/20" },
            slate:  { txt: "text-slate-500 dark:text-slate-400",   bg: "bg-slate-50 dark:bg-slate-800" },
          };
          const a = accentMap[s.accent] ?? accentMap.indigo;
          return (
            <div key={i} className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
              <div className={`w-9 h-9 rounded-lg ${a.bg} flex items-center justify-center mb-3`}>
                <Icon className={`w-4 h-4 ${a.txt}`} />
              </div>
              <p className="text-2xl font-black text-slate-900 dark:text-white">{s.value}</p>
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mt-0.5">{s.label}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{s.detail}</p>
            </div>
          );
        })}
      </div>

      {/* ══ GRAPHIQUE ACTIVITÉ + DONUT DISTRIBUTION ═════════════════════════ */}
      {training_activity.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

          {/* Area chart activité formations */}
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="font-semibold text-slate-900 dark:text-white">Activité de formation</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">6 derniers mois</p>
              </div>
              <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/30 px-2.5 py-1 rounded-full">
                {dm.velocity.toFixed(1)} /mois
              </span>
            </div>
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={training_activity} margin={{ top: 5, right: 5, bottom: 0, left: -20 }}>
                <defs>
                  <linearGradient id="gradCompleted" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradTotal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:stroke-slate-700/60" />
                <XAxis dataKey="month" fontSize={11} stroke="#94a3b8" />
                <YAxis fontSize={11} stroke="#94a3b8" allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--tw-bg-opacity, #fff)",
                    border: "1px solid #e2e8f0", borderRadius: 10, fontSize: 12,
                  }}
                  formatter={(v: number, name: string) => [v, name === "count" ? "Demandées" : "Terminées"]}
                />
                <Area type="monotone" dataKey="count" stroke="#6366f1" strokeWidth={2}
                  fill="url(#gradCompleted)" name="count" />
                <Area type="monotone" dataKey="completed" stroke="#10b981" strokeWidth={2}
                  fill="url(#gradTotal)" name="completed" />
              </AreaChart>
            </ResponsiveContainer>
            <div className="flex items-center gap-4 mt-3 text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-indigo-500 inline-block rounded" /> Demandées</span>
              <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-emerald-500 inline-block rounded" /> Terminées</span>
            </div>
          </div>

          {/* Donut distribution compétences */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
            <h3 className="font-semibold text-slate-900 dark:text-white mb-1">Répartition compétences</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              {total_skills_required} compétences requises
            </p>
            <ResponsiveContainer width="100%" height={160}>
              <PieChart>
                <Pie data={dm.skillDist} cx="50%" cy="50%"
                  innerRadius={45} outerRadius={72}
                  paddingAngle={2} dataKey="value" nameKey="name">
                  {dm.skillDist.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #e2e8f0" }}
                  formatter={(v: number, name: string) => [v, name]}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="grid grid-cols-2 gap-2 mt-2">
              {dm.skillDist.map((d, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                  <div className="min-w-0">
                    <p className="text-xs text-slate-600 dark:text-slate-400 truncate">{d.name}</p>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{d.value}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      
      {/* ══ ÉCARTS DE COMPÉTENCES ════════════════════════════════════════════ */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-white">Analyse des compétences</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Niveau actuel vs. requis · {filteredSkills.length} compétence{filteredSkills.length > 1 ? "s" : ""}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {/* Onglets */}
              <div className="flex bg-slate-100 dark:bg-slate-800 rounded-lg p-0.5 text-xs">
                {(["all", "gaps", "mastered"] as const).map(tab => (
                  <button key={tab}
                    onClick={() => setActiveSkillTab(tab)}
                    className={`px-3 py-1.5 rounded-md transition-all font-medium ${
                      activeSkillTab === tab
                        ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm"
                        : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
                    }`}>
                    {tab === "all" ? "Toutes" : tab === "gaps" ? "Écarts" : "Maîtrisées"}
                  </button>
                ))}
              </div>
              {/* Filtre catégorie */}
              <div className="flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={skillCategory}
                  onChange={e => setSkillCategory(e.target.value as typeof skillCategory)}
                  className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2 py-1.5"
                >
                  {SKILL_CATS.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>
          </div>
        </div>

        {filteredSkills.length === 0 ? (
          <div className="py-12 text-center">
            <Award className="w-10 h-10 mx-auto mb-2 text-slate-300 dark:text-slate-700" />
            <p className="text-slate-500 dark:text-slate-400 text-sm">Aucune compétence dans cette catégorie</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-5">
            {filteredSkills.map((skill, idx) => {
              const pct = skill.required_level > 0
                ? Math.min(100, Math.round((skill.current_level / skill.required_level) * 100))
                : 100;
              return (
                <div key={idx}
                  className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:border-slate-200 dark:hover:border-slate-700 transition-colors">
                  <div className="flex items-start justify-between mb-3 gap-2">
                    <div className="min-w-0">
                      <h4 className="font-semibold text-slate-900 dark:text-white text-sm leading-tight">
                        {skill.skill_name}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{skill.skill_category}</p>
                    </div>
                    <span className={`shrink-0 text-xs px-2 py-0.5 rounded-full font-medium ${gapBadge(skill.gap_status)}`}>
                      {gapLabel(skill.gap_status)}
                    </span>
                  </div>

                  {/* Barre de progression */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center text-xs text-slate-600 dark:text-slate-400">
                      <span>Niveau {skill.current_level} / {skill.required_level} requis</span>
                      <span className="font-semibold">{pct}%</span>
                    </div>
                    <div className="h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${gapColor(skill.gap_status)}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {/* Niveaux visuels */}
                  <div className="flex gap-1 mt-2">
                    {Array.from({ length: 5 }).map((_, lvl) => (
                      <div key={lvl}
                        className={`flex-1 h-1.5 rounded-full ${
                          lvl < skill.current_level
                            ? gapColor(skill.gap_status).replace("bg-", "bg-")
                            : lvl < skill.required_level
                              ? "bg-slate-200 dark:bg-slate-600 border border-dashed border-slate-300 dark:border-slate-500"
                              : "bg-slate-100 dark:bg-slate-800"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ══ FORMATIONS EN COURS ═════════════════════════════════════════════ */}
      {ongoing_courses.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-white">Formations en cours</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Avancement moyen : {stats.avg_progress}%
              </p>
            </div>
            <Link to="/employee/formations"
              className="text-xs text-indigo-600 dark:text-indigo-400 font-medium hover:underline flex items-center gap-1">
              Voir tout <ChevronRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {ongoing_courses.map(course => (
              <div key={course.training_id}
                className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <h4 className="font-semibold text-slate-900 dark:text-white text-sm leading-snug line-clamp-2">
                    {course.title}
                  </h4>
                  <Link to={`/course/${course.training_id}/player`}
                    className="shrink-0 w-9 h-9 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg flex items-center justify-center transition-colors shadow-sm">
                    <Play className="w-4 h-4" />
                  </Link>
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 mb-3">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {fmt(course.start_date)}
                  </span>
                  <span className="flex items-center gap-1">
                    <BookOpen className="w-3 h-3" /> {course.completed_modules}/{course.total_modules} modules
                  </span>
                </div>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400">Progression</span>
                    <span className={`font-bold ${
                      course.progress >= 80 ? "text-emerald-600 dark:text-emerald-400" :
                      course.progress >= 50 ? "text-sky-600 dark:text-sky-400" : "text-amber-600 dark:text-amber-400"
                    }`}>{course.progress}%</span>
                  </div>
                  <div className="h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${progressColor(course.progress)}`}
                      style={{ width: `${course.progress}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

     

      {/* ══ FORMATIONS TERMINÉES ════════════════════════════════════════════ */}
      {completed_courses.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-white">
                Formations terminées
                <span className="ml-2 text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 px-2 py-0.5 rounded-full">
                  {completed_count} total
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Taux de complétion : {stats.completion_rate}%
              </p>
            </div>
            <Link to="/employee/formations?tab=completed"
              className="text-xs text-indigo-600 dark:text-indigo-400 font-medium hover:underline flex items-center gap-1">
              Voir tout <ChevronRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {completed_courses.map(course => (
              <div key={course.training_id}
                className="flex items-center gap-3 p-4 rounded-xl border border-emerald-100 dark:border-emerald-900/30 bg-emerald-50/50 dark:bg-emerald-900/10">
                <div className="w-9 h-9 rounded-lg bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center shrink-0">
                  <CheckCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="font-semibold text-slate-900 dark:text-white text-sm leading-snug line-clamp-1">
                    {course.title}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Terminé le {fmt(course.completed_at ?? course.completion_date)}
                  </p>
                </div>
                {course.certificate_url && (
                  <a href={course.certificate_url} target="_blank" rel="noopener noreferrer"
                    className="shrink-0 flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 font-medium">
                    <Download className="w-3.5 h-3.5" /> Certificat
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ══ FOOTER ══════════════════════════════════════════════════════════ */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-1 pb-4 text-xs text-slate-400 dark:text-slate-600">
        <p>
          Dernière mise à jour :{" "}
          {new Date(apiData.last_updated).toLocaleDateString("fr-FR", {
            year: "numeric", month: "long", day: "numeric",
            hour: "2-digit", minute: "2-digit",
          })}
        </p>
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1">
            <User className="w-3 h-3" /> {profile.name}
          </span>
          <span className="flex items-center gap-1">
            <Briefcase className="w-3 h-3" /> {total_skills_required} compétences
          </span>
          <span className="flex items-center gap-1">
            <Award className="w-3 h-3" /> {completed_count} formations
          </span>
        </div>
      </div>

    </div>
  );
}