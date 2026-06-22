import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "../contexts/AuthContext";
import {
  Brain, Search, RefreshCw, ChevronDown, TrendingUp, Star,
  Zap, Target, Award, BookOpen, AlertTriangle, CheckCircle2,
  BarChart3, Activity, Flame, Shield, Layers, Clock
} from "lucide-react";
import {
  RadarChart, PolarGrid, PolarAngleAxis, Radar,
  ResponsiveContainer, Tooltip, AreaChart, Area,
  XAxis, YAxis, CartesianGrid, BarChart, Bar, Cell
} from "recharts";

// ─── Types ────────────────────────────────────────────────────────────────────
interface Skill {
  skill_id: number;
  skill_name: string;
  skill_category: string;
  type?: string;
  skill_type?: string;
  current_level: number;
  updated_at?: string;
}
interface GapSkill {
  id: number; name: string; current_level: number;
  required_level: number; gap: number;
}
interface GapStats {
  critical_gaps: number; medium_gaps: number; mastered: number;
}
interface TaskStats {
  skill_name: string; total_tasks: number; completed_tasks: number; remaining_tasks: number;
}
interface TrainingStats {
  total_trainings: number; completed: number; in_progress: number; avg_progress: number;
}
interface EvalStats {
  avg_score: number; best_score: number; worst_score: number; total_evaluations: number;
}
interface LearningTrend {
  date: string; avg_level: number;
}
interface TypeDist {
  type: string; total: number;
}

const API = (import.meta as any).env?.VITE_API_BASE_URL ?? "http://localhost:5000";

const LEVEL_LABEL: Record<number, string> = {
  0: "Aucun", 1: "Débutant", 2: "Basique",
  3: "Intermédiaire", 4: "Avancé", 5: "Expert"
};
const LEVEL_COLOR: Record<number, string> = {
  0: "#94a3b8", 1: "#60a5fa", 2: "#34d399",
  3: "#fbbf24", 4: "#f97316", 5: "#a855f7"
};
const LEVEL_BG: Record<number, string> = {
  0: "bg-slate-100 dark:bg-slate-700 text-slate-500",
  1: "bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400",
  2: "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400",
  3: "bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400",
  4: "bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400",
  5: "bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400"
};

// ─── Animated Counter ────────────────────────────────────────────────────────
function Counter({ to, suffix = "", decimals = 0 }: { to: number; suffix?: string; decimals?: number }) {
  const [val, setVal] = useState(0);
  const ref = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    let start = 0;
    const steps = 40;
    const step = to / steps;
    ref.current = setInterval(() => {
      start += step;
      if (start >= to) { setVal(to); clearInterval(ref.current!); }
      else setVal(start);
    }, 20);
    return () => clearInterval(ref.current!);
  }, [to]);
  return <>{decimals > 0 ? val.toFixed(decimals) : Math.round(val)}{suffix}</>;
}

// ─── Score Arc ────────────────────────────────────────────────────────────────
function ScoreArc({ score, size = 120 }: { score: number; size?: number }) {
  const r = 44; const cx = size / 2; const cy = size / 2;
  const circ = Math.PI * r; // half circle
  const filled = (score / 100) * circ;
  const color = score >= 80 ? "#a855f7" : score >= 60 ? "#f97316" : "#ef4444";
  return (
    <svg width={size} height={size * 0.6} viewBox={`0 0 ${size} ${size * 0.6}`}>
      <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
        fill="none" stroke="rgba(148,163,184,0.15)" strokeWidth="8" strokeLinecap="round" />
      <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
        fill="none" stroke={color} strokeWidth="8" strokeLinecap="round"
        strokeDasharray={`${filled} ${circ}`}
        style={{ transition: "stroke-dasharray 1.2s cubic-bezier(.4,0,.2,1)" }} />
      <text x={cx} y={cy - 4} textAnchor="middle" fontSize="22" fontWeight="800"
        fill="white" className="fill-white-900 dark:fill-white">{Math.round(score)}%</text>
      <text x={cx} y={cy + 12} textAnchor="middle" fontSize="9" fill="#94a3b8">Maîtrise globale</text>
    </svg>
  );
}

