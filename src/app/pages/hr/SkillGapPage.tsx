import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { 
  AlertTriangle, Search, ChevronDown, Play, BarChart4, TrendingDown, 
  Clock, ArrowUpRight, User, Briefcase, Brain, Zap, Download, ArrowRight, 
  Target, TrendingUp, CheckCircle2, XCircle, ChevronRight, Layers, 
  RefreshCw, Filter, Star, Award, BookOpen, BarChart2, Bell, Settings, 
  ChevronLeft, Plus, Minus, Maximize2, Minimize2, FileText, X, Activity, 
  PieChart, BarChart, Users, Calendar, Lightbulb, TrendingUpIcon 
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────
interface Employee {
  id: number;
  name: string;
  email: string;
  job_title: string;
  job_id: number | null;
  level: string;
  department: string;
  avatar_url: string | null;
  skills: EmployeeSkill[];
  created_at?: string;
  last_assessment?: string;
}

interface EmployeeSkill {
  skill_id: number;
  skill_name: string;
  skill_category: string;
  current_level: number;
}

interface Job {
  id: number;
  title: string;
  level: string;
  category_name: string;
  department: string;
  category_id?: number;
  employees_count?: number;
  required_skills: RequiredSkill[];
}

interface RequiredSkill {
  skill_id: number;
  skill_name: string;
  required_level: number;
}

interface SkillGap {
  skill_id: number;
  skill_name: string;
  skill_category: string;
  current_level: number;
  required_level: number;
  gap: number;
  priority: "CRITICAL" | "HIGH" | "MEDIUM" | "OK";
  suggested_training?: TrainingSuggestion;
}

interface TrainingSuggestion {
  title: string;
  duration_hours: number;
  level: number;
  provider: string;
  url?: string;
}

interface Toast {
  id: string;
  type: "success" | "error" | "info" | "warning";
  message: string;
}

type AnalysisMode = "current" | "mobility";
type ViewMode = "single" | "compare";

// ─── Constants ───────────────────────────────────────────────────────────────
const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:5000";

const LEVEL_LABELS: Record<number, string> = {
  0: "Aucun", 1: "Débutant", 2: "Basique", 
  3: "Intermédiaire", 4: "Avancé", 5: "Expert",
};

const LEVEL_COLORS: Record<number, string> = {
  0: "#94a3b8", 1: "#f87171", 2: "#fb923c", 
  3: "#facc15", 4: "#34d399", 5: "#818cf8",
};

const PRIORITY_CONFIG = {
  CRITICAL: { color: "#ef4444", bg: "bg-red-50", label: "Critique" },
  HIGH: { color: "#f97316", bg: "bg-orange-50", label: "Élevé" },
  MEDIUM: { color: "#eab308", bg: "bg-amber-50", label: "Moyen" },
  OK: { color: "#22c55e", bg: "bg-emerald-50", label: "Acquis" },
};

// ─── Training Suggestions Database ─────────────────────────────────────────
const TRAINING_SUGGESTIONS: Record<string, TrainingSuggestion[]> = {
  "JavaScript": [{ title: "JavaScript Avancé", duration_hours: 40, level: 4, provider: "Udemy" }],
  "Python": [{ title: "Python pour la Data Science", duration_hours: 45, level: 4, provider: "Coursera" }],
  "SQL": [{ title: "SQL Avancé", duration_hours: 20, level: 4, provider: "DataCamp" }],
  "Gestion": [{ title: "PMP Certification Prep", duration_hours: 60, level: 5, provider: "PMI" }],
  "Communication": [{ title: "Communication Professionnelle", duration_hours: 12, level: 2, provider: "LinkedIn Learning" }],
  "Leadership": [{ title: "Leadership Management", duration_hours: 30, level: 4, provider: "Harvard Online" }],
};

// ─── Helpers ─────────────────────────────────────────────────────────────────
function computeGaps(employeeSkills: EmployeeSkill[], requiredSkills: RequiredSkill[]): SkillGap[] {
  const empMap = new Map(employeeSkills.map((s) => [s.skill_id, s]));
  
  return requiredSkills.map((req) => {
    const empSkill = empMap.get(req.skill_id);
    const current = empSkill?.current_level ?? 0;
    const gap = req.required_level - current;
    
    let priority: SkillGap["priority"] = "OK";
    if (gap >= 3) priority = "CRITICAL";
    else if (gap === 2) priority = "HIGH";
    else if (gap === 1) priority = "MEDIUM";

    // Find matching training suggestions
    const skillName = req.skill_name.toLowerCase();
    let suggested_training: TrainingSuggestion | undefined;
    for (const [key, trainings] of Object.entries(TRAINING_SUGGESTIONS)) {
      if (skillName.includes(key.toLowerCase()) && gap > 0) {
        suggested_training = trainings.find(t => t.level >= req.required_level) || trainings[0];
        break;
      }
    }

    return {
      skill_id: req.skill_id,
      skill_name: req.skill_name,
      skill_category: empSkill?.skill_category ?? "Compétence",
      current_level: current,
      required_level: req.required_level,
      gap,
      priority,
      suggested_training,
    };
  });
}

function matchScore(gaps: SkillGap[]): number {
  if (!gaps.length) return 0;
  const total = gaps.reduce((s, g) => s + g.required_level, 0);
  const achieved = gaps.reduce((s, g) => s + Math.min(g.current_level, g.required_level), 0);
  return total > 0 ? Math.round((achieved / total) * 100) : 100;
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 9);
}

function debounce<T extends (...args: any[]) => any>(func: T, wait: number): T {
  let timeout: NodeJS.Timeout;
  return ((...args: any[]) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  }) as T;
}

// ─── Sub-components ───────────────────────────────────────────────────────────
function AnimatedSection({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string; }) {
  const [isVisible, setIsVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setTimeout(() => setIsVisible(true), delay);
        }
      },
      { threshold: 0.1 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [delay]);

  return (
    <div ref={ref} className={`transition-all duration-500 ease-out ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"} ${className}`}>
      {children}
    </div>
  );
}

