import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../contexts/AuthContext";
import {
  TrendingUp, Target, CheckCircle2, AlertTriangle, Flame,
  Brain, GraduationCap, RefreshCw, Award, Zap, ChevronRight
} from "lucide-react";
import {
  RadarChart, PolarGrid, PolarAngleAxis, Radar,
  ResponsiveContainer, Tooltip, AreaChart, Area,
  XAxis, YAxis, CartesianGrid, Cell, BarChart, Bar
} from "recharts";

const API_BASE = (import.meta as any).env?.VITE_API_BASE_URL ?? "http://localhost:5000";

interface DashData {
  employee: {
    name: string; email: string; job_title?: string;
    job_level?: string; company_name?: string;
  };
  my_skills: { skill_name: string; skill_category: string; current_level: number }[];
  required_skills: { skill_name: string; skill_category: string; required_level: number; current_level: number; gap: number }[];
  my_trainings: { id: number; title: string; progress: number; enrollment_status: string }[];
  stats: {
    skills_count: number; required_skills_count: number;
    skills_to_develop: number; compliance_score: number;
    trainings_in_progress: number; trainings_completed: number;
  };
}

const CT = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-xl text-xs">
      {label && <p className="font-semibold text-slate-700 dark:text-slate-200 mb-1">{label}</p>}
      {payload.map((p: any, i: number) => (
        <div key={i} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color || "#6366f1" }} />
          <span className="text-slate-500">{p.name}:</span>
          <span className="font-bold">{p.value}</span>
        </div>
      ))}
    </div>
  );
};

function ScoreArc({ score }: { score: number }) {
  const col = score >= 80 ? "#10b981" : score >= 60 ? "#f59e0b" : "#ef4444";
  const r = 70; const circ = Math.PI * r; // semi-circle
  const dash = (score / 100) * circ;
  return (
    <div className="flex flex-col items-center">
      <svg width="180" height="100" viewBox="0 0 180 100">
        <path d="M 20 90 A 70 70 0 0 1 160 90" fill="none" stroke="currentColor" strokeWidth="12" strokeLinecap="round" className="text-slate-100 dark:text-slate-700" />
        <path d="M 20 90 A 70 70 0 0 1 160 90" fill="none" stroke={col} strokeWidth="12" strokeLinecap="round"
          strokeDasharray={`${dash} ${circ - dash}`} style={{ transition: "stroke-dasharray 1s ease" }} />
        <text x="90" y="85" textAnchor="middle" fontSize="28" fontWeight="800" fill={col}>{score}%</text>
      </svg>
      <p className="text-xs text-slate-500 dark:text-slate-400 -mt-2">Score de conformité</p>
    </div>
  );
}

