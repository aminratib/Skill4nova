import { useState, useEffect } from "react";
import { useAuth } from "../../contexts/AuthContext";
import {
  BookOpen, Users, TrendingUp, CheckCircle2, Clock,
  BarChart3, Download, Search, Filter, ChevronDown,
  Play, Pause, Eye, RefreshCw, AlertCircle, Star,
  ArrowUpRight, CalendarDays
} from "lucide-react";

const API_BASE_URL = "http://localhost:5000";

interface Training {
  id: number;
  title: string;
  description: string | null;
  status: "draft" | "in_progress" | "completed" | "pending";
  start_date: string | null;
  end_date: string | null;
  created_at: string;
  enrolled: number;
  completed: number;
  avg_progress: number;
  avg_score: number;
}

interface DashboardStats {
  total_trainings: number;
  active_trainings: number;
  completed_trainings: number;
  total_students: number;
  avg_progress: number;
  avg_score: number;
}

const STATUS_MAP = {
  draft:       { label: "Brouillon",  cls: "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300" },
  pending:     { label: "En attente", cls: "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300" },
  in_progress: { label: "En cours",   cls: "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" },
  completed:   { label: "Terminé",    cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300" },
} as const;

function StatusBadge({ status }: { status: string }) {
  const s = STATUS_MAP[status as keyof typeof STATUS_MAP] ?? STATUS_MAP.draft;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${s.cls}`}>
      {s.label}
    </span>
  );
}

function ProgressBar({ value, color = "indigo" }: { value: number; color?: string }) {
  const colors: Record<string, string> = {
    indigo: "from-indigo-500 to-violet-500",
    emerald: "from-emerald-400 to-teal-500",
    amber:   "from-amber-400 to-orange-500",
  };
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
        <div
          className={`h-full bg-gradient-to-r ${colors[color]} rounded-full transition-all duration-500`}
          style={{ width: `${Math.min(100, value)}%` }}
        />
      </div>
      <span className="text-xs font-medium text-slate-500 dark:text-slate-400 w-8 text-right">{value}%</span>
    </div>
  );
}

export default function TrainerDashboardPage() {
  const { token } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [trainings, setTrainings] = useState<Training[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const fetchDashboard = async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/trainer/dashboard`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setStats(data.stats);
      setTrainings(data.trainings ?? []);
    } catch (err) {
      setError("Impossible de charger le tableau de bord. Vérifiez votre connexion.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchDashboard(); }, [token]);

  const filtered = trainings.filter(t => {
    const matchSearch = t.title.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || t.status === statusFilter;
    return matchSearch && matchStatus;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-500 dark:text-slate-400">Chargement du tableau de bord…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] p-6">
        <div className="max-w-sm text-center space-y-4">
          <div className="w-12 h-12 bg-red-50 dark:bg-red-900/20 rounded-full flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6 text-red-500" />
          </div>
          <p className="text-slate-700 dark:text-slate-300 font-medium">{error}</p>
          <button
            onClick={fetchDashboard}
            className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700"
          >
            <RefreshCw className="w-4 h-4" /> Réessayer
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-6 space-y-6 min-h-screen bg-slate-50 dark:bg-slate-900">

      {/* ── Header ─────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Espace Formateur
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Gérez vos formations et suivez la progression de vos apprenants
          </p>
        </div>
        <button
          onClick={fetchDashboard}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Actualiser
        </button>
      </div>

      {/* ── KPI Cards ───────────────────────────────── */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {[
            {
              label: "Formations",
              value: stats.total_trainings,
              sub: `${stats.active_trainings} actives`,
              icon: BookOpen,
              color: "indigo",
            },
            {
              label: "En cours",
              value: stats.active_trainings,
              sub: "formations actives",
              icon: Play,
              color: "blue",
            },
            {
              label: "Terminées",
              value: stats.completed_trainings,
              sub: "formations",
              icon: CheckCircle2,
              color: "emerald",
            },
            {
              label: "Apprenants",
              value: stats.total_students,
              sub: "inscrits au total",
              icon: Users,
              color: "violet",
            },
            {
              label: "Progression moy.",
              value: `${stats.avg_progress}%`,
              sub: "tous apprenants",
              icon: TrendingUp,
              color: "amber",
            },
            {
              label: "Score moyen",
              value: stats.avg_score > 0 ? `${stats.avg_score}/100` : "—",
              sub: "évaluations",
              icon: Star,
              color: "rose",
            },
          ].map(({ label, value, sub, icon: Icon, color }) => (
            <div
              key={label}
              className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm"
            >
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center mb-3
                bg-${color}-50 dark:bg-${color}-900/20`}>
                <Icon className={`w-4 h-4 text-${color}-600 dark:text-${color}-400`} />
              </div>
              <p className="text-2xl font-bold text-slate-900 dark:text-white leading-none">{value}</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{label}</p>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">{sub}</p>
            </div>
          ))}
        </div>
      )}

      {/* ── Filters ─────────────────────────────────── */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Rechercher une formation…"
              className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
          </div>
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">Tous les statuts</option>
            <option value="draft">Brouillon</option>
            <option value="pending">En attente</option>
            <option value="in_progress">En cours</option>
            <option value="completed">Terminé</option>
          </select>
        </div>
      </div>

      {/* ── Table ───────────────────────────────────── */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            Mes formations
            <span className="ml-2 px-2 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 rounded-full text-xs font-normal">
              {filtered.length}
            </span>
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700/60">
                {["Formation", "Apprenants", "Période", "Progression moy.", "Score moy.", "Statut", ""].map(h => (
                  <th key={h} className="px-6 py-3 text-left text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
              {filtered.map(t => (
                <tr key={t.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-700/30 transition-colors group">
                  {/* Title */}
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 bg-gradient-to-br from-indigo-500 to-violet-500 rounded-xl flex items-center justify-center flex-shrink-0">
                        <BookOpen className="w-4 h-4 text-white" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white leading-tight">{t.title}</p>
                        {t.description && (
                          <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 max-w-[200px] truncate">
                            {t.description}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Enrolled */}
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{t.enrolled}</span>
                      {t.completed > 0 && (
                        <span className="text-xs text-emerald-600 dark:text-emerald-400">
                          ({t.completed} terminés)
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Dates */}
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <CalendarDays className="w-3.5 h-3.5" />
                      {t.start_date
                        ? `${t.start_date}${t.end_date ? ` → ${t.end_date}` : ""}`
                        : <span className="italic">Non défini</span>}
                    </div>
                  </td>

                  {/* Progress */}
                  <td className="px-6 py-4 min-w-[140px]">
                    <ProgressBar value={t.avg_progress} />
                  </td>

                  {/* Score */}
                  <td className="px-6 py-4">
                    {t.avg_score > 0 ? (
                      <div className="flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">{t.avg_score}</span>
                        <span className="text-xs text-slate-400">/100</span>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400 italic">Aucune éval.</span>
                    )}
                  </td>

                  {/* Status */}
                  <td className="px-6 py-4">
                    <StatusBadge status={t.status} />
                  </td>

                  {/* Actions */}
                  <td className="px-6 py-4 text-right">
                    <a
                      href={`/trainer/trainings/${t.id}/students`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 rounded-lg text-xs font-medium hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition-colors opacity-0 group-hover:opacity-100"
                    >
                      <Eye className="w-3 h-3" />
                      Voir apprenants
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filtered.length === 0 && (
          <div className="py-16 text-center">
            <BookOpen className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <p className="text-slate-500 dark:text-slate-400 text-sm">
              {search || statusFilter !== "all"
                ? "Aucune formation ne correspond à votre recherche."
                : "Aucune formation assignée pour le moment."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}