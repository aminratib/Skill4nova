import { useState, useEffect, useMemo, useCallback } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, RadarChart, PolarGrid, PolarAngleAxis, Radar, 
  AreaChart, Area, Legend 
} from "recharts";
import { 
  Users, TrendingUp, TrendingDown, Target, AlertTriangle, CheckCircle2, 
  Brain, Briefcase, RefreshCw, Download, ChevronDown, ArrowUpRight, 
  ArrowDownRight, Activity, Award, BookOpen, Zap, BarChart3, Filter, 
  Eye, Search, X, GraduationCap, User, Calendar, Mail, Phone, MapPin, 
  SlidersHorizontal, LayoutGrid, List, TrendingUpIcon, ArrowRight
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────
interface Employee {
  id: number;
  name: string;
  email: string;
  status?: string;
  job_title?: string;
  job_id?: number;
  hire_date?: string;
  avatar_url?: string;
  department?: string;
  phone?: string;
  skills: EmployeeSkill[];
}

interface EmployeeSkill {
  skill_id: number;
  skill_name: string;
  skill_category: string;
  current_level: number;
}

interface EmployeeWithScore extends Employee {
  score: number;
  gaps: number;
  trainingPlan: TrainingNeed[];
}

interface Job {
  id: number;
  title: string;
  level: string;
  category_name: string;
  department: string;
  employees_count: number;
  required_skills: { skill_id: number; skill_name: string; required_level: number }[];
}

interface Skill {
  id: number;
  name: string;
  category: string;
  type?: string;
}

interface TrainingNeed {
  skill: string;
  skill_id: number;
  current: number;
  required: number;
  gap: number;
}

// ─── Constants ────────────────────────────────────────────────────────────────
const API_BASE ="http://localhost:5000";

const CHART_COLORS = {
  indigo: "#6366f1",
  violet: "#8b5cf6",
  emerald: "#10b981",
  amber: "#f59e0b",
  rose: "#f43f5e",
  sky: "#0ea5e9",
  slate: "#94a3b8",
};

const PIE_PALETTE = [
  "#6366f1","#8b5cf6","#a78bfa","#10b981",
  "#34d399","#f59e0b","#fbbf24","#f43f5e",
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
function computeComplianceScore(emp: Employee, jobs: Job[]): number {
  const job = jobs.find(j => j.id === emp.job_id);
  if (!job || !job.required_skills.length) return 100;
  
  const empMap = new Map(emp.skills.map(s => [s.skill_id, s.current_level]));
  const totalRequired = job.required_skills.reduce((s, r) => s + r.required_level, 0);
  const totalAcquired = job.required_skills.reduce((s, r) => {
    const cur = empMap.get(r.skill_id) ?? 0;
    return s + Math.min(cur, r.required_level);
  }, 0);
  
  return totalRequired > 0 ? Math.round((totalAcquired / totalRequired) * 100) : 100;
}

function computeGapsCount(emp: Employee, jobs: Job[]): number {
  const job = jobs.find(j => j.id === emp.job_id);
  if (!job) return 0;
  
  const empMap = new Map(emp.skills.map(s => [s.skill_id, s.current_level]));
  return job.required_skills.filter(r => (empMap.get(r.skill_id) ?? 0) < r.required_level).length;
}

function getTrainingPlan(emp: Employee, jobs: Job[]): TrainingNeed[] {
  const job = jobs.find(j => j.id === emp.job_id);
  if (!job) return [];
  
  const empMap = new Map(emp.skills.map(s => [s.skill_id, s.current_level]));
  return job.required_skills
    .filter(r => (empMap.get(r.skill_id) ?? 0) < r.required_level)
    .map(r => ({
      skill: r.skill_name,
      skill_id: r.skill_id,
      current: empMap.get(r.skill_id) ?? 0,
      required: r.required_level,
      gap: r.required_level - (empMap.get(r.skill_id) ?? 0)
    }));
}

function getScoreColor(score: number): string {
  if (score >= 80) return "text-emerald-600 dark:text-emerald-400";
  if (score >= 60) return "text-amber-600 dark:text-amber-400";
  return "text-rose-600 dark:text-rose-400";
}

function getScoreBg(score: number): string {
  if (score >= 80) return "bg-emerald-500";
  if (score >= 60) return "bg-amber-500";
  return "bg-rose-500";
}

function getStatusBadge(score: number) {
  if (score >= 80) return { 
    label: "Conforme", 
    color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400", 
    icon: CheckCircle2,
    bg: "bg-emerald-500"
  };
  if (score >= 60) return { 
    label: "En développement", 
    color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400", 
    icon: TrendingUpIcon,
    bg: "bg-amber-500"
  };
  return { 
    label: "Critique", 
    color: "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400", 
    icon: AlertTriangle,
    bg: "bg-rose-500"
  };
}

// ─── Sub-components ───────────────────────────────────────────────────────────
const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-xl text-sm">
      {label && <p className="font-semibold text-slate-700 dark:text-slate-300 mb-1">{label}</p>}
      {payload.map((p: any, i: number) => (
        <div key={i} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
          <span className="text-slate-600 dark:text-slate-400">{p.name}:</span>
          <span className="font-semibold text-slate-800 dark:text-white">{p.value}</span>
        </div>
      ))}
    </div>
  );
};

