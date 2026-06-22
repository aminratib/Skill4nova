import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../contexts/AuthContext";
import {
  Briefcase, Target, AlertTriangle, CheckCircle2, Flame,
  AlertCircle, RefreshCw, Building2, Layers, Star,
  BookOpen, ClipboardList, TrendingUp, Award, ChevronDown,
  ChevronUp, Zap, ShieldCheck, Brain, Wrench, GraduationCap,
  BarChart3, Activity, ArrowUpRight, Sparkles, Trophy, Clock
} from "lucide-react";
import {
  RadarChart, PolarGrid, PolarAngleAxis, Radar,
  ResponsiveContainer, Tooltip, BarChart, Bar,
  XAxis, YAxis, CartesianGrid
} from "recharts";

// ─── Types ────────────────────────────────────────────────────────────────────
interface Job {
  id: number;
  title: string;
  level: string;
  category_name: string;
  department: string;
  description?: string;
}

interface Gap {
  skill_id: number;
  skill_name: string;
  skill_category: string;
  skill_type: "savoir-faire" | "savoir-etre";
  skill_description?: string;
  required_level: number;
  current_level: number;
  gap: number;
  priority: "CRITICAL" | "HIGH" | "MEDIUM" | "OK";
  tasks?: SkillTask[];
}

interface SkillTask {
  id: number;
  level: number;
  description: string;
}

interface Summary {
  total_required: number;
  critical: number;
  high: number;
  medium: number;
  ok: number;
}

interface TrainingInfo {
  total: number;
  completed: number;
  in_progress: number;
  not_started: number;
}

const API_BASE = "http://localhost:5000";

const PRIORITY_CFG = {
  CRITICAL: {
    label: "Critique", gradient: "from-red-500 to-rose-600",
    bg: "bg-red-50 dark:bg-red-900/15", border: "border-red-200 dark:border-red-700",
    text: "text-red-700 dark:text-red-300", bar: "#ef4444", Icon: Flame,
    dot: "bg-red-500", ring: "ring-red-200 dark:ring-red-800"
  },
  HIGH: {
    label: "Élevé", gradient: "from-orange-500 to-amber-500",
    bg: "bg-orange-50 dark:bg-orange-900/15", border: "border-orange-200 dark:border-orange-700",
    text: "text-orange-700 dark:text-orange-300", bar: "#f97316", Icon: AlertTriangle,
    dot: "bg-orange-500", ring: "ring-orange-200 dark:ring-orange-800"
  },
  MEDIUM: {
    label: "Moyen", gradient: "from-amber-400 to-yellow-500",
    bg: "bg-amber-50 dark:bg-amber-900/15", border: "border-amber-200 dark:border-amber-700",
    text: "text-amber-700 dark:text-amber-300", bar: "#f59e0b", Icon: AlertCircle,
    dot: "bg-amber-500", ring: "ring-amber-200 dark:ring-amber-800"
  },
  OK: {
    label: "Maîtrisé", gradient: "from-emerald-500 to-teal-500",
    bg: "bg-emerald-50 dark:bg-emerald-900/15", border: "border-emerald-200 dark:border-emerald-700",
    text: "text-emerald-700 dark:text-emerald-300", bar: "#10b981", Icon: CheckCircle2,
    dot: "bg-emerald-500", ring: "ring-emerald-200 dark:ring-emerald-800"
  },
};

const LEVEL_LABELS: Record<number, string> = {
  0: "Aucun", 1: "Débutant", 2: "Basique",
  3: "Intermédiaire", 4: "Avancé", 5: "Expert",
};

const LEVEL_COLORS: Record<number, string> = {
  0: "#94a3b8", 1: "#60a5fa", 2: "#34d399",
  3: "#fbbf24", 4: "#f97316", 5: "#a855f7",
};

// ─── Custom Tooltip ──────────────────────────────────────────────────────────
const CT = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-2xl text-xs min-w-[140px]">
      {label && <p className="font-semibold text-slate-700 dark:text-slate-200 mb-2 border-b border-slate-100 dark:border-slate-700 pb-1.5">{label}</p>}
      {payload.map((p: any, i: number) => (
        <div key={i} className="flex items-center justify-between gap-4 py-0.5">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color || "#6366f1" }} />
            <span className="text-slate-500">{p.name}</span>
          </div>
          <span className="font-bold text-slate-800 dark:text-white">{p.value}</span>
        </div>
      ))}
    </div>
  );
};

