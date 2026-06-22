import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../contexts/AuthContext";
import {
  BookOpen, Search, RefreshCw, Play, CheckCircle2, Clock,
  FileText, Video, Link as LinkIcon, Download, ExternalLink,
  ChevronDown, ChevronUp, User, Calendar, Lock, Unlock,
  GraduationCap, Star, AlertCircle
} from "lucide-react";

interface Resource {
  id: number;
  title: string;
  type: string;
  url?: string;
  description?: string;
}

interface Course {
  id: number;
  title: string;
  description?: string;
  status: string;
  start_date?: string;
  end_date?: string;
  trainer_name?: string;
  progress: number;
  enrollment_status: string;
  resources?: Resource[];
}

const API_BASE = (import.meta as any).env?.VITE_API_BASE_URL ?? "http://localhost:5000";

const RESOURCE_CONFIG: Record<string, { icon: React.ElementType; color: string; bg: string; label: string }> = {
  video:    { icon: Video,    color: "text-rose-600 dark:text-rose-400",    bg: "bg-rose-50 dark:bg-rose-900/20",    label: "Vidéo" },
  pdf:      { icon: FileText, color: "text-orange-600 dark:text-orange-400", bg: "bg-orange-50 dark:bg-orange-900/20", label: "PDF" },
  link:     { icon: LinkIcon, color: "text-blue-600 dark:text-blue-400",    bg: "bg-blue-50 dark:bg-blue-900/20",    label: "Lien" },
  document: { icon: FileText, color: "text-indigo-600 dark:text-indigo-400", bg: "bg-indigo-50 dark:bg-indigo-900/20", label: "Document" },
};

const STATUS_CFG: Record<string, { label: string; color: string; bg: string; border: string; dot: string }> = {
  completed:   { label: "Terminée",    color: "text-emerald-700 dark:text-emerald-300", bg: "bg-emerald-50 dark:bg-emerald-900/20", border: "border-emerald-200 dark:border-emerald-800", dot: "bg-emerald-500" },
  in_progress: { label: "En cours",   color: "text-indigo-700 dark:text-indigo-300",   bg: "bg-indigo-50 dark:bg-indigo-900/20",   border: "border-indigo-200 dark:border-indigo-800",   dot: "bg-indigo-500" },
  not_started: { label: "À démarrer", color: "text-slate-600 dark:text-slate-400",     bg: "bg-slate-50 dark:bg-slate-700/40",     border: "border-slate-200 dark:border-slate-600",     dot: "bg-slate-400" },
};

function ProgressRing({ value, size = 48 }: { value: number; size?: number }) {
  const r = 18; const circ = 2 * Math.PI * r;
  const col = value >= 100 ? "#10b981" : value > 0 ? "#6366f1" : "#cbd5e1";
  return (
    <svg width={size} height={size} viewBox="0 0 44 44">
      <circle cx="22" cy="22" r={r} fill="none" stroke="currentColor" strokeWidth="4" className="text-slate-100 dark:text-slate-700" />
      <circle cx="22" cy="22" r={r} fill="none" stroke={col} strokeWidth="4"
        strokeDasharray={`${(value / 100) * circ} ${circ}`} strokeLinecap="round"
        transform="rotate(-90 22 22)" style={{ transition: "stroke-dasharray 0.6s ease" }} />
      <text x="22" y="26" textAnchor="middle" fontSize="9" fontWeight="700" fill={col}>{value}%</text>
    </svg>
  );
}