// ─── Main Component ───────────────────────────────────────────────────────────
export default function AnalyticsPage() {
  const { token } = useAuth();
  const [loading, setLoading] = useState(true);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  
  // Filtres & États
  const [activeTab, setActiveTab] = useState<"overview" | "skills" | "gaps" | "employees">("overview");
  const [filterJob, setFilterJob] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "critical" | "warning" | "healthy">("all");
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeWithScore | null>(null);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  // ── Fetch ──────────────────────────────────────────────────────────────────
  const fetchAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [empRes, jobsRes, skillsRes] = await Promise.all([
        fetch(`${API_BASE}/hr/employees`, { headers }),
        fetch(`${API_BASE}/hr/jobs`, { headers }),
        fetch(`${API_BASE}/hr/skills`, { headers }),
      ]);
      
      const [empData, jobsData, skillsData] = await Promise.all([
        empRes.json(),
        jobsRes.json(),
        skillsRes.json()
      ]);
      
      setEmployees(empData.employees || []);
      setJobs(jobsData.jobs || []);
      setSkills(skillsData.skills || []);
    } catch (e) {
      console.error("Analytics fetch error:", e);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // ── Derived Analytics ─────────────────────────────────────────────────────
  const filteredEmployees = useMemo(() => {
    return employees.filter(e => {
      const matchesJob = filterJob === "all" || String(e.job_id) === filterJob;
      const matchesSearch = 
        e.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
        e.email.toLowerCase().includes(searchQuery.toLowerCase());
      
      let matchesStatus = true;
      const score = computeComplianceScore(e, jobs);
      
      if (statusFilter === "critical") matchesStatus = score < 60;
      else if (statusFilter === "warning") matchesStatus = score >= 60 && score < 80;
      else if (statusFilter === "healthy") matchesStatus = score >= 80;
      
      return matchesJob && matchesSearch && matchesStatus;
    });
  }, [employees, filterJob, searchQuery, statusFilter, jobs]);

  const employeeScores = useMemo(() => {
    return filteredEmployees.map(emp => ({
      ...emp,
      score: computeComplianceScore(emp, jobs),
      gaps: computeGapsCount(emp, jobs),
      trainingPlan: getTrainingPlan(emp, jobs)
    })).sort((a, b) => b.score - a.score);
  }, [filteredEmployees, jobs]);

  // KPIs
  const kpis = useMemo(() => {
    const scores = employeeScores.map(e => e.score);
    const avgScore = scores.length ? Math.round(scores.reduce((s, e) => s + e, 0) / scores.length) : 0;
    const critical = scores.filter(s => s < 60).length;
    const warning = scores.filter(s => s >= 60 && s < 80).length;
    const healthy = scores.filter(s => s >= 80).length;
    const totalGaps = employeeScores.reduce((s, e) => s + e.gaps, 0);
    
    // Calcul des formations suggérées globalement
    const allTrainings: Record<string, number> = {};
    employeeScores.forEach(emp => {
      emp.trainingPlan.forEach(t => {
        allTrainings[t.skill] = (allTrainings[t.skill] || 0) + 1;
      });
    });
    const topTrainings = Object.entries(allTrainings)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([skill, count]) => ({ skill, count }));
    
    return { avgScore, critical, warning, healthy, totalGaps, topTrainings };
  }, [employeeScores]);

  // Score Distribution
  const scoreDistribution = useMemo(() => {
    const buckets = [
      { name: "< 40%", min: 0, max: 39, count: 0, color: "#f43f5e" },
      { name: "40–59%", min: 40, max: 59, count: 0, color: "#fb923c" },
      { name: "60–79%", min: 60, max: 79, count: 0, color: "#f59e0b" },
      { name: "80–89%", min: 80, max: 89, count: 0, color: "#34d399" },
      { name: "≥ 90%", min: 90, max: 100, count: 0, color: "#6366f1" },
    ];
    employeeScores.forEach(e => {
      const b = buckets.find(b => e.score >= b.min && e.score <= b.max);
      if (b) b.count++;
    });
    return buckets;
  }, [employeeScores]);

  // Top Missing Skills
  const topMissingSkills = useMemo(() => {
    const map: Record<string, { name: string; category: string; count: number }> = {};
    employees.forEach(emp => {
      const job = jobs.find(j => j.id === emp.job_id);
      if (!job) return;
      const empMap = new Map(emp.skills.map(s => [s.skill_id, s.current_level]));
      job.required_skills.forEach(r => {
        const cur = empMap.get(r.skill_id) ?? 0;
        if (cur < r.required_level) {
          if (!map[r.skill_id]) map[r.skill_id] = { name: r.skill_name, category: "", count: 0 };
          map[r.skill_id].count++;
        }
      });
    });
    return Object.values(map).sort((a, b) => b.count - a.count).slice(0, 8);
  }, [employees, jobs]);

  // Skills by Category
  const skillsByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    employees.forEach(emp => 
      emp.skills.forEach(s => {
        map[s.skill_category || "Autre"] = (map[s.skill_category || "Autre"] || 0) + 1;
      })
    );
    return Object.entries(map).map(([name, value], i) => ({
      name,
      value,
      color: PIE_PALETTE[i % PIE_PALETTE.length]
    }));
  }, [employees]);

  // Radar Data
  const radarData = useMemo(() => {
    const map: Record<string, { total: number; count: number }> = {};
    employees.forEach(emp => 
      emp.skills.forEach(s => {
        const cat = s.skill_category || "Autre";
        if (!map[cat]) map[cat] = { total: 0, count: 0 };
        map[cat].total += s.current_level;
        map[cat].count++;
      })
    );
    return Object.entries(map)
      .map(([cat, v]) => ({ category: cat, avgLevel: +(v.total / v.count).toFixed(1) }))
      .slice(0, 6);
  }, [employees]);

  // ── Export CSV ─────────────────────────────────────────────────────────────
  const exportCSV = () => {
    const rows = [
      ["Employé", "Poste", "Score (%)", "Écarts", "Formations Requises"].join(","),
      ...employeeScores.map(e => [
        e.name,
        e.job_title || "—",
        e.score,
        e.gaps,
        e.trainingPlan.map(t => `${t.skill} (Niv ${t.required})`).join("; ")
      ].join(","))
    ];
    const blob = new Blob([rows.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "plan-formation-rh.csv";
    a.click();
  };

  // ── Loading ────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[500px]">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-slate-500 dark:text-slate-400 text-sm">Chargement des données...</p>
        </div>
      </div>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="p-4 lg:p-6 space-y-6 bg-slate-50 dark:bg-slate-900 min-h-screen">
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl lg:text-2xl font-bold text-slate-900 dark:text-white">
            Analytics RH & Formation
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-0.5">
            {employees.length} employés · {jobs.length} postes · {skills.length} compétences
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={fetchAll} 
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-indigo-600 hover:border-indigo-300 transition-colors"
            title="Rafraîchir"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button 
            onClick={exportCSV} 
            className="inline-flex items-center gap-2 px-3 py-2 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700 transition-colors"
          >
            <Download className="w-4 h-4" />
            Exporter Plan
          </button>
        </div>
      </div>

      {/* ── KPI Cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 flex flex-col gap-3 shadow-sm">
          <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400">
            <Target className="w-5 h-5" />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">{kpis.avgScore}%</p>
            <p className="text-sm text-slate-500 dark:text-slate-400">Score moyen</p>
          </div>
        </div>
        
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 flex flex-col gap-3 shadow-sm">
          <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">{kpis.critical}</p>
            <p className="text-sm text-slate-500 dark:text-slate-400">Critiques</p>
          </div>
        </div>
        
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 flex flex-col gap-3 shadow-sm">
          <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400">
            <TrendingUpIcon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">{kpis.warning}</p>
            <p className="text-sm text-slate-500 dark:text-slate-400">En développement</p>
          </div>
        </div>
        
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 flex flex-col gap-3 shadow-sm">
          <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">{kpis.healthy}</p>
            <p className="text-sm text-slate-500 dark:text-slate-400">Conformes</p>
          </div>
        </div>
        
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 flex flex-col gap-3 shadow-sm">
          <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-violet-50 dark:bg-violet-900/20 text-violet-600 dark:text-violet-400">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">{kpis.critical}</p>
            <p className="text-sm text-slate-500 dark:text-slate-400">Formations req.</p>
          </div>
        </div>
      </div>

      {/* ── Tabs Navigation ── */}
      <div className="flex gap-1 bg-white dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700 w-fit shadow-sm">
        {(["overview", "skills", "employees"] as const).map(tab => {
          const labels = { overview: "Vue globale", skills: "Compétences",  employees: "Accompagnement" };
          const icons = { overview: BarChart3, skills: Brain, employees: Users };
          const Icon = icons[tab];
          return (
            <button 
              key={tab} 
              onClick={() => setActiveTab(tab)} 
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-sm font-medium transition-all ${
                activeTab === tab 
                  ? "bg-indigo-600 text-white shadow-md" 
                  : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"
              }`}
            >
              <Icon className="w-4 h-4" />
              {labels[tab]}
            </button>
          );
        })}
      </div>

      {/* ══════════════ TAB: OVERVIEW ══════════════ */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Distribution des scores */}
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
                Distribution des scores de conformité
              </h3>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={scoreDistribution}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(99,102,241,0.05)" }} />
                  <Bar dataKey="count" name="Employés" radius={[6, 6, 0, 0]}>
                    {scoreDistribution.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Compétences les plus manquantes */}
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
                Compétences les plus manquantes
              </h3>
              {topMissingSkills.length === 0 ? (
                <div className="h-48 flex items-center justify-center text-emerald-500">
                  <CheckCircle2 className="w-8 h-8 mr-2" />
                  Aucune compétence manquante
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={topMissingSkills} layout="vertical" barSize={20}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                    <XAxis type="number" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} width={100} axisLine={false} />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="count" fill="#f43f5e" radius={[0, 4, 4, 0]} name="Employés en manque" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Formations suggérées globalement */}
          <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6">
            <div className="flex items-center gap-2 mb-4">
              <GraduationCap className="w-5 h-5 text-indigo-600" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Formations à prioriser pour le département RH
              </h3>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              {kpis.topTrainings.map((t, i) => (
                <div key={i} className="bg-indigo-50 dark:bg-indigo-900/20 rounded-lg p-4 border border-indigo-100 dark:border-indigo-800">
                  <p className="font-semibold text-indigo-900 dark:text-indigo-100 text-sm truncate">{t.skill}</p>
                  <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">{t.count}</p>
                  <p className="text-xs text-indigo-500">employés concernés</p>
                </div>
              ))}
              {kpis.topTrainings.length === 0 && (
                <p className="text-slate-500 text-sm col-span-5 text-center py-4">
                  Aucune formation nécessaire - tous les employés sont conformes
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ══════════════ TAB: SKILLS ══════════════ */}
      {activeTab === "skills" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
              Profil de compétences global
            </h3>
            {radarData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-slate-400">Aucune donnée</div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <RadarChart data={radarData}>
                  <PolarGrid stroke="#e2e8f0" />
                  <PolarAngleAxis dataKey="category" tick={{ fontSize: 11, fill: "#64748b" }} />
                  <Radar name="Niveau moyen" dataKey="avgLevel" stroke="#6366f1" fill="#6366f1" fillOpacity={0.25} strokeWidth={2} />
                  <Tooltip content={<CustomTooltip />} />
                </RadarChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
              Compétences par catégorie
            </h3>
            {skillsByCategory.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-slate-400">Aucune donnée</div>
            ) : (
              <>
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie data={skillsByCategory} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value">
                      {skillsByCategory.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  {skillsByCategory.slice(0, 6).map((item, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: item.color }} />
                      <span className="text-xs text-slate-600 dark:text-slate-400 truncate">{item.name}</span>
                      <span className="text-xs font-semibold text-slate-800 dark:text-white ml-auto">{item.value}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      

      {/* ══════════════ TAB: EMPLOYEES (ACCOMPANIMENT) ══════════════ */}
      {activeTab === "employees" && (
        <div className="space-y-6">
          {/* Filtres Avancés */}
          <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 flex flex-wrap gap-4 items-center justify-between">
            <div className="flex flex-wrap gap-3 items-center">
              {/* Recherche */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="Rechercher..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none w-64"
                />
              </div>
              
              {/* Filtre Poste */}
              <div className="relative">
                <select 
                  value={filterJob} 
                  onChange={e => setFilterJob(e.target.value)} 
                  className="pl-3 pr-8 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                >
                  <option value="all">Tous les postes</option>
                  {jobs.map(j => <option key={j.id} value={String(j.id)}>{j.title}</option>)}
                </select>
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              </div>
              
              {/* Filtre Statut */}
              <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-lg">
                {(["all", "critical", "warning", "healthy"] as const).map((status) => (
                  <button 
                    key={status} 
                    onClick={() => setStatusFilter(status)} 
                    className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors ${
                      statusFilter === status 
                        ? "bg-white dark:bg-slate-700 shadow-sm text-indigo-600" 
                        : "text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    {status === "all" ? "Tous" : status === "critical" ? "Critique" : status === "warning" ? "Attention" : "Conforme"}
                  </button>
                ))}
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-500">{filteredEmployees.length} résultat{filteredEmployees.length > 1 ? "s" : ""}</span>
              <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-lg">
                <button 
                  onClick={() => setViewMode("grid")}
                  className={`p-1.5 rounded ${viewMode === "grid" ? "bg-white dark:bg-slate-700 shadow-sm" : "text-slate-400"}`}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button 
                  onClick={() => setViewMode("list")}
                  className={`p-1.5 rounded ${viewMode === "list" ? "bg-white dark:bg-slate-700 shadow-sm" : "text-slate-400"}`}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Grille d'Employés avec Avatars */}
          {viewMode === "grid" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {employeeScores.map(emp => {
                const status = getStatusBadge(emp.score);
                const StatusIcon = status.icon;
                return (
                  <div 
                    key={emp.id} 
                    onClick={() => setSelectedEmployee(emp)}
                    className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 hover:shadow-lg hover:border-indigo-300 dark:hover:border-indigo-700 transition-all cursor-pointer group"
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-indigo-400 to-violet-600 flex items-center justify-center text-white font-bold text-lg shadow-md overflow-hidden relative">
                          {emp.avatar_url ? (
                            <img src={emp.avatar_url} alt={emp.name} className="w-full h-full object-cover" />
                          ) : (
                            emp.name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase()
                          )}
                          <span className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-slate-800 ${status.bg}`}></span>
                        </div>
                        <div>
                          <h4 className="font-semibold text-slate-800 dark:text-white group-hover:text-indigo-600 transition-colors">{emp.name}</h4>
                          <p className="text-xs text-slate-500">{emp.job_title || "Sans poste"}</p>
                        </div>
                      </div>
                    </div>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-xs text-slate-500">Score</span>
                        <span className={`text-sm font-bold ${getScoreColor(emp.score)}`}>{emp.score}%</span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${getScoreBg(emp.score)}`} style={{ width: `${emp.score}%` }} />
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-700">
                        <div className={`flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium ${status.color}`}>
                          <StatusIcon className="w-3 h-3" />
                          {status.label}
                        </div>
                        <div className="text-xs text-slate-400 flex items-center gap-1">
                          <GraduationCap className="w-3 h-3" />
                          {emp.gaps} gaps
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            // Vue Liste
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
              <table className="w-full">
                <thead className="bg-slate-50 dark:bg-slate-700/30">
                  <tr>
                    <th className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Employé</th>
                    <th className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Poste</th>
                    <th className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Statut</th>
                    <th className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Score</th>
                    <th className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Formations req.</th>
                    <th className="px-5 py-3 text-right text-xs font-semibold text-slate-500 uppercase">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                  {employeeScores.map(emp => {
                    const status = getStatusBadge(emp.score);
                    const StatusIcon = status.icon;
                    return (
                      <tr key={emp.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/20 transition-colors">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-400 to-violet-500 flex items-center justify-center text-white text-xs font-bold overflow-hidden">
                              {emp.avatar_url ? (
                                <img src={emp.avatar_url} alt={emp.name} className="w-full h-full object-cover" />
                              ) : (
                                emp.name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase()
                              )}
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-slate-800 dark:text-white">{emp.name}</p>
                              <p className="text-xs text-slate-400">{emp.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-sm text-slate-600 dark:text-slate-300">{emp.job_title || "—"}</td>
                        <td className="px-5 py-3.5">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${status.color}`}>
                            <StatusIcon className="w-3 h-3" />
                            {status.label}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2">
                            <div className="w-16 h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                              <div className={`h-full rounded-full ${getScoreBg(emp.score)}`} style={{ width: `${emp.score}%` }} />
                            </div>
                            <span className={`text-sm font-bold ${getScoreColor(emp.score)}`}>{emp.score}%</span>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="text-sm text-slate-600 dark:text-slate-300">
                            {emp.gaps > 0 ? `${emp.gaps} formation${emp.gaps > 1 ? "s" : ""}` : "—"}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button 
                            onClick={() => setSelectedEmployee(emp)}
                            className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {employeeScores.length === 0 && (
            <div className="text-center py-12 text-slate-400 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
              <Users className="w-10 h-10 mx-auto mb-3 opacity-40" />
              <p className="text-sm">Aucun employé ne correspond aux filtres</p>
            </div>
          )}
        </div>
      )}

      {/* ══════════════ MODALE DE DÉTAIL & FORMATION ══════════════ */}
      {selectedEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
            {/* Header Modale */}
            <div className="p-6 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 flex justify-between items-start">
              <div className="flex gap-4">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white text-2xl font-bold shadow-lg overflow-hidden">
                  {selectedEmployee.avatar_url ? (
                    <img src={selectedEmployee.avatar_url} alt={selectedEmployee.name} className="w-full h-full object-cover" />
                  ) : (
                    selectedEmployee.name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase()
                  )}
                </div>
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">{selectedEmployee.name}</h2>
                  <p className="text-slate-500 dark:text-slate-400">{selectedEmployee.job_title || "Poste non défini"}</p>
                  <div className="flex items-center gap-3 mt-2">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${getStatusBadge(selectedEmployee.score).color}`}>
                      {getStatusBadge(selectedEmployee.score).label}
                    </span>
                    <span className="text-xs text-slate-400">
                      Score: <span className={`font-bold ${getScoreColor(selectedEmployee.score)}`}>{selectedEmployee.score}%</span>
                    </span>
                  </div>
                </div>
              </div>
              <button 
                onClick={() => setSelectedEmployee(null)} 
                className="p-2 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full transition-colors"
              >
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            {/* Contenu Modale */}
            <div className="p-6 overflow-y-auto space-y-6">
              {/* Plan de Formation Suggéré */}
              <div className="bg-indigo-50 dark:bg-indigo-900/20 rounded-xl p-5 border border-indigo-100 dark:border-indigo-900/30">
                <div className="flex items-center gap-2 mb-4">
                  <GraduationCap className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  <h3 className="font-semibold text-indigo-900 dark:text-indigo-100">Plan de Formation Personnalisé</h3>
                </div>
                
                {employeeScores.find(e => e.id === selectedEmployee.id)?.trainingPlan.length === 0 ? (
                  <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-5 h-5" />
                    <p className="text-sm">Aucune formation requise. L'employé maîtrise parfaitement les compétences de son poste.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {employeeScores.find(e => e.id === selectedEmployee.id)?.trainingPlan.map((plan, idx) => (
                      <div key={idx} className="flex items-center justify-between bg-white dark:bg-slate-800 p-3 rounded-lg border border-indigo-100 dark:border-indigo-900/50 shadow-sm">
                        <div>
                          <p className="font-medium text-slate-800 dark:text-white text-sm">{plan.skill}</p>
                          <p className="text-xs text-slate-500">Niveau actuel: {plan.current}/5 → Requis: {plan.required}/5</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-20">
                            <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                              <div className="h-full bg-indigo-400" style={{width: `${(plan.current/5)*100}%`}} />
                            </div>
                            <p className="text-[10px] text-slate-400 text-center mt-0.5">Actuel</p>
                          </div>
                          <ArrowRight className="w-4 h-4 text-slate-400" />
                          <div className="w-20">
                            <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                              <div className="h-full bg-indigo-600" style={{width: `${(plan.required/5)*100}%`}} />
                            </div>
                            <p className="text-[10px] text-slate-400 text-center mt-0.5">Cible</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Compétences Actuelles */}
              <div>
                <h3 className="font-semibold text-slate-900 dark:text-white mb-3">Compétences enregistrées</h3>
                <div className="flex flex-wrap gap-2">
                  {selectedEmployee.skills.map((skill, i) => (
                    <span 
                      key={i} 
                      className="px-3 py-1.5 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs rounded-full border border-slate-200 dark:border-slate-600"
                    >
                      {skill.skill_name}
                      <span className="font-bold text-indigo-600 dark:text-indigo-400 ml-1">{skill.current_level}/5</span>
                    </span>
                  ))}
                  {selectedEmployee.skills.length === 0 && (
                    <span className="text-sm text-slate-400 italic">Aucune compétence enregistrée</span>
                  )}
                </div>
              </div>

              {/* Coordonnées */}
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                  <Mail className="w-4 h-4" />
                  {selectedEmployee.email}
                </div>
                {selectedEmployee.phone && (
                  <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                    <Phone className="w-4 h-4" />
                    {selectedEmployee.phone}
                  </div>
                )}
              </div>
            </div>
            
            <div className="p-4 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 flex justify-end">
              <button 
                onClick={() => setSelectedEmployee(null)} 
                className="px-4 py-2 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-600"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Footer ── */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400 pt-2">
        <p>Données en temps réel depuis la base de données de l'entreprise</p>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            <Activity className="w-3 h-3" />
            {employees.length} employés · {jobs.length} postes
          </span>
          <span className="flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
            Synchronisé
          </span>
        </div>
      </div>
    </div>
  );
}