// ─── Animated Score Arc ───────────────────────────────────────────────────────
function ScoreArc({ score }: { score: number }) {
  const r = 57;
  const circ = 2 * Math.PI * r;
  const col = score >= 80 ? "#10b981" : score >= 60 ? "#f59e0b" : "#ef4444";
  const label = score >= 80 ? "Excellent" : score >= 60 ? "Bon niveau" : "À renforcer";
  const emoji = score >= 80 ? "🏆" : score >= 60 ? "📈" : "🎯";

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative">
        <svg width="128" height="128" viewBox="0 0 128 128">
          {/* Track */}
          <circle cx="64" cy="64" r={r} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="10" />
          {/* Glow ring */}
          <circle cx="64" cy="64" r={r} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="14" />
          {/* Progress */}
          <circle cx="64" cy="64" r={r} fill="none" stroke="white" strokeWidth="10"
            strokeDasharray={`${(score / 100) * circ} ${circ}`}
            strokeLinecap="round"
            transform="rotate(-90 64 64)"
            style={{ transition: "stroke-dasharray 1.2s cubic-bezier(0.34, 1.56, 0.64, 1)", filter: "drop-shadow(0 0 6px rgba(255,255,255,0.4))" }} />
          {/* Score text */}
          <text x="64" y="57" textAnchor="middle" fontSize="26" fontWeight="800" fill="white">{score}%</text>
          <text x="64" y="74" textAnchor="middle" fontSize="10" fill="rgba(255,255,255,0.6)" fontWeight="500">Conformité</text>
        </svg>
      </div>
      <div className="flex items-center gap-1.5 bg-white/10 backdrop-blur-sm px-3 py-1 rounded-full border border-white/15">
        <span className="text-sm">{emoji}</span>
        <span className="text-xs text-white/80 font-medium">{label}</span>
      </div>
    </div>
  );
}

// ─── Skill Progress Bar (inline stacked) ─────────────────────────────────────
function SkillProgressBar({ current, required }: { current: number; required: number }) {
  const currentPct = (current / 5) * 100;
  const requiredPct = (required / 5) * 100;
  return (
    <div className="relative h-3 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
      {/* Required marker */}
      <div className="absolute top-0 h-full w-0.5 bg-slate-400/60 dark:bg-slate-400/40 z-10"
        style={{ left: `${requiredPct}%` }} />
      {/* Current fill */}
      <div className="h-full rounded-full transition-all duration-700"
        style={{ width: `${currentPct}%`, backgroundColor: LEVEL_COLORS[current] }} />
    </div>
  );
}

// ─── Level Dots ──────────────────────────────────────────────────────────────
function LevelDots({ level, max = 5 }: { level: number; max?: number }) {
  return (
    <div className="flex gap-1 items-center">
      {Array.from({ length: max }, (_, i) => (
        <div key={i} className={`w-2.5 h-2.5 rounded-full transition-all ${i < level ? "opacity-100" : "opacity-20 bg-slate-300 dark:bg-slate-600"}`}
          style={i < level ? { backgroundColor: LEVEL_COLORS[level] } : {}} />
      ))}
    </div>
  );
}