// ─── Level Bar ────────────────────────────────────────────────────────────────
function LevelBar({ level, required }: { level: number; required?: number }) {
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map(n => (
        <div key={n} className="flex-1 h-1.5 rounded-full overflow-hidden bg-slate-100 dark:bg-slate-700/60">
          <div className="h-full rounded-full transition-all duration-700"
            style={{
              width: n <= level ? "100%" : "0%",
              backgroundColor: LEVEL_COLOR[level],
              opacity: required && n <= required && n > level ? 0.25 : 1
            }} />
        </div>
      ))}
    </div>
  );
}

// ─── Custom Tooltip ──────────────────────────────────────────────────────────
const CT = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-2xl text-xs">
      {label && <p className="font-semibold text-slate-700 dark:text-slate-200 mb-1.5 pb-1.5 border-b border-slate-100 dark:border-slate-700">{label}</p>}
      {payload.map((p: any, i: number) => (
        <div key={i} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color || p.fill || "#6366f1" }} />
          <span className="text-slate-500">{p.name}</span>
          <span className="font-bold text-slate-800 dark:text-white ml-auto">{p.value}</span>
        </div>
      ))}
    </div>
  );
};

// ─── Tab Button ──────────────────────────────────────────────────────────────
function Tab({ id, active, icon: Icon, label, onClick }: any) {
  return (
    <button onClick={() => onClick(id)}
      className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-all whitespace-nowrap
        ${active ? "bg-white dark:bg-slate-700 shadow-sm text-violet-600 dark:text-violet-400"
          : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"}`}>
      <Icon className="w-3.5 h-3.5" /> {label}
    </button>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
export default function EmployeeCompetencesPage() {
  const { token } = useAuth();

  // Data states
  const [skills, setSkills] = useState<Skill[]>([]);
  const [skillGap, setSkillGap] = useState<GapSkill[]>([]);
  const [gapStats, setGapStats] = useState<GapStats | null>(null);
  const [taskStats, setTaskStats] = useState<TaskStats[]>([]);
  const [trainingStats, setTrainingStats] = useState<TrainingStats | null>(null);
  const [evalStats, setEvalStats] = useState<EvalStats | null>(null);
  const [trend, setTrend] = useState<LearningTrend[]>([]);
  const [typeDist, setTypeDist] = useState<TypeDist[]>([]);
  const [topSkills, setTopSkills] = useState<Skill[]>([]);
  const [criticalSkills, setCriticalSkills] = useState<GapSkill[]>([]);
  const [readiness, setReadiness] = useState<number>(0);
  const [globalScore, setGlobalScore] = useState<number>(0);
  const [avgLevel, setAvgLevel] = useState<number>(0);

  // UI states
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"overview" | "skills" | "gaps" | "tasks" | "progress">("overview");
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("all");
  const [sortBy, setSortBy] = useState<"level" | "name" | "category">("level");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  const fetchAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const h = { Authorization: `Bearer ${token}` };
      const [
        skillsRes, gapRes, taskRes, trainingRes,
        evalRes, trendRes, typeRes, topRes, critRes, readRes
      ] = await Promise.allSettled([
        fetch(`${API}/employee/skills`, { headers: h }),
        fetch(`${API}/employee/skill-gap`, { headers: h }),
        fetch(`${API}/employee/skills-tasks`, { headers: h }),
        fetch(`${API}/employee/training-stats`, { headers: h }),
        fetch(`${API}/employee/evaluation-stats`, { headers: h }),
        fetch(`${API}/employee/learning-trend`, { headers: h }),
        fetch(`${API}/employee/skills-distribution`, { headers: h }),
        fetch(`${API}/employee/top-skills`, { headers: h }),
        fetch(`${API}/employee/critical-skills`, { headers: h }),
        fetch(`${API}/employee/job-readiness`, { headers: h }),
      ]);

      const j = async (r: PromiseSettledResult<Response>) =>
        r.status === "fulfilled" && r.value.ok ? r.value.json() : null;

      const [sd, gd, td, trd, ed, tnd, tyd, topd, crd, red] = await Promise.all([
        j(skillsRes), j(gapRes), j(taskRes), j(trainingRes),
        j(evalRes), j(trendRes), j(typeRes), j(topRes), j(critRes), j(readRes)
      ]);

      if (sd) {
        setSkills(sd.skills ?? []);
        const lvls = (sd.skills ?? []).map((s: Skill) => s.current_level);
        const avg = lvls.length ? lvls.reduce((a: number, b: number) => a + b, 0) / lvls.length : 0;
        setAvgLevel(+avg.toFixed(1));
        setGlobalScore(+(avg / 5 * 100).toFixed(1));
      }
      if (gd) {
        setSkillGap(gd.gaps ?? []);
        setGapStats(gd.stats ?? null);
      }
      if (td) setTaskStats(td.tasks ?? []);
      if (trd) setTrainingStats(trd.stats ?? trd ?? null);
      if (ed) setEvalStats(ed.stats ?? ed ?? null);
      if (tnd) setTrend(tnd.trend ?? tnd ?? []);
      if (tyd) setTypeDist(tyd.distribution ?? tyd ?? []);
      if (topd) setTopSkills(topd.skills ?? []);
      if (crd) setCriticalSkills(crd.skills ?? []);
      if (red) setReadiness(+(red.readiness_percentage ?? red.readiness ?? 0));
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Derived
  const categories = [...new Set(skills.map(s => s.skill_category || "Autre"))];
  const filtered = skills
    .filter(s => (filterCat === "all" || s.skill_category === filterCat)
      && (!search || s.skill_name.toLowerCase().includes(search.toLowerCase())))
    .sort((a, b) => sortBy === "level" ? b.current_level - a.current_level
      : sortBy === "name" ? a.skill_name.localeCompare(b.skill_name)
        : (a.skill_category || "").localeCompare(b.skill_category || ""));

  const radarData = categories.slice(0, 7).map(cat => {
    const catSkills = skills.filter(s => (s.skill_category || "Autre") === cat);
    const avg = catSkills.reduce((a, s) => a + s.current_level, 0) / (catSkills.length || 1);
    return { category: cat.length > 12 ? cat.slice(0, 11) + "…" : cat, Niveau: +avg.toFixed(1) };
  });

  const levelDist = [1, 2, 3, 4, 5].map(l => ({
    name: LEVEL_LABEL[l], count: skills.filter(s => s.current_level === l).length,
    color: LEVEL_COLOR[l]
  }));

  if (loading) return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="flex flex-col items-center gap-4">
        <div className="relative w-12 h-12">
          <div className="absolute inset-0 rounded-full border-2 border-violet-200 dark:border-violet-900" />
          <div className="absolute inset-0 rounded-full border-2 border-t-violet-600 animate-spin" />
        </div>
        <p className="text-sm text-slate-500 animate-pulse">Analyse de votre profil…</p>
      </div>
    </div>
  );

  return (
    <div className="p-4 lg:p-6 space-y-6 max-w-6xl mx-auto">

      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Mes Compétences</h1>
          <p className="text-sm text-slate-500 mt-0.5">{skills.length} compétences · {categories.length} catégories</p>
        </div>
        <button onClick={fetchAll}
          className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-400 hover:text-violet-600 hover:border-violet-300 transition-all">
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* ── Hero metrics ────────────────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-violet-950 to-slate-900 p-6 lg:p-8">
        {/* BG texture */}
        <div className="absolute inset-0 opacity-20"
          style={{ backgroundImage: "radial-gradient(circle at 20% 50%, #7c3aed 0%, transparent 60%), radial-gradient(circle at 80% 20%, #a855f7 0%, transparent 50%)" }} />
        <div className="absolute top-0 right-0 w-64 h-64 rounded-full bg-violet-500/5 -translate-y-1/2 translate-x-1/4" />

        <div className="relative flex flex-col sm:flex-row items-start sm:items-center gap-6 lg:gap-10">
          {/* Arc gauge */}
          <div className="flex-shrink-0 flex flex-col items-center">
            <ScoreArc score={readiness || globalScore} size={140} />
            <span className="text-xs text-white/50 mt-1 font-medium tracking-wider uppercase">
              {readiness > 0 ? "Readiness poste" : "Score global"}
            </span>
          </div>

          {/* KPI grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 flex-1">
            {[
              { label: "Compétences", value: skills.length, suffix: "", icon: Brain, color: "text-violet-400" },
              { label: "Niveau moyen", value: avgLevel, suffix: "/5", decimals: 1, icon: TrendingUp, color: "text-blue-400" },
              { label: "Maîtrisées", value: gapStats?.mastered ?? skills.filter(s => s.current_level >= 4).length, suffix: "", icon: CheckCircle2, color: "text-emerald-400" },
              { label: "Lacunes crit.", value: gapStats?.critical_gaps ?? 0, suffix: "", icon: Flame, color: "text-red-400" },
            ].map((k, i) => (
              <div key={i} className="flex flex-col gap-1">
                <div className="flex items-center gap-1.5">
                  <k.icon className={`w-3.5 h-3.5 ${k.color}`} />
                  <span className="text-[10px] text-white/50 uppercase tracking-widest font-semibold">{k.label}</span>
                </div>
                <p className="text-3xl font-bold text-white leading-none">
                  <Counter to={k.value} suffix={k.suffix} decimals={k.decimals ?? 0} />
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Top skills strip */}
        {topSkills.length > 0 && (
          <div className="relative mt-6 pt-5 border-t border-white/10">
            <p className="text-[10px] text-white/40 uppercase tracking-widest font-semibold mb-3">Points forts</p>
            <div className="flex flex-wrap gap-2">
              {topSkills.map((s, i) => (
                <div key={i} className="flex items-center gap-2 bg-white/8 backdrop-blur-sm border border-white/10 rounded-full px-3 py-1.5">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: LEVEL_COLOR[s.current_level] }} />
                  <span className="text-xs font-medium text-white/80">{s.skill_name}</span>
                  <span className="text-[10px] text-white/40">{s.current_level}/5</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── Tabs ────────────────────────────────────────────────────────────── */}
      <div className="flex gap-1 bg-slate-100 dark:bg-slate-800/60 p-1 rounded-2xl w-fit overflow-x-auto">
        {([
          { id: "overview", label: "Vue d'ensemble", icon: BarChart3 },
          { id: "skills", label: "Compétences", icon: Brain },
          { id: "gaps", label: "Écarts", icon: Target },
          { id: "tasks", label: "Tâches", icon: BookOpen },
          { id: "progress", label: "Progression", icon: Activity },
        ] as const).map(t => (
          <Tab key={t.id} id={t.id} active={tab === t.id} icon={t.icon} label={t.label} onClick={setTab} />
        ))}
      </div>

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* TAB: OVERVIEW */}
      {tab === "overview" && (
        <div className="space-y-5">
          {/* Charts row */}
          <div className="grid md:grid-cols-1 gap-5">
            
            

            {/* Level distribution */}
            <div className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
              <p className="text-sm font-semibold text-slate-800 dark:text-white mb-1">Distribution des niveaux</p>
              <p className="text-xs text-slate-400 mb-4">Nombre de compétences par niveau</p>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={levelDist} barSize={32}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" className="dark:stroke-slate-700/50" />
                  <XAxis dataKey="name" tick={{ fontSize: 9, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip content={<CT />} cursor={{ fill: "rgba(168,85,247,0.05)" }} />
                  <Bar dataKey="count" name="Compétences" radius={[6, 6, 0, 0]}>
                    {levelDist.map((e, i) => <Cell key={i} fill={e.color} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Stats cards row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Training */}
            {trainingStats && (
              <div className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center">
                    <BookOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  </div>
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Formations</span>
                </div>
                <p className="text-2xl font-bold text-slate-900 dark:text-white">{trainingStats.total_trainings}</p>
                <div className="mt-2 space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Terminées</span>
                    <span className="font-semibold text-emerald-600">{trainingStats.completed}</span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">En cours</span>
                    <span className="font-semibold text-blue-600">{trainingStats.in_progress}</span>
                  </div>
                  {trainingStats.avg_progress > 0 && (
                    <div className="h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full mt-2">
                      <div className="h-full bg-blue-500 rounded-full" style={{ width: `${trainingStats.avg_progress}%` }} />
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Evaluation */}
            {evalStats && evalStats.total_evaluations > 0 && (
              <div className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-900/20 flex items-center justify-center">
                    <Star className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  </div>
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Évaluations</span>
                </div>
                <p className="text-2xl font-bold text-slate-900 dark:text-white">{evalStats.avg_score?.toFixed(1)}<span className="text-sm font-normal text-slate-400">/20</span></p>
                <div className="mt-2 space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Meilleur</span>
                    <span className="font-semibold text-emerald-600">{evalStats.best_score}</span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Total</span>
                    <span className="font-semibold text-slate-600 dark:text-slate-300">{evalStats.total_evaluations}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Type distribution */}
            {typeDist.length > 0 && (
              <div className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-8 h-8 rounded-lg bg-violet-50 dark:bg-violet-900/20 flex items-center justify-center">
                    <Layers className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                  </div>
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Types</span>
                </div>
                <div className="space-y-2.5">
                  {typeDist.map((t, i) => (
                    <div key={i}>
                      <div className="flex justify-between text-[11px] mb-1">
                        <span className="text-slate-500 dark:text-slate-400 capitalize">{t.type === "savoir-faire" ? "Savoir-faire" : "Savoir-être"}</span>
                        <span className="font-semibold text-slate-700 dark:text-slate-200">{t.total}</span>
                      </div>
                      <div className="h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full">
                        <div className="h-full rounded-full transition-all"
                          style={{ width: `${(t.total / skills.length) * 100}%`, backgroundColor: i === 0 ? "#6366f1" : "#a855f7" }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Gap summary */}
            {gapStats && (
              <div className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-8 h-8 rounded-lg bg-red-50 dark:bg-red-900/20 flex items-center justify-center">
                    <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400" />
                  </div>
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Écarts</span>
                </div>
                <div className="space-y-2">
                  {[
                    { label: "Critiques", value: gapStats.critical_gaps, color: "bg-red-500" },
                    { label: "Moyens", value: gapStats.medium_gaps, color: "bg-amber-400" },
                    { label: "Maîtrisés", value: gapStats.mastered, color: "bg-emerald-500" },
                  ].map((g, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full flex-shrink-0 ${g.color}`} />
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 flex-1">{g.label}</span>
                      <span className="text-sm font-bold text-slate-800 dark:text-white">{g.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Critical skills alert */}
          {criticalSkills.length > 0 && (
            <div className="bg-red-50 dark:bg-red-900/10 rounded-2xl border border-red-200 dark:border-red-800 p-5">
              <div className="flex items-center gap-2 mb-4">
                <Flame className="w-4 h-4 text-red-500" />
                <h3 className="text-sm font-semibold text-red-700 dark:text-red-300">Compétences critiques à développer</h3>
              </div>
              <div className="space-y-2">
                {criticalSkills.map((s, i) => (
                  <div key={i} className="flex items-center gap-3 bg-white dark:bg-slate-800/60 rounded-xl p-3 border border-red-100 dark:border-red-800/40">
                    <span className="text-sm font-medium text-slate-800 dark:text-white flex-1 truncate">{s.name}</span>
                    <LevelBar level={s.current_level} required={s.required_level} />
                    <div className="text-right flex-shrink-0 ml-2">
                      <span className="text-xs text-red-600 dark:text-red-400 font-semibold block">{LEVEL_LABEL[s.current_level]}</span>
                      <span className="text-[10px] text-slate-400">→ {LEVEL_LABEL[s.required_level]}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* TAB: SKILLS */}
      {tab === "skills" && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap gap-2 items-center">
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher…"
                className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 text-slate-800 dark:text-white placeholder:text-slate-400" />
            </div>
            <div className="relative">
              <select value={filterCat} onChange={e => setFilterCat(e.target.value)}
                className="pl-3 pr-8 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500 appearance-none">
                <option value="all">Toutes catégories</option>
                {categories.map(c => <option key={c}>{c}</option>)}
              </select>
              <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            </div>
            <div className="relative">
              <select value={sortBy} onChange={e => setSortBy(e.target.value as any)}
                className="pl-3 pr-8 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500 appearance-none">
                <option value="level">Par niveau</option>
                <option value="name">Par nom</option>
                <option value="category">Par catégorie</option>
              </select>
              <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            </div>
            <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl ml-auto">
              {(["grid", "list"] as const).map(v => (
                <button key={v} onClick={() => setViewMode(v)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${viewMode === v ? "bg-white dark:bg-slate-700 text-violet-600 shadow-sm" : "text-slate-400"}`}>
                  {v === "grid" ? "Grille" : "Liste"}
                </button>
              ))}
            </div>
          </div>
          <p className="text-xs text-slate-400">{filtered.length} résultat{filtered.length !== 1 ? "s" : ""}</p>

          {filtered.length === 0 ? (
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-16 text-center">
              <Brain className="w-10 h-10 text-slate-200 mx-auto mb-3" />
              <p className="text-slate-500 text-sm">Aucune compétence trouvée</p>
            </div>
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filtered.map(s => {
                const badgeCls = LEVEL_BG[s.current_level] ?? LEVEL_BG[0];
                return (
                  <div key={s.skill_id}
                    className="group bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200">
                    {/* Top accent */}
                    <div className="h-0.5 rounded-full mb-3 transition-all"
                      style={{ background: `linear-gradient(90deg, ${LEVEL_COLOR[s.current_level]}, transparent)` }} />
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-800 dark:text-white leading-snug">{s.skill_name}</p>
                        {s.skill_category && (
                          <span className="inline-block text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500 mt-1">
                            {s.skill_category}
                          </span>
                        )}
                      </div>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold flex-shrink-0 ${badgeCls}`}>
                        {LEVEL_LABEL[s.current_level]}
                      </span>
                    </div>
                    <LevelBar level={s.current_level} />
                    <p className="text-right text-xs text-slate-400 mt-1.5 font-medium">{s.current_level}<span className="text-slate-300">/5</span></p>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden divide-y divide-slate-100 dark:divide-slate-700/40">
              {filtered.map(s => {
                const badgeCls = LEVEL_BG[s.current_level] ?? LEVEL_BG[0];
                return (
                  <div key={s.skill_id} className="flex items-center gap-4 px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-700/20 transition-colors">
                    <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: LEVEL_COLOR[s.current_level] }} />
                    <div className="flex-1 min-w-0">
                      <span className="text-sm font-semibold text-slate-800 dark:text-white">{s.skill_name}</span>
                      {s.skill_category && <span className="ml-2 text-[10px] text-slate-400">{s.skill_category}</span>}
                    </div>
                    <div className="w-28 flex-shrink-0"><LevelBar level={s.current_level} /></div>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0 ${badgeCls}`}>
                      {LEVEL_LABEL[s.current_level]}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* TAB: GAPS */}
      {tab === "gaps" && (
        <div className="space-y-4">
          {skillGap.length === 0 ? (
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-16 text-center">
              <Shield className="w-10 h-10 text-emerald-300 mx-auto mb-3" />
              <p className="font-semibold text-slate-600 dark:text-slate-300">Aucun écart détecté !</p>
              <p className="text-xs text-slate-400 mt-1">Vous maîtrisez toutes les compétences requises.</p>
            </div>
          ) : (
            <>
              {/* Gap bar chart */}
              <div className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
                <p className="text-sm font-semibold text-slate-800 dark:text-white mb-1">Analyse des écarts</p>
                <p className="text-xs text-slate-400 mb-5">Niveau actuel vs niveau requis</p>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={skillGap.slice(0, 10).map(g => ({
                    name: g.name.length > 14 ? g.name.slice(0, 13) + "…" : g.name,
                    Actuel: g.current_level, Requis: g.required_level
                  }))} barSize={14} barCategoryGap="35%">
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" tick={{ fontSize: 9, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 5]} tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                    <Tooltip content={<CT />} cursor={{ fill: "rgba(168,85,247,0.04)" }} />
                    <Bar dataKey="Requis" fill="#e2e8f0" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Actuel" fill="#a855f7" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Gap list */}
              <div className="space-y-2">
                {skillGap.map((g, i) => {
                  const priority = g.gap >= 3 ? "CRITICAL" : g.gap >= 2 ? "HIGH" : g.gap >= 1 ? "MEDIUM" : "OK";
                  const priCfg = {
                    CRITICAL: { cls: "bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-800", badge: "text-red-600 bg-red-100", label: "Critique" },
                    HIGH: { cls: "bg-orange-50 dark:bg-orange-900/10 border-orange-200 dark:border-orange-800", badge: "text-orange-600 bg-orange-100", label: "Élevé" },
                    MEDIUM: { cls: "bg-amber-50 dark:bg-amber-900/10 border-amber-200 dark:border-amber-800", badge: "text-amber-600 bg-amber-100", label: "Moyen" },
                    OK: { cls: "bg-emerald-50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800", badge: "text-emerald-600 bg-emerald-100", label: "OK" },
                  }[priority];
                  return (
                    <div key={i} className={`flex items-center gap-4 rounded-xl border p-4 ${priCfg.cls}`}>
                      <span className="text-sm font-semibold text-slate-800 dark:text-white flex-1 truncate">{g.name}</span>
                      <div className="flex items-center gap-3 flex-shrink-0">
                        <div className="text-center">
                          <p className="text-lg font-bold text-slate-800 dark:text-white leading-none">{g.current_level}</p>
                          <p className="text-[9px] text-slate-400 mt-0.5">Actuel</p>
                        </div>
                        <div className="w-8 h-px bg-slate-300 dark:bg-slate-600" />
                        <div className="text-center">
                          <p className="text-lg font-bold text-slate-500 leading-none">{g.required_level}</p>
                          <p className="text-[9px] text-slate-400 mt-0.5">Requis</p>
                        </div>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${priCfg.badge}`}>{priCfg.label}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* TAB: TASKS */}
      {tab === "tasks" && (
        <div className="space-y-4">
          {taskStats.length === 0 ? (
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-16 text-center">
              <BookOpen className="w-10 h-10 text-slate-200 mx-auto mb-3" />
              <p className="text-slate-500 text-sm">Aucune tâche définie</p>
            </div>
          ) : (
            <>
              {/* Global task progress */}
              <div className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Award className="w-4 h-4 text-violet-500" />
                    <span className="font-semibold text-sm text-slate-800 dark:text-white">Progression globale des tâches</span>
                  </div>
                  <span className="text-sm font-bold text-violet-600">
                    {taskStats.reduce((a, t) => a + t.completed_tasks, 0)}/{taskStats.reduce((a, t) => a + t.total_tasks, 0)}
                  </span>
                </div>
                <div className="h-3 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-violet-500 to-purple-500 rounded-full transition-all duration-700"
                    style={{
                      width: `${taskStats.reduce((a, t) => a + t.total_tasks, 0) > 0
                        ? (taskStats.reduce((a, t) => a + t.completed_tasks, 0) / taskStats.reduce((a, t) => a + t.total_tasks, 0)) * 100
                        : 0}%`
                    }} />
                </div>
              </div>

              {/* Per-skill task cards */}
              <div className="grid sm:grid-cols-2 gap-3">
                {taskStats.map((t, i) => {
                  const pct = t.total_tasks > 0 ? (t.completed_tasks / t.total_tasks) * 100 : 0;
                  return (
                    <div key={i} className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <p className="text-sm font-semibold text-slate-800 dark:text-white leading-snug">{t.skill_name}</p>
                        <span className="text-xs font-bold text-slate-500 flex-shrink-0">{t.completed_tasks}/{t.total_tasks}</span>
                      </div>
                      <div className="h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full mb-2">
                        <div className="h-full rounded-full transition-all duration-700"
                          style={{ width: `${pct}%`, backgroundColor: pct >= 80 ? "#10b981" : pct >= 50 ? "#f59e0b" : "#6366f1" }} />
                      </div>
                      <div className="flex justify-between text-[11px] text-slate-400">
                        <span className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3 text-emerald-500" />{t.completed_tasks} maîtrisées</span>
                        <span className="flex items-center gap-1"><Clock className="w-3 h-3 text-amber-500" />{t.remaining_tasks} restantes</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* TAB: PROGRESS */}
      {tab === "progress" && (
        <div className="space-y-5">
          {/* Trend chart */}
          <div className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
            <p className="text-sm font-semibold text-slate-800 dark:text-white mb-1">Tendance d'apprentissage</p>
            <p className="text-xs text-slate-400 mb-5">Évolution du niveau moyen dans le temps</p>
            {trend.length === 0 ? (
              <p className="text-slate-400 text-sm text-center py-12">Pas encore de données de progression</p>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={trend}>
                  <defs>
                    <linearGradient id="gradPurple" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#a855f7" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#a855f7" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="date" tick={{ fontSize: 9, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 5]} tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CT />} />
                  <Area type="monotone" dataKey="avg_level" name="Niveau moyen"
                    stroke="#a855f7" strokeWidth={2.5} fill="url(#gradPurple)" dot={{ fill: "#a855f7", r: 3 }} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Progression list */}
          <div className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700">
              <p className="text-sm font-semibold text-slate-800 dark:text-white">Dernières mises à jour</p>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-700/40">
              {[...skills]
                .filter(s => s.updated_at)
                .sort((a, b) => new Date(b.updated_at!).getTime() - new Date(a.updated_at!).getTime())
                .slice(0, 10)
                .map((s, i) => (
                  <div key={i} className="flex items-center gap-4 px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-700/20 transition-colors">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{ backgroundColor: `${LEVEL_COLOR[s.current_level]}20` }}>
                      <Zap className="w-4 h-4" style={{ color: LEVEL_COLOR[s.current_level] }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-800 dark:text-white truncate">{s.skill_name}</p>
                      {s.updated_at && (
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {new Date(s.updated_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}
                        </p>
                      )}
                    </div>
                    <div className="w-20 flex-shrink-0"><LevelBar level={s.current_level} /></div>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0 ${LEVEL_BG[s.current_level]}`}>
                      {LEVEL_LABEL[s.current_level]}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}