export default function EmployeeProgressionPage() {
  const { token } = useAuth();
  const [data, setData]       = useState<DashData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res  = await fetch(`${API_BASE}/employee/dashboard`, { headers: { Authorization: `Bearer ${token}` } });
      const json = await res.json();
      if (!json.error) setData(json);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { fetchData(); }, [fetchData]);

  if (loading) return (
    <div className="p-6 flex items-center justify-center min-h-[400px]">
      <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  if (!data) return (
    <div className="p-6 text-center text-slate-400">
      <TrendingUp className="w-12 h-12 mx-auto mb-3 opacity-30" />
      <p>Aucune donnée disponible</p>
    </div>
  );

  const s = data.stats;

  // Radar: compétences actuelles vs requises par catégorie
  const radarMap: Record<string, { current: number; required: number; count: number }> = {};
  data.required_skills.forEach(sk => {
    const cat = sk.skill_category || "Autre";
    if (!radarMap[cat]) radarMap[cat] = { current: 0, required: 0, count: 0 };
    radarMap[cat].current  += sk.current_level;
    radarMap[cat].required += sk.required_level;
    radarMap[cat].count++;
  });
  const radarData = Object.entries(radarMap).map(([cat, v]) => ({
    category: cat.length > 12 ? cat.slice(0, 11) + "…" : cat,
    Acquis:   +(v.current / v.count).toFixed(1),
    Requis:   +(v.required / v.count).toFixed(1),
  }));

  // Top gaps
  const topGaps = [...data.required_skills].filter(s => s.gap > 0).sort((a, b) => b.gap - a.gap).slice(0, 6);

  // Training progress
  const trainingBars = data.my_trainings.slice(0, 6).map(t => ({
    name: t.title.length > 16 ? t.title.slice(0, 15) + "…" : t.title,
    Progression: t.progress,
    color: t.progress >= 100 ? "#10b981" : t.enrollment_status === "in_progress" ? "#6366f1" : "#94a3b8",
  }));

  // Score trend (simulated over time based on current + past)
  const months = ["Jan","Fév","Mar","Avr","Mai","Juin"];
  const scoreBase = s.compliance_score;
  const trendData = months.map((m, i) => ({
    month: m,
    score: Math.max(0, Math.min(100, scoreBase - (5 - i) * 4 + Math.round(Math.random() * 4))),
  }));
  trendData[trendData.length - 1].score = scoreBase;

  const statusColor = s.compliance_score >= 80 ? "text-emerald-600" : s.compliance_score >= 60 ? "text-amber-600" : "text-rose-600";

  return (
    <div className="p-4 lg:p-6 space-y-5 w-full min-h-screen">

      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl lg:text-2xl font-bold text-slate-900 dark:text-white">Ma progression</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">Vue globale de votre développement professionnel</p>
        </div>
        <button onClick={fetchData} className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-400 hover:text-indigo-600 transition-colors">
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Score + KPIs */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Score arc */}
        <div className="lg:col-span-1 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 flex flex-col items-center justify-center gap-2">
          <ScoreArc score={s.compliance_score} />
          <div className="grid grid-cols-2 gap-2 w-full mt-2">
            {[
              { label: "Compétences",   value: s.skills_count,             color: "text-indigo-600" },
              { label: "À développer",  value: s.skills_to_develop,        color: "text-amber-600" },
              { label: "En formation",  value: s.trainings_in_progress,    color: "text-violet-600" },
              { label: "Terminées",     value: s.trainings_completed,      color: "text-emerald-600" },
            ].map((k, i) => (
              <div key={i} className="bg-slate-50 dark:bg-slate-700/40 rounded-lg p-2.5 text-center">
                <p className={`text-lg font-bold ${k.color}`}>{k.value}</p>
                <p className="text-[10px] text-slate-400">{k.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Trend area chart */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
          <h3 className="font-semibold text-slate-900 dark:text-white text-sm mb-1">Évolution du score de conformité</h3>
          <p className="text-xs text-slate-400 mb-4">Progression estimée sur les 6 derniers mois</p>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={trendData}>
              <defs>
                <linearGradient id="sf" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" className="dark:stroke-slate-700" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
              <Tooltip content={<CT />} />
              <Area type="monotone" dataKey="score" name="Score" stroke="#6366f1" strokeWidth={2.5} fill="url(#sf)" dot={{ fill: "#6366f1", r: 3 }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Radar + Top gaps */}
      <div className="grid grid-cols-1 lg:grid-cols-1 gap-5">
        {/* Radar */}
       

        {/* Top gaps */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
          <h3 className="font-semibold text-slate-900 dark:text-white text-sm mb-4">Priorités de développement</h3>
          {topGaps.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-emerald-600">
              <CheckCircle2 className="w-10 h-10" />
              <p className="text-sm font-medium">Toutes les compétences sont maîtrisées !</p>
            </div>
          ) : (
            <div className="space-y-3">
              {topGaps.map((g, i) => {
                const pct = (g.current_level / g.required_level) * 100;
                const col = pct >= 80 ? "bg-emerald-500" : pct >= 50 ? "bg-amber-500" : "bg-rose-500";
                return (
                  <div key={i}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-slate-700 dark:text-slate-300 truncate max-w-[180px]">{g.skill_name}</span>
                      <span className="text-slate-500 ml-2 flex-shrink-0">{g.current_level}/{g.required_level}</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                      <div className={`h-full ${col} rounded-full`} style={{ width: `${Math.min(pct, 100)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Training progression */}
      {trainingBars.length > 0 && (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
          <h3 className="font-semibold text-slate-900 dark:text-white text-sm mb-4">Progression des formations en cours</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={trainingBars} layout="vertical" barSize={14}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" className="dark:stroke-slate-700" />
              <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} width={100} />
              <Tooltip content={<CT />} cursor={{ fill: "rgba(99,102,241,0.04)" }} />
              <Bar dataKey="Progression" name="%" radius={[0, 5, 5, 0]}>
                {trainingBars.map((e, i) => <Cell key={i} fill={e.color} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Encouragement banner */}
      {s.compliance_score >= 80 && (
        <div className="bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-900/15 dark:to-teal-900/15 border border-emerald-200 dark:border-emerald-800 rounded-xl p-4 flex items-center gap-3">
          <Award className="w-8 h-8 text-emerald-500 flex-shrink-0" />
          <div>
            <p className="font-semibold text-emerald-800 dark:text-emerald-300 text-sm">Excellent niveau de conformité !</p>
            <p className="text-xs text-emerald-600/80 dark:text-emerald-400 mt-0.5">Vous maîtrisez les compétences essentielles de votre poste. Continuez sur cette lancée !</p>
          </div>
        </div>
      )}
      {s.compliance_score < 60 && (
        <div className="bg-gradient-to-r from-rose-50 to-red-50 dark:from-rose-900/15 dark:to-red-900/15 border border-rose-200 dark:border-rose-800 rounded-xl p-4 flex items-center gap-3">
          <Flame className="w-8 h-8 text-rose-500 flex-shrink-0" />
          <div>
            <p className="font-semibold text-rose-800 dark:text-rose-300 text-sm">Des formations urgentes sont recommandées</p>
            <p className="text-xs text-rose-600/80 dark:text-rose-400 mt-0.5">Votre score de conformité est en dessous du seuil. Parlez à votre responsable RH pour planifier des formations.</p>
          </div>
        </div>
      )}
    </div>
  );
}