function LevelBar({ current, required, animate = true, showLabel = true }: { current: number; required: number; animate?: boolean; showLabel?: boolean; }) {
  const [animatedWidth, setAnimatedWidth] = useState(animate ? 0 : (current / 5) * 100);
  const [requiredAnimated, setRequiredAnimated] = useState(animate ? 0 : (required / 5) * 100);

  useEffect(() => {
    if (animate) {
      const timer = setTimeout(() => {
        setAnimatedWidth((current / 5) * 100);
        setRequiredAnimated((required / 5) * 100);
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [animate, current, required]);

  const getColor = () => {
    if (current >= required) return "bg-emerald-400";
    if (current >= required - 1) return "bg-amber-400";
    return "bg-red-400";
  };

  return (
    <div className="space-y-1">
      <div className="relative h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
        <div className="absolute top-0 bottom-0 w-0.5 bg-indigo-400 dark:bg-indigo-300 z-10 transition-all duration-700" style={{ left: `${requiredAnimated}%` }} />
        <div className={`h-full rounded-full transition-all duration-700 ${getColor()}`} style={{ width: `${animatedWidth}%` }} />
      </div>
      {showLabel && (
        <div className="flex justify-between text-[10px] text-slate-400">
          <span>{LEVEL_LABELS[current]}</span>
          <span className="text-indigo-500">→ {LEVEL_LABELS[required]}</span>
        </div>
      )}
    </div>
  );
}

function PriorityBadge({ priority }: { priority: SkillGap["priority"] }) {
  const cfg = PRIORITY_CONFIG[priority];
  const labels = { CRITICAL: "Critique", HIGH: "Élevé", MEDIUM: "Moyen", OK: "Acquis" };
  
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold rounded-full border ${cfg.bg}`} style={{ borderColor: cfg.color, color: cfg.color }}>
      {labels[priority]}
    </span>
  );
}

function RadarChart({ gaps, animated = true }: { gaps: SkillGap[]; animated?: boolean }) {
  const [animationProgress, setAnimationProgress] = useState(animated ? 0 : 1);
  
  useEffect(() => {
    if (animated) {
      const timer = setTimeout(() => setAnimationProgress(1), 300);
      return () => clearTimeout(timer);
    }
  }, [animated]);

  if (!gaps.length) return null;
  
  const displayed = gaps.slice(0, 8);
  const n = displayed.length;
  const cx = 120, cy = 120, r = 85;

  const points = (vals: number[], max: number) => vals.map((v, i) => {
    const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
    const frac = (v / max) * animationProgress;
    return [cx + r * frac * Math.cos(angle), cy + r * frac * Math.sin(angle)];
  });

  const reqPts = points(displayed.map((g) => g.required_level), 5);
  const curPts = points(displayed.map((g) => g.current_level), 5);
  const toSvgPoly = (pts: number[][]) => pts.map((p) => p.join(",")).join(" ");

  const labelPts = displayed.map((_, i) => {
    const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
    return [cx + (r + 18) * Math.cos(angle), cy + (r + 18) * Math.sin(angle)];
  });

  return (
    <svg viewBox="0 0 240 240" className="w-full max-w-[260px] mx-auto">
      {[1, 2, 3, 4, 5].map((lvl) => (
        <polygon key={lvl} points={toSvgPoly(Array.from({ length: n }, (_, i) => {
          const a = (Math.PI * 2 * i) / n - Math.PI / 2;
          return [cx + r * (lvl / 5) * Math.cos(a), cy + r * (lvl / 5) * Math.sin(a)];
        }))} fill="none" stroke="currentColor" strokeOpacity="0.1" strokeWidth="1" className="text-slate-500" />
      ))}
      {displayed.map((_, i) => {
        const a = (Math.PI * 2 * i) / n - Math.PI / 2;
        return <line key={i} x1={cx} y1={cy} x2={cx + r * Math.cos(a)} y2={cy + r * Math.sin(a)} stroke="currentColor" strokeOpacity="0.1" strokeWidth="1" className="text-slate-500" />;
      })}
      <polygon points={toSvgPoly(reqPts)} fill="#6366f1" fillOpacity={0.12 * animationProgress} stroke="#6366f1" strokeWidth="1.5" />
      <polygon points={toSvgPoly(curPts)} fill="#34d399" fillOpacity={0.25 * animationProgress} stroke="#34d399" strokeWidth="2" />
      {displayed.map((g, i) => (
        <text key={i} x={labelPts[i][0]} y={labelPts[i][1]} textAnchor="middle" dominantBaseline="middle" fontSize="7" fill="currentColor" fillOpacity={0.6 * animationProgress} className="text-slate-600 dark:text-slate-400">
          {g.skill_name.length > 12 ? g.skill_name.slice(0, 11) + "…" : g.skill_name}
        </text>
      ))}
    </svg>
  );
}

function SkillBarChart({ gaps }: { gaps: SkillGap[] }) {
  const [animated, setAnimated] = useState(false);
  
  useEffect(() => {
    const timer = setTimeout(() => setAnimated(true), 500);
    return () => clearTimeout(timer);
  }, []);

  const sortedGaps = [...gaps].sort((a, b) => b.gap - a.gap).slice(0, 6);

  return (
    <div className="space-y-3">
      {sortedGaps.map((g) => (
        <div key={g.skill_id} className="space-y-1">
          <div className="flex justify-between text-xs">
            <span className="text-slate-700 dark:text-slate-300 font-medium truncate max-w-[120px]">{g.skill_name}</span>
            <span className="text-slate-400">{g.current_level}/{g.required_level}</span>
          </div>
          <div className="relative h-3 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
            <div className={`absolute top-0 left-0 h-full rounded-full transition-all duration-700 ${g.priority === "CRITICAL" ? "bg-red-400" : g.priority === "HIGH" ? "bg-orange-400" : g.priority === "MEDIUM" ? "bg-amber-400" : "bg-emerald-400"}`} style={{ width: animated ? `${Math.min(100, (g.current_level / g.required_level) * 100)}%` : '0%' }} />
            <div className="absolute top-0 h-full w-0.5 bg-indigo-500" style={{ left: `${(g.required_level / 5) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function ToastContainer({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: string) => void }) {
  return (
    <div className="fixed top-4 right-4 z-50 space-y-2">
      {toasts.map((toast) => (
        <div key={toast.id} className={`px-4 py-3 rounded-lg shadow-lg flex items-center gap-3 animate-slide-in-right ${toast.type === "success" ? "bg-emerald-500 text-white" : toast.type === "error" ? "bg-red-500 text-white" : toast.type === "warning" ? "bg-amber-500 text-white" : "bg-indigo-500 text-white"}`}>
          {toast.type === "success" && <CheckCircle2 className="w-5 h-5" />}
          {toast.type === "error" && <XCircle className="w-5 h-5" />}
          {toast.type === "warning" && <AlertTriangle className="w-5 h-5" />}
          {toast.type === "info" && <Bell className="w-5 h-5" />}
          <span className="text-sm font-medium">{toast.message}</span>
          <button onClick={() => onDismiss(toast.id)} className="ml-2 hover:opacity-80"><X className="w-4 h-4" /></button>
        </div>
      ))}
    </div>
  );
}

function Pagination({ currentPage, totalPages, onPageChange }: { currentPage: number; totalPages: number; onPageChange: (page: number) => void; }) {
  const pages = [];
  const maxVisible = 5;
  let start = Math.max(1, currentPage - Math.floor(maxVisible / 2));
  const end = Math.min(totalPages, start + maxVisible - 1);
  if (end - start + 1 < maxVisible) start = Math.max(1, end - maxVisible + 1);
  for (let i = start; i <= end; i++) pages.push(i);

  return (
    <div className="flex items-center gap-1">
      <button onClick={() => onPageChange(currentPage - 1)} disabled={currentPage === 1} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50"><ChevronLeft className="w-4 h-4" /></button>
      {start > 1 && <><button onClick={() => onPageChange(1)} className="px-3 py-1 rounded-lg hover:bg-slate-100">1</button>{start > 2 && <span className="px-1">...</span>}</>}
      {pages.map((page) => (
        <button key={page} onClick={() => onPageChange(page)} className={`px-3 py-1 rounded-lg text-sm font-medium ${page === currentPage ? "bg-indigo-500 text-white" : "hover:bg-slate-100 dark:hover:bg-slate-700"}`}>{page}</button>
      ))}
      {end < totalPages && <>{end < totalPages - 1 && <span className="px-1">...</span>}<button onClick={() => onPageChange(totalPages)} className="px-3 py-1 rounded-lg hover:bg-slate-100">{totalPages}</button></>}
      <button onClick={() => onPageChange(currentPage + 1)} disabled={currentPage === totalPages} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50"><ChevronRight className="w-4 h-4" /></button>
    </div>
  );
}

function EmployeeCard({ employee, isSelected, onClick, score }: { employee: Employee; isSelected: boolean; onClick: () => void; score?: number; }) {
  const [isHovered, setIsHovered] = useState(false);
  
  return (
    <button onClick={onClick} onMouseEnter={() => setIsHovered(true)} onMouseLeave={() => setIsHovered(false)} className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all duration-200 text-left ${isSelected ? "bg-indigo-50 dark:bg-indigo-900/20 border-2 border-indigo-500" : isHovered ? "bg-slate-50 dark:bg-slate-700/50 border-2 border-slate-200" : "bg-white dark:bg-slate-800 border border-slate-200"}`}>
      {employee.avatar_url ? (
        <img src={employee.avatar_url} alt={employee.name} className={`w-10 h-10 rounded-full object-cover flex-shrink-0 transition-transform ${isHovered ? 'scale-110' : ''}`} />
      ) : (
        <div className={`w-10 h-10 rounded-full bg-gradient-to-br from-indigo-400 to-violet-500 flex items-center justify-center text-white text-sm font-bold flex-shrink-0 ${isHovered ? 'scale-110' : ''}`}>{employee.name.charAt(0).toUpperCase()}</div>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{employee.name}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{employee.job_title}</p>
        {score !== undefined && (
          <div className="flex items-center gap-1 mt-1">
            <div className="h-1 flex-1 bg-slate-200 dark:bg-slate-600 rounded-full overflow-hidden">
              <div className={`h-full rounded-full ${score >= 80 ? 'bg-emerald-400' : score >= 60 ? 'bg-amber-400' : 'bg-red-400'}`} style={{ width: `${score}%` }} />
            </div>
            <span className="text-[10px] text-slate-400">{score}%</span>
          </div>
        )}
      </div>
      {isSelected && <CheckCircle2 className="w-5 h-5 text-indigo-500 flex-shrink-0" />}
    </button>
  );
}

function TrainingCard({ suggestion }: { suggestion: TrainingSuggestion }) {
  const [isExpanded, setIsExpanded] = useState(false);
  
  return (
    <div className="bg-gradient-to-r from-indigo-50 to-violet-50 dark:from-indigo-900/20 dark:to-violet-900/20 border border-indigo-200 dark:border-indigo-800 rounded-lg p-3 transition-all duration-300 hover:shadow-md">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 truncate">{suggestion.title}</p>
          <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-500">
            <span className="flex items-center gap-0.5"><Clock className="w-3 h-3" />{suggestion.duration_hours}h</span>
            <span>•</span><span>{suggestion.provider}</span>
          </div>
        </div>
        <button onClick={() => setIsExpanded(!isExpanded)} className="text-indigo-500">{isExpanded ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}</button>
      </div>
      {isExpanded && (
        <div className="mt-2 pt-2 border-t border-indigo-200">
          <button className="w-full py-1.5 bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-medium rounded-lg flex items-center justify-center gap-1"><BookOpen className="w-3 h-3" />Voir la formation</button>
        </div>
      )}
    </div>
  );
}

// ─── Main component ────────────────────────────────────────────────────────────
export default function SkillGapPage() {
  const { token } = useAuth();

  // Data states
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningAnalysis, setRunningAnalysis] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Selection states
  const [mode, setMode] = useState<AnalysisMode>("current");
  const [viewMode, setViewMode] = useState<ViewMode>("single");
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [compareEmployee, setCompareEmployee] = useState<Employee | null>(null);
  const [targetJobId, setTargetJobId] = useState<number | null>(null);

  // Search & filter states
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [showEmployeePicker, setShowEmployeePicker] = useState(false);
  const [gapFilter, setGapFilter] = useState<"all" | "gaps_only" | "critical_only">("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"priority" | "name" | "gap">("priority");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Toast notifications
  const [toasts, setToasts] = useState<Toast[]>([]);

  // Expanded sections
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    radar: true, table: true, training: true, comparison: false,
  });

  // ── Helper functions ─────────────────────────────────────────────────────
  const addToast = useCallback((type: Toast["type"], message: string) => {
    const id = generateId();
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // ── Data fetching ─────────────────────────────────────────────────────────
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

  const fetchData = useCallback(async (showRefresh = false) => {
    if (!token) return;
    if (showRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      console.log("[SkillGapPage] Fetching data...");
      
      const [empRes, jobRes] = await Promise.all([
        fetch(`${API_BASE}/hr/employees`, { headers }),
        fetch(`${API_BASE}/hr/jobs`, { headers }),
      ]);

      const empData = await empRes.json();
      const jobData = await jobRes.json();

      console.log("[SkillGapPage] Employees response:", empData);
      console.log("[SkillGapPage] Jobs response:", jobData);

      // Normalise employees - données reçues directement du backend
      const emps: Employee[] = (empData.employees ?? []).map((e: any) => ({
        id: e.id,
        name: e.name,
        email: e.email,
        job_title: e.job_title ?? "—",
        job_id: e.job_id ?? null,
        level: e.level ?? "—",
        department: e.company_name ?? "—",
        avatar_url: e.avatar_url ?? null,
        skills: e.skills ?? [], // Skills déjà inclus par le backend
      }));

      // Normalise jobs - DONNÉES DÉJÀ PRÉPARÉES PAR LE BACKEND
      // Le backend renvoie déjà les jobs avec required_skills inclus
      const jobsList: Job[] = (jobData.jobs ?? []).map((j: any) => ({
        id: j.id,
        title: j.title,
        level: j.level ?? "—",
        category_name: j.category_name ?? "—",
        department: j.department ?? "—",
        category_id: j.category_id,
        employees_count: j.employees_count ?? 0,
        required_skills: j.required_skills ?? [], // DONNÉES DÉJÀ PRÉPARÉES
      }));

      console.log("[SkillGapPage] Processed employees:", emps.length);
      console.log("[SkillGapPage] Processed jobs:", jobsList.length);
      
      // Log des compétences d'un job pour debug
      if (jobsList.length > 0) {
        console.log("[SkillGapPage] First job skills:", jobsList[0].required_skills);
      }

      setEmployees(emps);
      setJobs(jobsList);

      if (showRefresh) addToast("success", "Données actualisées");
    } catch (e) {
      console.error("[SkillGapPage] Fetch error:", e);
      addToast("error", "Erreur lors du chargement");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, addToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Debounced search
  const debouncedSearch = useMemo(
    () => debounce((value: string) => setEmployeeSearch(value), 300),
    []
  );

  // ── Derived data ───────────────────────────────────────────────────────────
  const currentJob = selectedEmployee?.job_id ? jobs.find((j) => j.id === selectedEmployee.job_id) ?? null : null;
  const targetJob = targetJobId ? jobs.find((j) => j.id === targetJobId) ?? null : null;
  const analysisJob = mode === "current" ? currentJob : targetJob;

  const gaps: SkillGap[] = selectedEmployee && analysisJob
    ? computeGaps(selectedEmployee.skills, analysisJob.required_skills)
    : [];

  const filteredCategories = [...new Set(gaps.map((g) => g.skill_category))];

  const filteredGaps = useMemo(() => {
    let result = gaps.filter((g) => {
      const matchGap = gapFilter === "all" || (gapFilter === "gaps_only" && g.gap > 0) || (gapFilter === "critical_only" && g.priority === "CRITICAL");
      const matchCat = categoryFilter === "all" || g.skill_category === categoryFilter;
      return matchGap && matchCat;
    });
    
    if (sortBy === "priority") {
      const priorityOrder = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, OK: 3 };
      result.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
    } else if (sortBy === "gap") {
      result.sort((a, b) => b.gap - a.gap);
    } else if (sortBy === "name") {
      result.sort((a, b) => a.skill_name.localeCompare(b.skill_name));
    }
    return result;
  }, [gaps, gapFilter, categoryFilter, sortBy]);

  const criticalGaps = gaps.filter((g) => g.priority === "CRITICAL");
  const highGaps = gaps.filter((g) => g.priority === "HIGH");
  const mediumGaps = gaps.filter((g) => g.priority === "MEDIUM");
  const okSkills = gaps.filter((g) => g.priority === "OK");
  const score = matchScore(gaps);

  const filteredEmployees = useMemo(() => {
    return employees.filter((e) =>
      e.name.toLowerCase().includes(employeeSearch.toLowerCase()) ||
      e.job_title.toLowerCase().includes(employeeSearch.toLowerCase()) ||
      e.department.toLowerCase().includes(employeeSearch.toLowerCase())
    );
  }, [employees, employeeSearch]);

  const totalPages = Math.ceil(filteredEmployees.length / itemsPerPage);
  const paginatedEmployees = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredEmployees.slice(start, start + itemsPerPage);
  }, [filteredEmployees, currentPage]);

  const employeeScores = useMemo(() => {
    const scores: Record<number, number> = {};
    employees.forEach((emp) => {
      const job = jobs.find((j) => j.id === emp.job_id);
      if (job) {
        const empGaps = computeGaps(emp.skills, job.required_skills);
        scores[emp.id] = matchScore(empGaps);
      }
    });
    return scores;
  }, [employees, jobs]);

  // ── Actions ───────────────────────────────────────────────────────────────
  const runAnalysis = () => {
    setRunningAnalysis(true);
    setTimeout(() => {
      setRunningAnalysis(false);
      addToast("success", "Analyse terminée");
    }, 1800);
  };

  const handleRefresh = () => fetchData(true);
  const handleExport = (format: "pdf" | "excel") => {
  if (!selectedEmployee || !analysisJob) {
    addToast("warning", "Veuillez sélectionner un employé et un poste avant d'exporter.");
    return;
  }

  addToast("info", `Génération de l'export ${format.toUpperCase()}…`);

  if (format === "excel") {
    // ── Export Excel (CSV téléchargeable, compatible Excel) ──────────────────
    const csvRows: string[][] = [];

    // En-tête employé
    csvRows.push(["=== INFORMATIONS EMPLOYÉ ==="]);
    csvRows.push(["Nom", selectedEmployee.name]);
    csvRows.push(["Email", selectedEmployee.email]);
    csvRows.push(["Poste actuel", selectedEmployee.job_title]);
    csvRows.push(["Département", selectedEmployee.department]);
    csvRows.push(["Niveau", selectedEmployee.level]);
    csvRows.push([]);

    // Résumé analyse
    csvRows.push(["=== RÉSUMÉ ANALYSE ==="]);
    csvRows.push(["Poste analysé", analysisJob.title]);
    csvRows.push(["Mode", mode === "current" ? "Poste actuel" : "Mobilité"]);
    csvRows.push(["Score de correspondance", `${score}%`]);
    csvRows.push(["Compétences critiques", criticalGaps.length.toString()]);
    csvRows.push(["Compétences élevées", highGaps.length.toString()]);
    csvRows.push(["Compétences moyennes", mediumGaps.length.toString()]);
    csvRows.push(["Compétences acquises", okSkills.length.toString()]);
    csvRows.push([]);

    // Tableau des écarts
    csvRows.push(["=== DÉTAIL DES ÉCARTS DE COMPÉTENCES ==="]);
    csvRows.push([
      "Compétence",
      "Catégorie",
      "Niveau actuel",
      "Label actuel",
      "Niveau requis",
      "Label requis",
      "Écart",
      "Priorité",
      "Formation suggérée",
      "Durée (h)",
      "Fournisseur",
    ]);

    gaps.forEach((g) => {
      csvRows.push([
        g.skill_name,
        g.skill_category,
        g.current_level.toString(),
        LEVEL_LABELS[g.current_level],
        g.required_level.toString(),
        LEVEL_LABELS[g.required_level],
        g.gap.toString(),
        PRIORITY_CONFIG[g.priority].label,
        g.suggested_training?.title ?? "—",
        g.suggested_training?.duration_hours?.toString() ?? "—",
        g.suggested_training?.provider ?? "—",
      ]);
    });

    const csvContent =
      "\uFEFF" + // BOM UTF-8 pour Excel
      csvRows
        .map((row) =>
          row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(";")
        )
        .join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ecarts_competences_${selectedEmployee.name.replace(/\s+/g, "_")}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    addToast("success", "Export Excel téléchargé ✓");

  } else {
    // ── Export PDF (via impression HTML dans une fenêtre) ─────────────────────
    const priorityColor: Record<SkillGap["priority"], string> = {
      CRITICAL: "#ef4444",
      HIGH:     "#f97316",
      MEDIUM:   "#eab308",
      OK:       "#22c55e",
    };

    const rowsHtml = gaps
      .map(
        (g) => `
        <tr>
          <td>${g.skill_name}</td>
          <td style="color:#64748b;font-size:11px">${g.skill_category}</td>
          <td style="text-align:center">${g.current_level}/5<br/><span style="font-size:10px;color:#94a3b8">${LEVEL_LABELS[g.current_level]}</span></td>
          <td style="text-align:center">${g.required_level}/5<br/><span style="font-size:10px;color:#94a3b8">${LEVEL_LABELS[g.required_level]}</span></td>
          <td style="text-align:center;font-weight:700;color:${g.gap > 0 ? "#ef4444" : "#22c55e"}">${g.gap > 0 ? `+${g.gap}` : "✓"}</td>
          <td style="text-align:center">
            <span style="padding:2px 8px;border-radius:999px;font-size:11px;font-weight:600;background:${priorityColor[g.priority]}22;color:${priorityColor[g.priority]};border:1px solid ${priorityColor[g.priority]}">
              ${PRIORITY_CONFIG[g.priority].label}
            </span>
          </td>
          <td style="font-size:11px">${g.suggested_training ? `${g.suggested_training.title}<br/><span style="color:#6366f1">${g.suggested_training.duration_hours}h · ${g.suggested_training.provider}</span>` : "—"}</td>
        </tr>`
      )
      .join("");

    const scoreColor = score >= 80 ? "#22c55e" : score >= 60 ? "#eab308" : "#ef4444";

    const html = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8"/>
  <title>Écarts de Compétences – ${selectedEmployee.name}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #1e293b; background: #fff; padding: 32px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #6366f1; padding-bottom: 16px; margin-bottom: 24px; }
    .header h1 { font-size: 22px; font-weight: 700; color: #6366f1; }
    .header .meta { font-size: 11px; color: #94a3b8; text-align: right; }
    .employee-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px; margin-bottom: 24px; display: flex; gap: 24px; align-items: center; }
    .avatar { width: 56px; height: 56px; border-radius: 50%; background: linear-gradient(135deg,#6366f1,#8b5cf6); display: flex; align-items: center; justify-content: center; color: #fff; font-size: 22px; font-weight: 700; flex-shrink: 0; }
    .employee-info h2 { font-size: 16px; font-weight: 700; }
    .employee-info p { font-size: 12px; color: #64748b; margin-top: 2px; }
    .score-badge { margin-left: auto; text-align: center; }
    .score-badge .score-num { font-size: 28px; font-weight: 900; color: ${scoreColor}; }
    .score-badge .score-label { font-size: 10px; color: #94a3b8; }
    .summary { display: grid; grid-template-columns: repeat(4,1fr); gap: 12px; margin-bottom: 24px; }
    .summary-card { border-radius: 8px; padding: 12px; text-align: center; }
    .summary-card .num { font-size: 22px; font-weight: 800; }
    .summary-card .lbl { font-size: 10px; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { background: #6366f1; color: #fff; padding: 8px 10px; text-align: left; font-weight: 600; font-size: 11px; }
    tr:nth-child(even) td { background: #f8fafc; }
    td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; vertical-align: middle; }
    .footer { margin-top: 24px; font-size: 10px; color: #94a3b8; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 12px; }
    @media print { body { padding: 16px; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>📊 Analyse des Écarts de Compétences</h1>
      <p style="font-size:13px;color:#64748b;margin-top:4px">Poste analysé : <strong>${analysisJob.title}</strong> · Mode : ${mode === "current" ? "Poste actuel" : "Mobilité"}</p>
    </div>
    <div class="meta">
      Généré le ${new Date().toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })}<br/>
      ${new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
    </div>
  </div>

  <div class="employee-card">
    <div class="avatar">${selectedEmployee.name.charAt(0).toUpperCase()}</div>
    <div class="employee-info">
      <h2>${selectedEmployee.name}</h2>
      <p>${selectedEmployee.job_title} · ${selectedEmployee.department}</p>
      <p>${selectedEmployee.email}</p>
      <p style="margin-top:4px">${selectedEmployee.skills.length} compétence(s) enregistrée(s)</p>
    </div>
    <div class="score-badge">
      <div class="score-num">${score}%</div>
      <div class="score-label">Score de correspondance</div>
    </div>
  </div>

  <div class="summary">
    <div class="summary-card" style="background:#fef2f2;border:1px solid #fecaca">
      <div class="num" style="color:#ef4444">${criticalGaps.length}</div>
      <div class="lbl" style="color:#ef4444">Critiques</div>
    </div>
    <div class="summary-card" style="background:#fff7ed;border:1px solid #fed7aa">
      <div class="num" style="color:#f97316">${highGaps.length}</div>
      <div class="lbl" style="color:#f97316">Élevés</div>
    </div>
    <div class="summary-card" style="background:#fefce8;border:1px solid #fef08a">
      <div class="num" style="color:#eab308">${mediumGaps.length}</div>
      <div class="lbl" style="color:#eab308">Moyens</div>
    </div>
    <div class="summary-card" style="background:#f0fdf4;border:1px solid #bbf7d0">
      <div class="num" style="color:#22c55e">${okSkills.length}</div>
      <div class="lbl" style="color:#22c55e">Acquis</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Compétence</th>
        <th>Catégorie</th>
        <th>Niveau actuel</th>
        <th>Niveau requis</th>
        <th>Écart</th>
        <th>Priorité</th>
        <th>Formation suggérée</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>

  <div class="footer">
    Document généré automatiquement · ${selectedEmployee.name} · ${analysisJob.title} · ${new Date().toLocaleDateString("fr-FR")}
  </div>
</body>
</html>`;

    const win = window.open("", "_blank");
    if (win) {
      win.document.write(html);
      win.document.close();
      win.focus();
      setTimeout(() => {
        win.print();
        addToast("success", "PDF prêt à l'impression ✓");
      }, 500);
    } else {
      addToast("error", "Le navigateur a bloqué la fenêtre popup. Autorisez les popups pour ce site.");
    }
  }
};

  const toggleSection = (section: string) => {
    setExpandedSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  const handleEmployeeSelect = (emp: Employee) => {
    if (viewMode === "single") {
      setSelectedEmployee(emp);
    } else {
      if (!selectedEmployee) {
        setSelectedEmployee(emp);
        addToast("info", "Sélectionnez un deuxième employé pour comparer");
      } else if (emp.id !== selectedEmployee.id) {
        setCompareEmployee(emp);
        addToast("success", "Mode comparaison activé");
      }
    }
    setShowEmployeePicker(false);
    setEmployeeSearch("");
  };

  // ── Loading state ──────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <div className="relative w-20 h-20 mx-auto">
            <div className="absolute inset-0 rounded-full border-3 border-indigo-100 dark:border-indigo-900" />
            <div className="absolute inset-0 rounded-full border-3 border-t-indigo-600 animate-spin" />
            <Brain className="absolute inset-0 m-auto w-8 h-8 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div>
            <p className="font-semibold text-slate-800 dark:text-white">Chargement des données</p>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Analyse des compétences en cours…</p>
          </div>
        </div>
      </div>
    );
  }

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <div className="p-4 lg:p-6 space-y-6 bg-slate-50 dark:bg-slate-900 min-h-screen">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Header */}
      <AnimatedSection>
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg">
                <BarChart4 className="w-5 h-5 text-white" />
              </div>
              <h1 className="text-xl lg:text-2xl font-bold text-slate-900 dark:text-white">Analyse des Écarts de Compétences</h1>
            </div>
            <p className="text-slate-500 dark:text-slate-400 text-sm pl-12">Identifiez les points de développement et accompagnez vos collaborateurs</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={handleRefresh} disabled={refreshing} className="inline-flex items-center gap-2 px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-lg hover:bg-slate-50 text-sm">
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} /><span className="hidden sm:inline">Actualiser</span>
            </button>
            <div className="relative group">
              <button className="inline-flex items-center gap-2 px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-lg hover:bg-slate-50 text-sm">
                <Download className="w-4 h-4" /><span className="hidden sm:inline">Exporter</span>
              </button>
              <div className="absolute right-0 top-full mt-1 w-40 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-10">
                <button onClick={() => handleExport("pdf")} className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-slate-50 rounded-t-lg"><FileText className="w-4 h-4" />Exporter PDF</button>
                <button onClick={() => handleExport("excel")} className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-slate-50 rounded-b-lg"><BarChart2 className="w-4 h-4" />Exporter Excel</button>
              </div>
            </div>
            <button onClick={runAnalysis} disabled={runningAnalysis || !selectedEmployee} className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-lg hover:from-indigo-700 hover:to-violet-700 text-sm font-medium disabled:opacity-50">
              {runningAnalysis ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />Analyse…</> : <><Play className="w-4 h-4" />Lancer l'analyse</>}
            </button>
          </div>
        </div>
      </AnimatedSection>

      {/* Mode switcher */}
      <AnimatedSection delay={100}>
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-1 flex flex-wrap gap-1 max-w-2xl shadow-sm">
          <button onClick={() => { setMode("current"); setViewMode("single"); setCompareEmployee(null); }} className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium ${mode === "current" && viewMode === "single" ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white" : "text-slate-600 dark:text-slate-400 hover:bg-slate-50"}`}>
            <Target className="w-4 h-4" />Performance
          </button>
          <button onClick={() => setMode("mobility")} className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium ${mode === "mobility" ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white" : "text-slate-600 dark:text-slate-400 hover:bg-slate-50"}`}>
            <TrendingUp className="w-4 h-4" />Mobilité
          </button>
          {/* <button onClick={() => { setViewMode("compare"); setMode("current"); }} className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium ${viewMode === "compare" ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white" : "text-slate-600 dark:text-slate-400 hover:bg-slate-50"}`}>
            <Users className="w-4 h-4" />Comparer
          </button> */}
        </div>
      </AnimatedSection>

      {/* Selector zone */}
      <AnimatedSection delay={200}>
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-2 gap-3">
          {/* Employee selector */}
          <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-1.5"><User className="w-3.5 h-3.5" />{viewMode === "compare" ? "Employé 1" : "Sélectionner un employé"}</p>
            
            {selectedEmployee && (
              <div className="flex items-center gap-3 p-3 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 rounded-xl mb-3">
                {selectedEmployee.avatar_url ? (
                  <img src={selectedEmployee.avatar_url} alt={selectedEmployee.name} className="w-12 h-12 rounded-full object-cover border-2 border-indigo-300" />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-indigo-400 to-violet-500 flex items-center justify-center text-white font-bold text-lg">{selectedEmployee.name.charAt(0).toUpperCase()}</div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-slate-900 dark:text-white text-sm truncate">{selectedEmployee.name}</p>
                  <p className="text-xs text-indigo-600 dark:text-indigo-400 truncate">{selectedEmployee.job_title}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{selectedEmployee.skills.length} compétence{selectedEmployee.skills.length !== 1 ? "s" : ""}</p>
                </div>
                <button onClick={() => { setSelectedEmployee(null); setCompareEmployee(null); }} className="text-slate-400 hover:text-slate-600"><XCircle className="w-4 h-4" /></button>
              </div>
            )}

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input type="text" placeholder="Rechercher un employé…" onChange={(e) => debouncedSearch(e.target.value)} onFocus={() => setShowEmployeePicker(true)} className="w-full pl-9 pr-4 py-2.5 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
            </div>
            
            {showEmployeePicker && (
              <div className="mt-2 max-h-64 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700 divide-y bg-white dark:bg-slate-800 shadow-lg">
                {paginatedEmployees.length === 0 ? (
                  <p className="p-4 text-sm text-slate-400 text-center">Aucun résultat</p>
                ) : (
                  paginatedEmployees.map((emp) => (
                    <EmployeeCard key={emp.id} employee={emp} isSelected={selectedEmployee?.id === emp.id || compareEmployee?.id === emp.id} onClick={() => handleEmployeeSelect(emp)} score={employeeScores[emp.id]} />
                  ))
                )}
              </div>
            )}
            
            {filteredEmployees.length > itemsPerPage && (
              <div className="mt-3 flex justify-center">
                <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} />
              </div>
            )}
          </div>

          {/* Job selector */}
          <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm">
            {mode === "current" ? (
              <>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-1.5"><Briefcase className="w-3.5 h-3.5" />Poste actuel de l'employé</p>
                {selectedEmployee && currentJob ? (
                  <div className="flex items-center gap-3 p-3 bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-800 rounded-xl">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center"><Briefcase className="w-6 h-6 text-white" /></div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-white text-sm truncate">{currentJob.title}</p>
                      <p className="text-xs text-violet-600 truncate">{currentJob.category_name} · Niveau {currentJob.level}</p>
                      <p className="text-xs text-slate-400 mt-0.5">{currentJob.required_skills.length} compétence{currentJob.required_skills.length !== 1 ? "s" : ""} requise{currentJob.required_skills.length !== 1 ? "s" : ""}</p>
                    </div>
                  </div>
                ) : (
                  <div className="h-24 flex items-center justify-center border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
                    <p className="text-sm text-slate-400">{selectedEmployee ? "Aucun poste assigné" : "Sélectionnez d'abord un employé"}</p>
                  </div>
                )}
              </>
            ) : (
              <>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-1.5"><TrendingUp className="w-3.5 h-3.5" />Poste cible (mobilité)</p>
                <select value={targetJobId ?? ""} onChange={(e) => setTargetJobId(e.target.value ? Number(e.target.value) : null)} className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm mb-3">
                  <option value="">Choisir un poste cible…</option>
                  {jobs.map((j) => (<option key={j.id} value={j.id}>{j.title} — {j.category_name}</option>))}
                </select>
                {targetJob && (
                  <div className="flex items-center gap-3 p-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center"><Target className="w-5 h-5 text-white" /></div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-white text-sm truncate">{targetJob.title}</p>
                      <p className="text-xs text-emerald-600 truncate">{targetJob.category_name} · {targetJob.required_skills.length} compétences requises</p>
                    </div>
                  </div>
                )}
                {selectedEmployee && currentJob && mode === "mobility" && (
                  <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                    <span className="px-2 py-1 bg-slate-100 dark:bg-slate-700 rounded truncate max-w-[140px]">{currentJob.title}</span>
                    <ArrowRight className="w-4 h-4 text-indigo-500" />
                    <span className="px-2 py-1 bg-emerald-100 dark:bg-emerald-900/30 rounded text-emerald-700 truncate max-w-[140px]">{targetJob?.title ?? "Poste cible"}</span>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Quick stats
          <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-1.5"><Activity className="w-3.5 h-3.5" />Aperçu rapide</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-gradient-to-br from-indigo-50 to-violet-50 dark:from-indigo-900/20 rounded-lg">
                <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">{employees.length}</p>
                <p className="text-xs text-slate-500">Employés</p>
              </div>
              <div className="p-3 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-900/20 rounded-lg">
                <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{jobs.length}</p>
                <p className="text-xs text-slate-500">Postes</p>
              </div>
              <div className="p-3 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-900/20 rounded-lg">
                <p className="text-2xl font-bold text-amber-600 dark:text-amber-400">{employees.filter(e => e.skills.length > 0).length}</p>
                <p className="text-xs text-slate-500">Avec compétences</p>
              </div>
              <div className="p-3 bg-gradient-to-br from-rose-50 to-pink-50 dark:from-rose-900/20 rounded-lg">
                <p className="text-2xl font-bold text-rose-600 dark:text-rose-400">{criticalGaps.length}</p>
                <p className="text-xs text-slate-500">Écarts critiques</p>
              </div>
            </div>
          </div> */}
        </div>
      </AnimatedSection>

      {/* Stats KPIs */}
      {selectedEmployee && gaps.length > 0 && (
        <AnimatedSection delay={300}>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-500 uppercase">Score global</p>
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${score >= 80 ? "bg-emerald-50" : score >= 60 ? "bg-amber-50" : "bg-red-50"}`}>
                  <Award className={`w-4 h-4 ${score >= 80 ? "text-emerald-600" : score >= 60 ? "text-amber-600" : "text-red-600"}`} />
                </div>
              </div>
              <div className="flex items-end gap-1">
                <span className={`text-3xl font-bold ${score >= 80 ? "text-emerald-600" : score >= 60 ? "text-amber-600" : "text-red-600"}`}>{score}</span>
                <span className="text-slate-400 text-sm mb-1">%</span>
              </div>
              <div className="h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                <div className={`h-full rounded-full ${score >= 80 ? "bg-emerald-500" : score >= 60 ? "bg-amber-500" : "bg-red-500"}`} style={{ width: `${score}%` }} />
              </div>
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-500 uppercase">Écarts critiques</p>
                <div className="w-8 h-8 rounded-lg bg-red-50 flex items-center justify-center"><AlertTriangle className="w-4 h-4 text-red-600" /></div>
              </div>
              <p className="text-3xl font-bold text-red-600">{criticalGaps.length}</p>
              <p className="text-xs text-slate-400">{highGaps.length} écart{highGaps.length !== 1 ? "s" : ""} élevé{highGaps.length !== 1 ? "s" : ""}</p>
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-500 uppercase">Compétences acquises</p>
                <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center"><CheckCircle2 className="w-4 h-4 text-emerald-600" /></div>
              </div>
              <p className="text-3xl font-bold text-emerald-600">{okSkills.length}</p>
              <p className="text-xs text-slate-400">sur {gaps.length} requises</p>
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-500 uppercase">Effort estimé</p>
                <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center"><Clock className="w-4 h-4 text-indigo-600" /></div>
              </div>
              <p className="text-3xl font-bold text-indigo-600">{gaps.filter((g) => g.gap > 0).reduce((s, g) => s + g.gap * 20, 0)}</p>
              <p className="text-xs text-slate-400">heures de formation</p>
            </div>
          </div>
        </AnimatedSection>
      )}

      {/* Analysis panel */}
      {selectedEmployee && analysisJob && gaps.length > 0 ? (
        <AnimatedSection delay={400}>
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            {/* Left column */}
            <div className="xl:col-span-1 space-y-4">
              <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
                <div className="flex flex-col items-center text-center gap-3">
                  {selectedEmployee.avatar_url ? (
                    <img src={selectedEmployee.avatar_url} alt={selectedEmployee.name} className="w-20 h-20 rounded-full object-cover border-4 border-indigo-100" />
                  ) : (
                    <div className="w-20 h-20 rounded-full bg-gradient-to-br from-indigo-400 to-violet-500 flex items-center justify-center text-white text-3xl font-bold">{selectedEmployee.name.charAt(0).toUpperCase()}</div>
                  )}
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white">{selectedEmployee.name}</h3>
                    <p className="text-sm text-indigo-600 font-medium">{selectedEmployee.job_title}</p>
                    <p className="text-xs text-slate-400">{selectedEmployee.email}</p>
                  </div>
                  <div className={`w-full py-3 px-4 rounded-xl border ${score >= 80 ? "bg-emerald-50 border-emerald-200" : score >= 60 ? "bg-amber-50 border-amber-200" : "bg-red-50 border-red-200"}`}>
                    <p className={`text-3xl font-black ${score >= 80 ? "text-emerald-600" : score >= 60 ? "text-amber-600" : "text-red-600"}`}>{score}%</p>
                    <p className="text-xs text-slate-500 mt-1">{mode === "mobility" ? `Adéquation avec ${analysisJob.title}` : `Conformité au poste`}</p>
                  </div>
                </div>
              </div>

              {/* Radar Chart */}
              <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
                <button onClick={() => toggleSection("radar")} className="w-full p-4 flex items-center justify-between hover:bg-slate-50">
                  <p className="text-xs font-semibold text-slate-500 uppercase">Profil radar</p>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-3 text-xs text-slate-400">
                      <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-indigo-400 rounded" />Requis</span>
                      <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-emerald-400 rounded" />Acquis</span>
                    </div>
                    {expandedSections.radar ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                  </div>
                </button>
                {expandedSections.radar && <div className="px-4 pb-4"><RadarChart gaps={gaps} /></div>}
              </div>

              {/* Bar Chart */}
              <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
                <button onClick={() => toggleSection("comparison")} className="w-full p-4 flex items-center justify-between hover:bg-slate-50">
                  <div className="flex items-center gap-2"><BarChart className="w-4 h-4 text-indigo-500" /><p className="text-xs font-semibold text-slate-500 uppercase">Comparaison visuelle</p></div>
                  {expandedSections.comparison ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
                {expandedSections.comparison && <div className="px-4 pb-4"><SkillBarChart gaps={gaps} /></div>}
              </div>
            </div>

            {/* Right column: Gap detail table */}
            <div className="xl:col-span-2 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col">
              <div className="p-4 border-b border-slate-200 dark:border-slate-700">
                <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-indigo-500" />
                    <span className="font-semibold text-slate-800 dark:text-white text-sm">Détail des compétences requises</span>
                    <span className="text-xs text-slate-400">— {analysisJob.title}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg">
                      <option value="all">Toutes catégories</option>
                      {filteredCategories.map((c) => (<option key={c} value={c}>{c}</option>))}
                    </select>
                    <select value={gapFilter} onChange={(e) => setGapFilter(e.target.value as any)} className="text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg">
                      <option value="all">Toutes</option>
                      <option value="gaps_only">Écarts seulement</option>
                      <option value="critical_only">Critiques seulement</option>
                    </select>
                    <select value={sortBy} onChange={(e) => setSortBy(e.target.value as any)} className="text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg">
                      <option value="priority">Trier par priorité</option>
                      <option value="gap">Trier par écart</option>
                      <option value="name">Trier par nom</option>
                    </select>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-1 px-2 py-1 bg-red-50 text-red-600 text-xs rounded-full"><AlertTriangle className="w-3 h-3" />{criticalGaps.length} critiques</span>
                  <span className="inline-flex items-center gap-1 px-2 py-1 bg-orange-50 text-orange-600 text-xs rounded-full">{highGaps.length} élevés</span>
                  <span className="inline-flex items-center gap-1 px-2 py-1 bg-amber-50 text-amber-600 text-xs rounded-full">{mediumGaps.length} moyens</span>
                  <span className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-50 text-emerald-600 text-xs rounded-full"><CheckCircle2 className="w-3 h-3" />{okSkills.length} acquis</span>
                </div>
              </div>

              <div className="overflow-auto flex-1 ">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800/90 backdrop-blur z-10">
                    <tr className="border-b border-slate-200 dark:border-slate-700">
                      <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Compétence</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Niveau acquis</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Progression</th>
                      <th className="px-4 py-3 text-center text-xs font-semibold text-slate-500 uppercase">Statut</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                    {filteredGaps.map((g, idx) => (
                      <tr key={g.skill_id} className={`transition-colors hover:bg-slate-50 ${g.priority === "CRITICAL" ? "bg-red-50/30" : ""}`} style={{ animationDelay: `${idx * 30}ms` }}>
                        <td className="px-4 py-3">
                          <div className="flex items-start gap-2">
                            <div className="w-1.5 h-1.5 rounded-full mt-1.5" style={{ backgroundColor: LEVEL_COLORS[g.required_level] }} />
                            <div>
                              <p className="font-medium text-slate-800 text-xs">{g.skill_name}</p>
                              <p className="text-[10px] text-slate-400">{g.skill_category}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold" style={{ color: LEVEL_COLORS[g.current_level] }}>{g.current_level}/5</span>
                            <span className="text-[10px] text-slate-400">{LEVEL_LABELS[g.current_level]}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 min-w-[140px]"><LevelBar current={g.current_level} required={g.required_level} /></td>
                        <td className="px-4 py-3 text-center">
                          <PriorityBadge priority={g.priority} />
                          {g.gap > 0 && <p className="text-[10px] text-slate-400 mt-1">Δ{g.gap}</p>}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {g.gap > 0 ? (
                            <div className="flex flex-col items-end gap-1">
                              <button className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-50 text-indigo-600 rounded-lg text-xs font-medium hover:bg-indigo-100 border border-indigo-200">
                                <BookOpen className="w-3 h-3" />Former
                              </button>
                              {g.suggested_training && <span className="text-[10px] text-indigo-400">{g.suggested_training.duration_hours}h suggérées</span>}
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 text-emerald-600 text-xs font-medium"><CheckCircle2 className="w-3 h-3" />OK</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filteredGaps.length === 0 && (
                  <div className="p-10 text-center">
                    <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
                    <p className="font-semibold text-slate-600">Toutes les compétences sont acquises !</p>
                  </div>
                )}
              </div>

              {criticalGaps.length > 0 && (
                <div className="p-4 border-t border-slate-200 dark:border-slate-700 bg-red-50/50 rounded-b-xl">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-500 mt-0.5" />
                    <div>
                      <p className="text-xs font-semibold text-red-700">{criticalGaps.length} compétence{criticalGaps.length > 1 ? "s" : ""} critique{criticalGaps.length > 1 ? "s" : ""} à développer</p>
                      <p className="text-xs text-red-600/70 mt-0.5">{criticalGaps.map((g) => g.skill_name).join(" · ")}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </AnimatedSection>
      ) : selectedEmployee && analysisJob && gaps.length === 0 ? (
        <AnimatedSection>
          <div className="bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl p-8 text-center">
            <CheckCircle2 className="w-16 h-16 text-emerald-500 mx-auto mb-4" />
            <h3 className="font-bold text-emerald-800 dark:text-emerald-300 text-lg">Profil conforme au poste</h3>
            <p className="text-emerald-600 dark:text-emerald-400 mt-2 text-sm">{selectedEmployee.name} possède toutes les compétences requises pour <strong>{analysisJob.title}</strong>.</p>
          </div>
        </AnimatedSection>
      ) : !selectedEmployee ? (
        <AnimatedSection>
          <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-10 text-center">
            <div className="w-20 h-20 bg-indigo-50 dark:bg-indigo-900/20 rounded-2xl flex items-center justify-center mx-auto mb-4"><User className="w-10 h-10 text-indigo-400" /></div>
            <h3 className="font-semibold text-slate-700 dark:text-slate-300 text-lg">Sélectionnez un employé</h3>
            <p className="text-slate-400 text-sm mt-2 max-w-md mx-auto">Choisissez un collaborateur pour analyser ses écarts de compétences par rapport à son poste actuel ou un poste cible.</p>
            <div className="mt-6 flex justify-center gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-400"><span className="w-2 h-2 bg-emerald-400 rounded-full"></span>Score ≥ 80%</div>
              <div className="flex items-center gap-2 text-xs text-slate-400"><span className="w-2 h-2 bg-amber-400 rounded-full"></span>Score 60-79%</div>
              <div className="flex items-center gap-2 text-xs text-slate-400"><span className="w-2 h-2 bg-red-400 rounded-full"></span>Score &lt; 60%</div>
            </div>
          </div>
        </AnimatedSection>
      ) : mode === "mobility" && !targetJob ? (
        <AnimatedSection>
          <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-10 text-center">
            <div className="w-20 h-20 bg-violet-50 dark:bg-violet-900/20 rounded-2xl flex items-center justify-center mx-auto mb-4"><TrendingUp className="w-10 h-10 text-violet-400" /></div>
            <h3 className="font-semibold text-slate-700 dark:text-slate-300 text-lg">Choisissez un poste cible</h3>
            <p className="text-slate-400 text-sm mt-2 max-w-md mx-auto">Sélectionnez le poste vers lequel <strong>{selectedEmployee.name}</strong> souhaite se mobiliser.</p>
          </div>
        </AnimatedSection>
      ) : null}

      

      {/* Footer */}
      <AnimatedSection delay={600}>
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>Dernière mise à jour: {new Date().toLocaleDateString("fr-FR", { year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })}</p>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3" />Données synchronisées</span>
            <span className="flex items-center gap-1"><Activity className="w-3 h-3" />{employees.length} employés · {jobs.length} postes</span>
          </div>
        </div>
      </AnimatedSection>
    </div>
  );
}
