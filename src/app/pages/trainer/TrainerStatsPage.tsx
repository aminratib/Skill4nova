import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../../contexts/AuthContext";
import {
  BarChart3, Users, TrendingUp, Award, Clock, BookOpen,
  CheckCircle2, Star, Target, RefreshCw, ArrowUpRight,
  ArrowDownRight, Minus, Brain, ChevronDown
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell, RadarChart,
  PolarGrid, PolarAngleAxis, Radar, Legend
} from "recharts";

const API_BASE = "http://localhost:5000/api";

interface TrainerStats {
  total_courses: number;
  published_courses: number;
  total_enrolled: number;
  avg_completion: number;
  avg_score: number;
  total_hours_delivered: number;
  courses_performance: {
    course_id: number;
    title: string;
    enrolled: number;
    completion_rate: number;
    avg_score: number;
    status: string;
  }[];
  monthly_enrollments: { month: string; count: number }[];
  skill_coverage: { skill_name: string; count: number }[];
  score_distribution: { range: string; count: number }[];
  completion_trend: { month: string; rate: number }[];
}

const COLORS = ["#6366f1", "#8b5cf6", "#06b6d4", "#10b981", "#f59e0b", "#ef4444"];

const CT = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-xl text-xs min-w-[130px]">
      {label && <p className="font-semibold text-slate-700 dark:text-slate-200 mb-2 border-b border-slate-100 dark:border-slate-700 pb-1.5">{label}</p>}
      {payload.map((p: any, i: number) => (
        <div key={i} className="flex items-center justify-between gap-4 py-0.5">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
            <span className="text-slate-500">{p.name}</span>
          </div>
          <span className="font-bold text-slate-800 dark:text-white">{p.value}</span>
        </div>
      ))}
    </div>
  );
};