// ─── Skill Card ──────────────────────────────────────────────────────────────
function SkillCard({ gap }: { gap: Gap }) {
  const [expanded, setExpanded] = useState(false);
  const cfg = PRIORITY_CFG[gap.priority];
  const Ic = cfg.Icon;
  const hasTasks = gap.tasks && gap.tasks.length > 0;
  const isKnowHow = gap.skill_type === "savoir-faire";

  return (
    <div className={`group bg-white dark:bg-slate-800/80 rounded-2xl border ${cfg.border} overflow-hidden transition-all duration-200 hover:shadow-lg hover:-translate-y-0.5`}>
      <div className={`h-0.5 bg-gradient-to-r ${cfg.gradient}`} />
      <div className="p-4">
        <div className="flex items-start gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 bg-gradient-to-br ${cfg.gradient} shadow-sm`}>
            <Ic className="w-5 h-5 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-sm text-slate-800 dark:text-white">{gap.skill_name}</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${cfg.bg} ${cfg.border} ${cfg.text}`}>
                    {cfg.label}
                  </span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${isKnowHow
                    ? "bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-700"
                    : "bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-700"}`}>
                    {isKnowHow ? "Savoir-faire" : "Savoir-être"}
                  </span>
                </div>
                {gap.skill_category && (
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5 block">{gap.skill_category}</span>
                )}
              </div>
              {gap.gap > 0 ? (
                <div className={`flex-shrink-0 text-center px-2.5 py-1 rounded-lg ${cfg.bg} border ${cfg.border}`}>
                  <p className={`text-base font-bold leading-none ${cfg.text}`}>+{gap.gap}</p>
                  <p className={`text-[9px] mt-0.5 ${cfg.text}`}>niveau{gap.gap > 1 ? "x" : ""}</p>
                </div>
              ) : (
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                </div>
              )}
            </div>

            <div className="mt-3 space-y-1.5">
              <div className="flex items-center gap-2 text-xs">
                <span className="w-14 text-slate-500 shrink-0">Actuel</span>
                <div className="flex-1">
                  <SkillProgressBar current={gap.current_level} required={gap.required_level} />
                </div>
                <span className="w-24 text-right font-medium text-slate-600 dark:text-slate-300 shrink-0">
                  {LEVEL_LABELS[gap.current_level]}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="w-14 text-slate-400 shrink-0">Requis</span>
                <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
                <span className="w-24 text-right text-slate-400 dark:text-slate-500 shrink-0">
                  {LEVEL_LABELS[gap.required_level]}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between mt-3">
              <LevelDots level={gap.current_level} />
              {hasTasks && (
                <button onClick={() => setExpanded(e => !e)}
                  className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  <ClipboardList className="w-3.5 h-3.5" />
                  {gap.tasks!.length} tâche{gap.tasks!.length > 1 ? "s" : ""}
                  {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>
              )}
            </div>
          </div>
        </div>

        {expanded && hasTasks && (
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-700 space-y-2.5">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide flex items-center gap-1.5">
              <ClipboardList className="w-3.5 h-3.5" /> Tâches à maîtriser
            </p>
            {gap.tasks!.map((task) => (
              <div key={task.id} className="flex items-start gap-2.5">
                <div className="flex-shrink-0 mt-0.5">
                  <div className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-white"
                    style={{ backgroundColor: LEVEL_COLORS[task.level] }}>
                    {task.level}
                  </div>
                </div>
                <div className="flex-1">
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{task.description}</p>
                  <span className="text-[10px] text-slate-400">{LEVEL_LABELS[task.level]}</span>
                </div>
                {gap.current_level >= task.level ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0 mt-0.5" />
                ) : (
                  <div className="w-3.5 h-3.5 rounded-full border border-slate-300 dark:border-slate-600 flex-shrink-0 mt-0.5" />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── KPI Pill ─────────────────────────────────────────────────────────────────
function KpiPill({ value, label, icon: Icon, highlight }: { value: number; label: string; icon: any; highlight?: boolean }) {
  return (
    <div className={`flex flex-col items-center gap-0.5 px-4 py-3 rounded-2xl transition-all ${highlight && value > 0
      ? "bg-white/15 ring-1 ring-white/20"
      : "bg-white/8"
      }`}>
      <div className="flex items-center gap-1.5">
        <Icon className={`w-3.5 h-3.5 ${highlight && value > 0 ? "text-red-300" : "text-white/50"}`} />
        <span className={`text-2xl font-bold leading-none ${highlight && value > 0 ? "text-white" : "text-white/80"}`}>{value}</span>
      </div>
      <span className="text-[10px] text-white/55 font-medium tracking-wide">{label}</span>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function EmployeePostePage() {
  const { token } = useAuth();
  const [job, setJob] = useState<Job | null>(null);
  const [gaps, setGaps] = useState<Gap[]>([]);
  const [score, setScore] = useState(0);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [training, setTraining] = useState<TrainingInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"overview" | "skills" | "tasks" | "stats">("overview");
  const [filterType, setFilterType] = useState<"all" | "savoir-faire" | "savoir-etre">("all");
  const [filterPriority, setFilterPriority] = useState<"all" | "CRITICAL" | "HIGH" | "MEDIUM" | "OK">("all");

  const fetchData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [gapRes, trainingRes] = await Promise.all([
        fetch(`${API_BASE}/employee/job-gap-analysis`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API_BASE}/employee/trainings`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => null),
      ]);
      const gapData = await gapRes.json();
      if (!gapData.error) {
        setJob(gapData.job);
        setGaps(gapData.gaps ?? []);
        setScore(gapData.score ?? 0);
        setSummary(gapData.summary ?? null);
      }
      if (trainingRes?.ok) {
        const tData = await trainingRes.json();
        setTraining(tData.summary ?? null);
      }
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const filteredGaps = gaps.filter(g => {
    const typeOk = filterType === "all" || g.skill_type === filterType;
    const priorityOk = filterPriority === "all" || g.priority === filterPriority;
    return typeOk && priorityOk;
  });

  const savoirFaire = gaps.filter(g => g.skill_type === "savoir-faire");
  const savoirEtre = gaps.filter(g => g.skill_type === "savoir-etre");

  const allTasks = gaps.flatMap(g =>
    (g.tasks ?? []).map(t => ({ ...t, skill_name: g.skill_name, skill_type: g.skill_type, current_level: g.current_level, gap: g.gap, priority: g.priority }))
  );
  const pendingTasks = allTasks.filter(t => t.current_level < t.level);
  const doneTasks = allTasks.filter(t => t.current_level >= t.level);

  const radarData = Object.entries(
    gaps.reduce((acc, g) => {
      const cat = g.skill_category || "Autre";
      if (!acc[cat]) acc[cat] = { required: 0, current: 0, count: 0 };
      acc[cat].required += g.required_level;
      acc[cat].current += g.current_level;
      acc[cat].count++;
      return acc;
    }, {} as Record<string, { required: number; current: number; count: number }>)
  ).map(([cat, v]) => ({
    category: cat.length > 14 ? cat.slice(0, 13) + "…" : cat,
    Requis: +(v.required / v.count).toFixed(1),
    Actuel: +(v.current / v.count).toFixed(1),
  }));

  const urgentSkills = gaps.filter(g => g.priority === "CRITICAL" || g.priority === "HIGH").slice(0, 3);
  const masteredCount = summary?.ok ?? 0;
  const gapCount = (summary?.critical ?? 0) + (summary?.high ?? 0) + (summary?.medium ?? 0);

  // ── Loading ─────────────────────────────────────────────────────────────────
  if (loading) return (
    <div className="flex items-center justify-center min-h-[500px]">
      <div className="flex flex-col items-center gap-4">
        <div className="relative w-12 h-12">
          <div className="absolute inset-0 rounded-full border-2 border-indigo-100 dark:border-indigo-900" />
          <div className="absolute inset-0 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
        </div>
        <p className="text-sm text-slate-500 animate-pulse">Chargement de votre profil…</p>
      </div>
    </div>
  );

  if (!job) return (
    <div className="flex items-center justify-center min-h-[500px]">
      <div className="text-center space-y-4 max-w-sm">
        <div className="w-20 h-20 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto">
          <Briefcase className="w-10 h-10 text-slate-300" />
        </div>
        <div>
          <p className="font-bold text-slate-700 dark:text-slate-200 text-lg">Aucun poste assigné</p>
          <p className="text-sm text-slate-400 mt-1">Contactez votre responsable RH pour vous affecter un poste.</p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="p-4 lg:p-3 space-y-5 max-w-6xl mx-auto">

      {/* ── Page Title Row ──────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-indigo-600 flex items-center justify-center">
            <Briefcase className="w-4 h-4 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">Mon Poste</h1>
            <p className="text-xs text-slate-400">Compétences, exigences & progression</p>
          </div>
        </div>
        <button onClick={fetchData}
          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-400 hover:text-indigo-600 hover:border-indigo-300 transition-all">
          <RefreshCw className="w-3.5 h-3.5" />
          Actualiser
        </button>
      </div>

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* ── HERO SECTION ───────────────────────────────────────────────────── */}
      {/* ══════════════════════════════════════════════════════════════════════ */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-950">
        {/* Subtle grid texture */}
        <div className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: "radial-gradient(circle, white 1px, transparent 1px)", backgroundSize: "24px 24px" }} />
        {/* Ambient glows */}
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-violet-600/20 blur-3xl" />
        <div className="absolute -bottom-16 -left-16 w-56 h-56 rounded-full bg-indigo-500/15 blur-3xl" />
        <div className="absolute top-1/2 left-1/3 w-40 h-40 rounded-full bg-purple-500/10 blur-2xl" />

        <div className="relative p-6 lg:p-8">
          {/* ── Top row: job info + score ────────────────────────────────────── */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 lg:gap-8">

            {/* Left: Job identity */}
            <div className="flex items-start gap-4 flex-1 min-w-0">
              {/* Icon */}
              <div className="relative flex-shrink-0">
                <div className="w-16 h-16 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/20 flex items-center justify-center">
                  <Briefcase className="w-8 h-8 text-white" />
                </div>
                {/* Online indicator */}
                <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-400 border-2 border-slate-900 flex items-center justify-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-white" />
                </div>
              </div>

              {/* Job details */}
              <div className="min-w-0 flex-1">
                <p className="text-indigo-300/70 text-[10px] font-semibold uppercase tracking-widest mb-1.5 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Poste actuel
                </p>
                <h2 className="text-xl lg:text-2xl font-bold text-white leading-tight truncate">{job.title}</h2>

                {/* Tags */}
                <div className="flex flex-wrap gap-2 mt-2.5">
                  {job.level && (
                    <span className="flex items-center gap-1.5 text-[11px] text-white/75 bg-white/8 hover:bg-white/12 px-3 py-1 rounded-full border border-white/10 transition-colors cursor-default">
                      <Star className="w-3 h-3 text-amber-300" /> {job.level}
                    </span>
                  )}
                  {job.department && (
                    <span className="flex items-center gap-1.5 text-[11px] text-white/75 bg-white/8 hover:bg-white/12 px-3 py-1 rounded-full border border-white/10 transition-colors cursor-default">
                      <Building2 className="w-3 h-3 text-blue-300" /> {job.department}
                    </span>
                  )}
                  {job.category_name && (
                    <span className="flex items-center gap-1.5 text-[11px] text-white/75 bg-white/8 hover:bg-white/12 px-3 py-1 rounded-full border border-white/10 transition-colors cursor-default">
                      <Layers className="w-3 h-3 text-purple-300" /> {job.category_name}
                    </span>
                  )}
                </div>

                {job.description && (
                  <p className="text-white/45 text-xs mt-2.5 leading-relaxed max-w-md line-clamp-2">{job.description}</p>
                )}
              </div>
            </div>

            {/* Right: Score ring */}
            <div className="flex-shrink-0 self-center sm:self-auto">
              <ScoreArc score={score} />
            </div>
          </div>

          {/* ── Divider ──────────────────────────────────────────────────────── */}
          <div className="my-5 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

          {/* ── KPI Strip ────────────────────────────────────────────────────── */}
          {summary && (
            <div className="grid grid-cols-4 gap-2">
              <KpiPill value={summary.total_required} label="Requises" icon={Target} />
              <KpiPill value={summary.critical} label="Critiques" icon={Flame} highlight />
              <KpiPill value={summary.high + summary.medium} label="À améliorer" icon={TrendingUp} />
              <KpiPill value={summary.ok} label="Maîtrisées" icon={ShieldCheck} />
            </div>
          )}

          {/* ── Insight Banner (contextual) ──────────────────────────────────── */}
          {urgentSkills.length > 0 && (
            <div className="mt-4 flex items-start gap-3 bg-white/5 border border-white/10 rounded-2xl px-4 py-3">
              <div className="w-6 h-6 rounded-lg bg-amber-400/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                <Zap className="w-3.5 h-3.5 text-amber-300" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-white/80 mb-1">
                  Priorité de développement
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {urgentSkills.map(g => (
                    <span key={g.skill_id} className="flex items-center gap-1 text-[10px] bg-white/8 border border-white/10 text-white/65 px-2 py-0.5 rounded-full">
                      <ArrowUpRight className="w-2.5 h-2.5 text-amber-300" />
                      {g.skill_name}
                    </span>
                  ))}
                  {gapCount > 3 && (
                    <span className="text-[10px] text-white/40 self-center">+{gapCount - 3} autres</span>
                  )}
                </div>
              </div>
              {masteredCount > 0 && (
                <div className="flex items-center gap-1.5 bg-emerald-400/10 border border-emerald-400/20 rounded-xl px-3 py-1.5 flex-shrink-0">
                  <Trophy className="w-3 h-3 text-emerald-400" />
                  <span className="text-[11px] text-emerald-300 font-semibold">{masteredCount} maîtrisée{masteredCount > 1 ? "s" : ""}</span>
                </div>
              )}
            </div>
          )}

          {/* ── Training quick bar (if available) ────────────────────────────── */}
          {training && training.total > 0 && (
            <div className="mt-3 flex items-center gap-3 bg-white/4 border border-white/8 rounded-xl px-4 py-2.5">
              <GraduationCap className="w-4 h-4 text-indigo-300 flex-shrink-0" />
              <div className="flex-1">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] text-white/60">Formations — {Math.round((training.completed / training.total) * 100)}% complétées</span>
                  <span className="text-[11px] text-white/40">{training.completed}/{training.total}</span>
                </div>
                <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-indigo-400 to-violet-400 rounded-full transition-all duration-700"
                    style={{ width: `${(training.completed / training.total) * 100}%` }} />
                </div>
              </div>
              {training.in_progress > 0 && (
                <div className="flex items-center gap-1 flex-shrink-0">
                  <Clock className="w-3 h-3 text-blue-300" />
                  <span className="text-[11px] text-blue-300">{training.in_progress} en cours</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Tabs ───────────────────────────────────────────────────────────── */}
      <div className="flex gap-1 bg-slate-100 dark:bg-slate-800/60 p-1 rounded-2xl w-fit overflow-x-auto">
        {([
          { id: "overview", label: "Vue d'ensemble", icon: Activity },
          { id: "skills", label: "Compétences", icon: Brain },
          { id: "tasks", label: "Tâches", icon: ClipboardList },
          { id: "stats", label: "Graphiques", icon: BarChart3 },
        ] as const).map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setActiveTab(id)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-all whitespace-nowrap ${activeTab === id
              ? "bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm"
              : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
              }`}>
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* ── TAB: OVERVIEW ──────────────────────────────────────────────────── */}
      {activeTab === "overview" && (
        <div className="space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            {/* Savoir-faire */}
            <div className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center">
                  <Wrench className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <p className="font-semibold text-slate-800 dark:text-white text-sm">Savoir-faire</p>
                  <p className="text-xs text-slate-400">{savoirFaire.length} compétence{savoirFaire.length > 1 ? "s" : ""} techniques</p>
                </div>
              </div>
              <div className="space-y-1.5">
                {(["CRITICAL", "HIGH", "MEDIUM", "OK"] as const).map(p => {
                  const count = savoirFaire.filter(g => g.priority === p).length;
                  const cfg = PRIORITY_CFG[p];
                  return count > 0 ? (
                    <div key={p} className="flex items-center gap-2 text-xs">
                      <div className={`w-2 h-2 rounded-full ${cfg.dot}`} />
                      <span className="text-slate-500 dark:text-slate-400">{cfg.label}</span>
                      <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full">
                        <div className="h-full rounded-full" style={{ width: `${(count / Math.max(savoirFaire.length, 1)) * 100}%`, backgroundColor: cfg.bar }} />
                      </div>
                      <span className="font-semibold text-slate-700 dark:text-slate-300 w-4 text-right">{count}</span>
                    </div>
                  ) : null;
                })}
                {savoirFaire.length === 0 && <p className="text-xs text-slate-400 text-center py-4">Aucune compétence technique requise</p>}
              </div>
            </div>

            {/* Savoir-être */}
            <div className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-900/20 flex items-center justify-center">
                  <Brain className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                </div>
                <div>
                  <p className="font-semibold text-slate-800 dark:text-white text-sm">Savoir-être</p>
                  <p className="text-xs text-slate-400">{savoirEtre.length} compétence{savoirEtre.length > 1 ? "s" : ""} comportementales</p>
                </div>
              </div>
              <div className="space-y-1.5">
                {(["CRITICAL", "HIGH", "MEDIUM", "OK"] as const).map(p => {
                  const count = savoirEtre.filter(g => g.priority === p).length;
                  const cfg = PRIORITY_CFG[p];
                  return count > 0 ? (
                    <div key={p} className="flex items-center gap-2 text-xs">
                      <div className={`w-2 h-2 rounded-full ${cfg.dot}`} />
                      <span className="text-slate-500 dark:text-slate-400">{cfg.label}</span>
                      <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full">
                        <div className="h-full rounded-full" style={{ width: `${(count / Math.max(savoirEtre.length, 1)) * 100}%`, backgroundColor: cfg.bar }} />
                      </div>
                      <span className="font-semibold text-slate-700 dark:text-slate-300 w-4 text-right">{count}</span>
                    </div>
                  ) : null;
                })}
                {savoirEtre.length === 0 && <p className="text-xs text-slate-400 text-center py-4">Aucune compétence comportementale requise</p>}
              </div>
            </div>
          </div>

          {/* Training summary */}
          {training && (
            <div className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
              <div className="flex items-center gap-2 mb-4">
                <GraduationCap className="w-5 h-5 text-indigo-500" />
                <h3 className="font-semibold text-slate-800 dark:text-white text-sm">Mes formations</h3>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: "Terminées", value: training.completed, color: "text-emerald-600", bg: "bg-emerald-50 dark:bg-emerald-900/20" },
                  { label: "En cours", value: training.in_progress, color: "text-blue-600", bg: "bg-blue-50 dark:bg-blue-900/20" },
                  { label: "À démarrer", value: training.not_started, color: "text-slate-600", bg: "bg-slate-50 dark:bg-slate-700/40" },
                ].map((t, i) => (
                  <div key={i} className={`${t.bg} rounded-xl p-3 text-center`}>
                    <p className={`text-2xl font-bold ${t.color}`}>{t.value}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.label}</p>
                  </div>
                ))}
              </div>
              {training.total > 0 && (
                <div className="mt-3">
                  <div className="h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500 rounded-full transition-all duration-700"
                      style={{ width: `${(training.completed / training.total) * 100}%` }} />
                  </div>
                  <p className="text-xs text-slate-400 mt-1.5 text-right">{Math.round((training.completed / training.total) * 100)}% de complétion</p>
                </div>
              )}
            </div>
          )}

          {/* Critical skills */}
          {gaps.filter(g => g.priority === "CRITICAL").length > 0 && (
            <div className="bg-red-50 dark:bg-red-900/10 rounded-2xl border border-red-200 dark:border-red-800 p-5">
              <div className="flex items-center gap-2 mb-3">
                <Flame className="w-4 h-4 text-red-500" />
                <h3 className="font-semibold text-red-700 dark:text-red-300 text-sm">Compétences critiques à développer en priorité</h3>
              </div>
              <div className="space-y-2">
                {gaps.filter(g => g.priority === "CRITICAL").slice(0, 4).map(g => (
                  <div key={g.skill_id} className="flex items-center justify-between bg-white dark:bg-slate-800/50 rounded-xl px-4 py-2.5 border border-red-100 dark:border-red-800/50">
                    <span className="text-sm font-medium text-slate-800 dark:text-white">{g.skill_name}</span>
                    <div className="flex items-center gap-2">
                      <LevelDots level={g.current_level} />
                      <span className="text-xs text-red-600 dark:text-red-400 font-semibold">→ {LEVEL_LABELS[g.required_level]}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── TAB: SKILLS ────────────────────────────────────────────────────── */}
      {activeTab === "skills" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <div className="flex gap-1 bg-slate-100 dark:bg-slate-800/60 p-1 rounded-xl">
              {(["all", "savoir-faire", "savoir-ete"] as const).map(f => (
                <button key={f} onClick={() => setFilterType(f as any)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${filterType === f ? "bg-white dark:bg-slate-700 text-slate-800 dark:text-white shadow-sm" : "text-slate-500"}`}>
                  {f === "all" ? "Tous" : f === "savoir-faire" ? "Savoir-faire" : "Savoir-être"}
                </button>
              ))}
            </div>
            <div className="flex gap-1 bg-slate-100 dark:bg-slate-800/60 p-1 rounded-xl">
              {(["all", "CRITICAL", "HIGH", "MEDIUM", "OK"] as const).map(f => (
                <button key={f} onClick={() => setFilterPriority(f)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${filterPriority === f ? "bg-white dark:bg-slate-700 text-slate-800 dark:text-white shadow-sm" : "text-slate-500"}`}>
                  {f === "all" ? "Tout" : PRIORITY_CFG[f].label}
                </button>
              ))}
            </div>
            <span className="flex items-center text-xs text-slate-400 ml-auto">
              {filteredGaps.length} compétence{filteredGaps.length > 1 ? "s" : ""}
            </span>
          </div>

          {filteredGaps.length === 0 ? (
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-16 text-center">
              <CheckCircle2 className="w-14 h-14 text-emerald-300 mx-auto mb-3" />
              <p className="font-semibold text-slate-600 dark:text-slate-300">Aucune compétence dans ce filtre</p>
            </div>
          ) : (
            <div className="grid gap-3">
              {filteredGaps.map((g, i) => <SkillCard key={`${g.skill_id}-${i}`} gap={g} />)}
            </div>
          )}
        </div>
      )}

      {/* ── TAB: TASKS ─────────────────────────────────────────────────────── */}
      {activeTab === "tasks" && (
        <div className="space-y-5">
          {allTasks.length === 0 ? (
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-16 text-center">
              <BookOpen className="w-14 h-14 text-slate-200 mx-auto mb-3" />
              <p className="font-semibold text-slate-500">Aucune tâche définie pour ce poste</p>
              <p className="text-xs text-slate-400 mt-1">Les tâches sont liées aux compétences requises</p>
            </div>
          ) : (
            <>
              <div className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Award className="w-4 h-4 text-indigo-500" />
                    <span className="font-semibold text-sm text-slate-800 dark:text-white">Progression des tâches</span>
                  </div>
                  <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400">
                    {doneTasks.length}/{allTasks.length}
                  </span>
                </div>
                <div className="h-3 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 rounded-full transition-all duration-700"
                    style={{ width: `${allTasks.length > 0 ? (doneTasks.length / allTasks.length) * 100 : 0}%` }} />
                </div>
                <div className="flex justify-between text-xs text-slate-400 mt-2">
                  <span>{doneTasks.length} maîtrisée{doneTasks.length > 1 ? "s" : ""}</span>
                  <span>{pendingTasks.length} en attente</span>
                </div>
              </div>

              {pendingTasks.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-2">
                    <Zap className="w-4 h-4 text-amber-500" /> À développer ({pendingTasks.length})
                  </h3>
                  <div className="space-y-2">
                    {pendingTasks.map((t, i) => {
                      const cfg = PRIORITY_CFG[t.priority as keyof typeof PRIORITY_CFG];
                      return (
                        <div key={`pending-${i}`} className={`bg-white dark:bg-slate-800/80 rounded-xl border ${cfg.border} p-4 flex items-start gap-3`}>
                          <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0 mt-0.5"
                            style={{ backgroundColor: LEVEL_COLORS[t.level] }}>
                            {t.level}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-0.5">{t.skill_name}</p>
                            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">{t.description}</p>
                            <div className="flex items-center gap-2 mt-1.5">
                              <span className="text-[10px] text-slate-400">Niveau requis: <strong>{LEVEL_LABELS[t.level]}</strong></span>
                              <span className="text-[10px] text-slate-400">·</span>
                              <span className="text-[10px] text-slate-400">Actuel: <strong>{LEVEL_LABELS[t.current_level]}</strong></span>
                            </div>
                          </div>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${cfg.bg} ${cfg.border} ${cfg.text} flex-shrink-0`}>
                            {cfg.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {doneTasks.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Maîtrisées ({doneTasks.length})
                  </h3>
                  <div className="space-y-2">
                    {doneTasks.map((t, i) => (
                      <div key={`done-${i}`} className="bg-white dark:bg-slate-800/80 rounded-xl border border-emerald-200 dark:border-emerald-800/50 p-4 flex items-start gap-3 opacity-75">
                        <CheckCircle2 className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-slate-400 mb-0.5">{t.skill_name}</p>
                          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{t.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ── TAB: STATS ─────────────────────────────────────────────────────── */}
      {activeTab === "stats" && (
        <div className="space-y-5">
          

          <div className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
            <h3 className="font-semibold text-slate-900 dark:text-white text-sm mb-1">Niveaux par compétence</h3>
            <p className="text-xs text-slate-400 mb-5">Vue détaillée compétence par compétence</p>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={gaps.map(g => ({
                name: g.skill_name.length > 14 ? g.skill_name.slice(0, 13) + "…" : g.skill_name,
                Actuel: g.current_level,
                Requis: g.required_level,
              }))} barSize={16} barCategoryGap="30%">
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" className="dark:stroke-slate-700" />
                <XAxis dataKey="name" tick={{ fontSize: 9, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 5]} tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false}
                  tickFormatter={(v) => LEVEL_LABELS[v]?.slice(0, 3) || v} />
                <Tooltip content={<CT />} cursor={{ fill: "rgba(99,102,241,0.04)" }} />
                <Bar dataKey="Requis" fill="#e2e8f0" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Actuel" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {summary && (
            <div className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
              <h3 className="font-semibold text-slate-900 dark:text-white text-sm mb-5">Distribution par priorité</h3>
              <div className="space-y-3">
                {(["CRITICAL", "HIGH", "MEDIUM", "OK"] as const).map(p => {
                  const vals = { CRITICAL: summary.critical, HIGH: summary.high, MEDIUM: summary.medium, OK: summary.ok };
                  const count = vals[p];
                  const cfg = PRIORITY_CFG[p];
                  const pct = summary.total_required > 0 ? (count / summary.total_required) * 100 : 0;
                  return (
                    <div key={p} className="flex items-center gap-3">
                      <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${cfg.dot}`} />
                      <span className="text-sm text-slate-600 dark:text-slate-300 w-24">{cfg.label}</span>
                      <div className="flex-1 h-2.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, backgroundColor: cfg.bar }} />
                      </div>
                      <span className="text-sm font-bold text-slate-700 dark:text-slate-200 w-6 text-right">{count}</span>
                      <span className="text-xs text-slate-400 w-10 text-right">{Math.round(pct)}%</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}