function CourseCard({ course, token }: { course: Course; token: string }) {
  const [expanded, setExpanded]     = useState(false);
  const [resources, setResources]   = useState<Resource[]>(course.resources ?? []);
  const [loading, setLoading]       = useState(false);
  const [loaded, setLoaded]         = useState(!!course.resources);

  const loadResources = async () => {
    if (loaded) { setExpanded(e => !e); return; }
    setLoading(true);
    try {
      const res  = await fetch(`${API_BASE}/employee/trainings/${course.id}`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      const res2 = data.resources ?? [];
      setResources(res2);
      setLoaded(true);
      setExpanded(true);
    } catch { }
    finally { setLoading(false); }
  };

  const cfg = STATUS_CFG[course.enrollment_status] ?? STATUS_CFG.not_started;
  const isCompleted = course.enrollment_status === "completed";

  return (
    <div className={`bg-white dark:bg-slate-800 rounded-2xl border ${expanded ? "border-indigo-300 dark:border-indigo-700 shadow-md" : "border-slate-200 dark:border-slate-700"} overflow-hidden transition-all`}>
      {/* Card header */}
      <div className="p-5">
        <div className="flex items-start gap-4">
          {/* Progress ring */}
          <div className="flex-shrink-0 mt-0.5">
            <ProgressRing value={course.progress} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2 mb-1.5">
              <h3 className="font-semibold text-slate-900 dark:text-white text-sm leading-tight">{course.title}</h3>
              <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0 ${cfg.bg} ${cfg.color} border ${cfg.border}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                {cfg.label}
              </span>
            </div>
            {course.description && (
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2 mb-2">{course.description}</p>
            )}
            <div className="flex flex-wrap gap-3 text-xs text-slate-400">
              {course.trainer_name && <span className="flex items-center gap-1"><User className="w-3 h-3" />{course.trainer_name}</span>}
              {course.start_date && <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{new Date(course.start_date).toLocaleDateString("fr-FR")}</span>}
            </div>
          </div>
        </div>

        {/* Progress bar */}
        <div className="mt-3">
          <div className="flex justify-between text-xs mb-1.5">
            <span className="text-slate-500">Avancement</span>
            <span className={`font-bold ${isCompleted ? "text-emerald-600" : "text-indigo-600"}`}>{course.progress}%</span>
          </div>
          <div className="w-full h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
            <div className={`h-full rounded-full transition-all duration-700 ${isCompleted ? "bg-emerald-500" : course.progress > 0 ? "bg-indigo-500" : "bg-slate-300"}`} style={{ width: `${course.progress}%` }} />
          </div>
        </div>

        {/* Expand button */}
        <button
          onClick={loadResources}
          className={`mt-4 w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${expanded ? "bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300" : "bg-slate-50 dark:bg-slate-700/40 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"}`}
        >
          <span className="flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5" />
            {loading ? "Chargement…" : `Voir les ressources${loaded && resources.length > 0 ? ` (${resources.length})` : ""}`}
          </span>
          {loading ? (
            <div className="w-3.5 h-3.5 border border-current border-t-transparent rounded-full animate-spin" />
          ) : expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Resources panel */}
      {expanded && (
        <div className="border-t border-slate-100 dark:border-slate-700 px-5 py-4 bg-slate-50/50 dark:bg-slate-700/20">
          {resources.length === 0 ? (
            <div className="text-center py-6 text-slate-400">
              <BookOpen className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-xs">Aucune ressource disponible pour le moment</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-3">Ressources de la formation</p>
              {resources.map(r => {
                const rcfg = RESOURCE_CONFIG[r.type?.toLowerCase()] ?? RESOURCE_CONFIG.document;
                const RIcon = rcfg.icon;
                return (
                  <div key={r.id} className="flex items-center gap-3 p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 hover:shadow-sm transition-all group">
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${rcfg.bg}`}>
                      <RIcon className={`w-4 h-4 ${rcfg.color}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-800 dark:text-white truncate">{r.title}</p>
                      <p className="text-xs text-slate-400">{rcfg.label}</p>
                    </div>
                    {r.url ? (
                      <a href={r.url} target="_blank" rel="noopener noreferrer"
                        className={`flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg ${rcfg.bg} ${rcfg.color} hover:opacity-80 transition-opacity flex-shrink-0`}
                        onClick={e => e.stopPropagation()}>
                        {r.type === "video" ? <><Play className="w-3 h-3" />Regarder</> :
                         r.type === "link"  ? <><ExternalLink className="w-3 h-3" />Ouvrir</> :
                                              <><Download className="w-3 h-3" />Télécharger</>}
                      </a>
                    ) : (
                      <span className="flex items-center gap-1 text-xs text-slate-400"><Lock className="w-3 h-3" />Indisponible</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function EmployeeCoursPage() {
  const { token } = useAuth();
  const [courses, setCourses]   = useState<Course[]>([]);
  const [loading, setLoading]   = useState(true);
  const [search, setSearch]     = useState("");
  const [filterStatus, setFilter] = useState("all");

  const fetchData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res  = await fetch(`${API_BASE}/employee/trainings`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setCourses(data.trainings ?? []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const filtered = courses.filter(c => {
    if (filterStatus !== "all" && c.enrollment_status !== filterStatus) return false;
    if (search && !c.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const stats = {
    total:     courses.length,
    active:    courses.filter(c => c.enrollment_status === "in_progress").length,
    done:      courses.filter(c => c.enrollment_status === "completed").length,
    avgProg:   courses.length ? Math.round(courses.reduce((s, c) => s + c.progress, 0) / courses.length) : 0,
  };

  if (loading) return (
    <div className="p-6 flex items-center justify-center min-h-[400px]">
      <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="p-4 lg:p-6 space-y-5 w-full min-h-screen">

      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl lg:text-2xl font-bold text-slate-900 dark:text-white">Mes cours</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">Accédez à vos formations et leurs ressources</p>
        </div>
        <button onClick={fetchData} className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-400 hover:text-indigo-600 transition-colors">
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Stats banner */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: "Cours",        value: stats.total,   color: "from-indigo-500 to-violet-500" },
          { label: "En cours",     value: stats.active,  color: "from-violet-500 to-purple-500" },
          { label: "Terminés",     value: stats.done,    color: "from-emerald-500 to-teal-500" },
          { label: "Avancement",   value: `${stats.avgProg}%`, color: "from-amber-500 to-orange-500" },
        ].map((k, i) => (
          <div key={i} className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-3 text-center">
            <p className={`text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r ${k.color}`}>{k.value}</p>
            <p className="text-[10px] text-slate-400 mt-0.5">{k.label}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher un cours…"
            className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder:text-slate-400" />
        </div>
        <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
          {[
            { id: "all",         label: "Tous" },
            { id: "in_progress", label: "En cours" },
            { id: "completed",   label: "Terminés" },
            { id: "not_started", label: "À démarrer" },
          ].map(f => (
            <button key={f.id} onClick={() => setFilter(f.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${filterStatus === f.id ? "bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Course list */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-12 text-center">
          <GraduationCap className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="font-semibold text-slate-600 dark:text-slate-300 text-sm">Aucun cours trouvé</p>
          <p className="text-xs text-slate-400 mt-1">Modifiez les filtres ou contactez votre responsable RH</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map(c => <CourseCard key={c.id} course={c} token={token!} />)}
        </div>
      )}
    </div>
  );
}