function KpiCard({ label, value, sub, icon: Icon, trend, color = "indigo" }:
  { label: string; value: string | number; sub?: string; icon: any; trend?: number; color?: string }) {
  return (
    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
      <div className="flex items-start justify-between mb-4">
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center bg-${color}-50 dark:bg-${color}-900/20`}>
          <Icon className={`w-6 h-6 text-${color}-600 dark:text-${color}-400`} />
        </div>
        {trend !== undefined && (
          <div className={`flex items-center gap-1 text-xs font-semibold ${trend > 0 ? "text-emerald-600" : trend < 0 ? "text-red-500" : "text-slate-400"}`}>
            {trend > 0 ? <ArrowUpRight className="w-3.5 h-3.5" /> : trend < 0 ? <ArrowDownRight className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
            {Math.abs(trend)}%
          </div>
        )}
      </div>
      <p className="text-2xl font-bold text-slate-900 dark:text-white mb-0.5">{value}</p>
      <p className="text-sm font-medium text-slate-600 dark:text-slate-300">{label}</p>
      {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
    </div>
  );
}

export default function TrainerStatsPage() {
  const { token } = useAuth();
  const [stats, setStats] = useState<TrainerStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<"3m" | "6m" | "12m">("6m");

  const fetchStats = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/trainer/stats?period=${period}`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setStats(data);
    } catch { setStats(null); }
    finally { setLoading(false); }
  }, [token, period]);

  useEffect(() => { fetchStats(); }, [fetchStats]);

  if (loading) return (
    <div className="flex items-center justify-center min-h-[500px]">
      <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  // Placeholder data for UI when no API yet
  const mockStats: TrainerStats = stats ?? {
    total_courses: 8, published_courses: 5, total_enrolled: 142,
    avg_completion: 73, avg_score: 81, total_hours_delivered: 320,
    courses_performance: [
      { course_id: 1, title: "Cybersécurité Niveau 1", enrolled: 45, completion_rate: 88, avg_score: 84, status: "published" },
      { course_id: 2, title: "Excel Avancé", enrolled: 32, completion_rate: 91, avg_score: 79, status: "published" },
      { course_id: 3, title: "Communication managériale", enrolled: 28, completion_rate: 65, avg_score: 72, status: "published" },
      { course_id: 4, title: "RGPD & Protection données", enrolled: 37, completion_rate: 78, avg_score: 88, status: "published" },
    ],
    monthly_enrollments: [
      { month: "Nov", count: 18 }, { month: "Déc", count: 12 }, { month: "Jan", count: 24 },
      { month: "Fév", count: 31 }, { month: "Mar", count: 28 }, { month: "Avr", count: 29 },
    ],
    skill_coverage: [
      { skill_name: "Cybersécurité", count: 2 }, { skill_name: "Bureautique", count: 3 },
      { skill_name: "Management", count: 1 }, { skill_name: "RGPD", count: 2 },
    ],
    score_distribution: [
      { range: "0-20%", count: 3 }, { range: "21-40%", count: 8 }, { range: "41-60%", count: 19 },
      { range: "61-80%", count: 54 }, { range: "81-100%", count: 58 },
    ],
    completion_trend: [
      { month: "Nov", rate: 64 }, { month: "Déc", rate: 68 }, { month: "Jan", rate: 71 },
      { month: "Fév", rate: 69 }, { month: "Mar", rate: 74 }, { month: "Avr", rate: 73 },
    ],
  };

  const radarData = mockStats.courses_performance.map(c => ({
    course: c.title.length > 16 ? c.title.slice(0, 15) + "…" : c.title,
    Complétion: c.completion_rate,
    Score: c.avg_score,
  }));

  return (
    <div className="p-4 lg:p-6 space-y-5 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-indigo-600" /> Tableau de bord analytique
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">Performance de vos formations</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex gap-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-1">
            {(["3m", "6m", "12m"] as const).map(p => (
              <button key={p} onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${period === p ? "bg-indigo-600 text-white" : "text-slate-500 hover:text-slate-700"}`}>
                {p === "3m" ? "3 mois" : p === "6m" ? "6 mois" : "12 mois"}
              </button>
            ))}
          </div>
          <button onClick={fetchStats} className="p-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-slate-400 hover:text-indigo-600 transition-colors">
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        <KpiCard label="Formations" value={mockStats.total_courses} sub={`${mockStats.published_courses} publiées`} icon={BookOpen} color="indigo" trend={12} />
        <KpiCard label="Apprenants" value={mockStats.total_enrolled} icon={Users} color="blue" trend={8} />
        <KpiCard label="Complétion moy." value={`${mockStats.avg_completion}%`} icon={CheckCircle2} color="emerald" trend={5} />
        <KpiCard label="Score moyen" value={`${mockStats.avg_score}/100`} icon={Award} color="amber" trend={-2} />
        <KpiCard label="Heures livrées" value={mockStats.total_hours_delivered} icon={Clock} color="violet" />
        <KpiCard label="Compétences" value={mockStats.skill_coverage.length} sub="types couverts" icon={Target} color="rose" />
      </div>

      {/* Charts row 1 */}
      <div className="grid lg:grid-cols-2 gap-5">
        {/* Enrollments over time */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
          <h3 className="font-bold text-slate-900 dark:text-white text-sm mb-1">Inscriptions par mois</h3>
          <p className="text-xs text-slate-400 mb-4">Évolution du nombre d'apprenants inscrits</p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={mockStats.monthly_enrollments} barSize={28}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" className="dark:stroke-slate-700" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
              <Tooltip content={<CT />} cursor={{ fill: "rgba(99,102,241,0.05)" }} />
              <Bar dataKey="count" name="Inscriptions" fill="#6366f1" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Completion trend */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
          <h3 className="font-bold text-slate-900 dark:text-white text-sm mb-1">Taux de complétion</h3>
          <p className="text-xs text-slate-400 mb-4">Évolution mensuelle en %</p>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={mockStats.completion_trend}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" className="dark:stroke-slate-700" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
              <YAxis domain={[50, 100]} tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} tickFormatter={v => `${v}%`} />
              <Tooltip content={<CT />} />
              <Line type="monotone" dataKey="rate" name="Complétion %" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4, fill: "#10b981" }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Charts row 2 */}
      <div className="grid lg:grid-cols-3 gap-5">
        {/* Score distribution */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
          <h3 className="font-bold text-slate-900 dark:text-white text-sm mb-1">Distribution des scores</h3>
          <p className="text-xs text-slate-400 mb-4">Répartition des apprenants par score</p>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={mockStats.score_distribution} barSize={24}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" className="dark:stroke-slate-700" />
              <XAxis dataKey="range" tick={{ fontSize: 9, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
              <Tooltip content={<CT />} cursor={{ fill: "rgba(99,102,241,0.05)" }} />
              <Bar dataKey="count" name="Apprenants" radius={[4, 4, 0, 0]}>
                {mockStats.score_distribution.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Skill coverage */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
          <h3 className="font-bold text-slate-900 dark:text-white text-sm mb-1">Compétences couvertes</h3>
          <p className="text-xs text-slate-400 mb-4">Formations par domaine de compétence</p>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={mockStats.skill_coverage} dataKey="count" nameKey="skill_name" cx="50%" cy="50%" outerRadius={75} strokeWidth={2}>
                {mockStats.skill_coverage.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CT />} />
              <Legend formatter={(v) => <span className="text-xs text-slate-600 dark:text-slate-300">{v}</span>} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Radar per course */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
          <h3 className="font-bold text-slate-900 dark:text-white text-sm mb-1">Profil par formation</h3>
          <p className="text-xs text-slate-400 mb-4">Complétion vs Score moyen</p>
          <ResponsiveContainer width="100%" height={200}>
            <RadarChart data={radarData}>
              <PolarGrid stroke="#e2e8f0" className="dark:stroke-slate-700" />
              <PolarAngleAxis dataKey="course" tick={{ fontSize: 9, fill: "#64748b" }} />
              <Radar name="Complétion %" dataKey="Complétion" stroke="#6366f1" fill="#6366f1" fillOpacity={0.3} strokeWidth={2} />
              <Radar name="Score %" dataKey="Score" stroke="#10b981" fill="#10b981" fillOpacity={0.2} strokeWidth={1.5} />
              <Tooltip content={<CT />} />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Courses performance table */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="flex items-center gap-2 px-5 py-4 border-b border-slate-100 dark:border-slate-700">
          <TrendingUp className="w-4 h-4 text-indigo-500" />
          <h3 className="font-bold text-slate-900 dark:text-white text-sm">Performance par formation</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60">
                {["Formation", "Inscrits", "Complétion", "Score moy.", "Statut"].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {mockStats.courses_performance.map(c => (
                <tr key={c.course_id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors">
                  <td className="px-4 py-3 font-medium text-slate-800 dark:text-white">{c.title}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                    <div className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      {c.enrolled}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden w-20">
                        <div className="h-full rounded-full" style={{ width: `${c.completion_rate}%`, backgroundColor: c.completion_rate >= 80 ? "#10b981" : c.completion_rate >= 60 ? "#f59e0b" : "#ef4444" }} />
                      </div>
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 w-10">{c.completion_rate}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-bold ${c.avg_score >= 80 ? "text-emerald-600 dark:text-emerald-400" : c.avg_score >= 60 ? "text-amber-600 dark:text-amber-400" : "text-red-600 dark:text-red-400"}`}>
                      {c.avg_score}/100
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-[10px] font-semibold px-2.5 py-1 rounded-full ${c.status === "published" ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400" : "bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400"}`}>
                      {c.status === "published" ? "Publiée" : "Brouillon"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}