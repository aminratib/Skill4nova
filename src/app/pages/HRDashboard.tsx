import { useMemo, useState, useEffect } from "react";
import { Link } from "react-router";
import { useAuth } from "../contexts/AuthContext";
import { 
  Users, TrendingUp, BookOpen, ArrowUpRight, ArrowDownRight, 
  MoreVertical, Target, AlertCircle, CheckCircle, Clock, Calendar, 
  Zap, Download, FileSpreadsheet, Bell, Briefcase, Award, 
  AlertTriangle, BarChart3, PieChart as PieChartIcon, TrendingDown
} from "lucide-react";
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, 
  ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell, 
  Legend, AreaChart, Area, RadialBarChart, RadialBar 
} from "recharts";

const PERIODS = ["7j", "30j", "90j", "12m"] as const;

// Types pour les données API
interface DashboardStats {
  total_employees: number;
  total_jobs: number;
  total_skills: number;
  employees_with_job: number;
  in_progress: number;
  completed: number;
  total_trainings: number;
  completion_rate: number;
  gaps: number;
  global_compliance: number;
  employees_with_gaps: number;
  employees_compliant: number;
}

interface ApiResponse {
  stats: DashboardStats;
  skills_gap_data: any[];
  skill_distribution: { name: string; value: number; color: string }[];
  training_progress: any[];
  jobs_distribution: any[];
  critical_skills: any[];
  critical_employees: any[];
  recent_requests: any[];
  category_stats: any[];
  gaps_by_level: any[];
}

export default function HRDashboard() {
  const { token } = useAuth();
  const [apiData, setApiData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>("30j");

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    fetch("http://localhost:5000/hr/dashboard-stats", {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(r => r.json())
      .then(d => {
        if (!d.error) setApiData(d);
      })
      .catch(e => console.error(e))
      .finally(() => setLoading(false));
  }, [token]);

  // Statistiques principales
  const stats = useMemo(() => {
    if (!apiData?.stats) return [];
    const { stats: s } = apiData;
    return [
      { 
        label: "Total Employés", 
        value: s.total_employees.toString(), 
        change: "+12%", 
        trend: "up", 
        icon: Users, 
        color: "indigo",
        subtext: `${s.employees_with_job} avec poste`
      },
      { 
        label: "Postes définis", 
        value: s.total_jobs.toString(), 
        change: "+3", 
        trend: "up", 
        icon: Briefcase, 
        color: "violet",
        subtext: `${apiData.category_stats?.length || 0} catégories`
      },
      { 
        label: "Taux de conformité", 
        value: `${s.global_compliance}%`, 
        change: s.global_compliance >= 70 ? "+5%" : "-3%", 
        trend: s.global_compliance >= 70 ? "up" : "down", 
        icon: TrendingUp, 
        color: s.global_compliance >= 70 ? "emerald" : "amber",
        subtext: `${s.employees_compliant} conformes / ${s.employees_with_gaps} avec écarts`
      },
      { 
        label: "Écarts critiques", 
        value: s.gaps.toString(), 
        change: s.gaps > 10 ? "+5" : "-2", 
        trend: s.gaps > 10 ? "up" : "down", 
        icon: Target, 
        color: s.gaps > 10 ? "red" : "amber",
        subtext: "Employés < 50% de conformité"
      },
    ];
  }, [apiData]);

  // Couleurs pour les graphiques
  const COLORS = {
    expert: "#10b981",
    avance: "#3b82f6",
    intermediaire: "#8b5cf6",
    debutant: "#f59e0b",
    novice: "#ef4444",
  };

  // Formatage des alertes basées sur les données réelles
  const criticalAlerts = useMemo(() => {
    if (!apiData) return [];
    const alerts = [];
    const { stats: s } = apiData;
    
    if (s.gaps > 0) {
      alerts.push({
        id: 1,
        title: `${s.gaps} employé(s) avec écarts critiques`,
        detail: "Score de conformité inférieur à 50% - Action immédiate requise",
        priority: "high" as const,
      });
    }
    
    if (s.in_progress > 0) {
      alerts.push({
        id: 2,
        title: `${s.in_progress} formation(s) en cours`,
        detail: "Suivi de l'avancement des employés",
        priority: "medium" as const,
      });
    }
    
    if (s.global_compliance < 60) {
      alerts.push({
        id: 3,
        title: "Taux de conformité faible",
        detail: `Seulement ${s.global_compliance}% de conformité globale`,
        priority: "high" as const,
      });
    } else {
      alerts.push({
        id: 4,
        title: "Dashboard à jour",
        detail: `${s.total_skills} compétences dans le référentiel`,
        priority: "low" as const,
      });
    }
    
    return alerts;
  }, [apiData]);

  // Actions rapides
  const quickActions = [
    { label: "Analyser les écarts", to: "/hr/ecarts", icon: Target },
    { label: "Gérer les postes", to: "/hr/postes", icon: Briefcase },
    { label: "Voir les compétences", to: "/hr/competences", icon: Award },
    { label: "Demandes de formation", to: "/hr/demandes", icon: FileSpreadsheet },
  ];

  // Données pour le graphique des écarts par département
  const skillsGapData = apiData?.skills_gap_data || [];
  
  // Données pour la progression des formations
  const trainingProgressData = apiData?.training_progress || [];
  
  // Distribution des compétences
  const skillDistribution = apiData?.skill_distribution || [];
  
  // Employés critiques
  const criticalEmployees = apiData?.critical_employees || [];
  
  // Compétences critiques
  const criticalSkills = apiData?.critical_skills || [];

  // Statistiques par niveau de poste
  const gapsByLevel = apiData?.gaps_by_level || [];

  const handleExportCsv = () => {
    if (!apiData?.recent_requests) return;
    const rows = [
      ["Employé", "Poste", "Compétence", "Statut", "Date"],
      ...apiData.recent_requests.map((r: any) => [
        r.employee, r.department, r.skill, r.status, r.date
      ]),
    ];
    const csv = rows.map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dashboard-rh-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300 text-xs rounded-full">
            <Clock className="w-3 h-3" /> En attente
          </span>
        );
      case "approved":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 text-xs rounded-full">
            <CheckCircle className="w-3 h-3" /> Approuvé
          </span>
        );
      case "in_progress":
      case "IN_PROGRESS":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 text-xs rounded-full">
            <TrendingUp className="w-3 h-3" /> En cours
          </span>
        );
      case "completed":
      case "COMPLETED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 text-xs rounded-full">
            <CheckCircle className="w-3 h-3" /> Terminé
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 text-slate-600 text-xs rounded-full">
            {status}
          </span>
        );
    }
  };

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <div className="relative w-16 h-16 mx-auto">
            <div className="absolute inset-0 rounded-full border-2 border-indigo-100 dark:border-indigo-900" />
            <div className="absolute inset-0 rounded-full border-2 border-t-indigo-600 animate-spin" />
            <BarChart3 className="absolute inset-0 m-auto w-6 h-6 text-indigo-600" />
          </div>
          <p className="text-slate-500">Chargement des statistiques...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-6 space-y-4 lg:space-y-6 bg-slate-50 dark:bg-slate-900 min-h-screen">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl lg:text-2xl font-bold text-slate-900 dark:text-white">
            Tableau de bord RH
          </h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1 text-sm">
            Vue d'ensemble des compétences, postes et formations
          </p>
        </div>
        <div className="flex gap-3 flex-wrap items-center">
          <div className="flex rounded-lg border border-slate-200 dark:border-slate-600 p-0.5 bg-white dark:bg-slate-800">
            {PERIODS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  period === p
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors text-sm"
          >
            <Download className="w-4 h-4" /> Export
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          const colorMap: Record<string, string> = {
            indigo: "indigo",
            violet: "violet", 
            emerald: "emerald",
            amber: "amber",
            red: "red",
          };
          const color = colorMap[stat.color] || "indigo";
          
          return (
            <div
              key={index}
              className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-5 hover:shadow-md transition-all"
            >
              <div className="flex items-start justify-between mb-3">
                <div className={`w-11 h-11 rounded-xl bg-${color}-50 dark:bg-${color}-900/20 flex items-center justify-center`}>
                  <Icon className={`w-5 h-5 text-${color}-600 dark:text-${color}-400`} />
                </div>
                <div className={`flex items-center gap-1 text-xs font-medium ${
                  stat.trend === "up" ? "text-emerald-600" : "text-red-600"
                }`}>
                  {stat.trend === "up" ? (
                    <ArrowUpRight className="w-3 h-3" />
                  ) : (
                    <ArrowDownRight className="w-3 h-3" />
                  )}
                  {stat.change}
                </div>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400">{stat.label}</p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {stat.value}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{stat.subtext}</p>
            </div>
          );
        })}
      </div>

      {/* Second Row: Quick Actions + Alerts + Compliance Gauge */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Quick Actions */}
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Zap className="w-5 h-5 text-amber-500" />
            <h3 className="font-semibold text-slate-900 dark:text-white">Actions rapides</h3>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {quickActions.map((a) => {
              const Icon = a.icon;
              return (
                <Link
                  key={a.label}
                  to={a.to}
                  className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-600 hover:border-indigo-300 dark:hover:border-indigo-600 hover:bg-indigo-50/50 transition-colors text-sm"
                >
                  <Icon className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span className="font-medium text-slate-700 dark:text-slate-200">{a.label}</span>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Alerts */}
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-5">
          <div className="flex items-center gap-2 mb-4">
            <AlertCircle className="w-5 h-5 text-red-500" />
            <h3 className="font-semibold text-slate-900 dark:text-white">Alertes & priorités</h3>
          </div>
          <ul className="space-y-3">
            {criticalAlerts.map((alert) => (
              <li
                key={alert.id}
                className={`rounded-lg p-3 border ${
                  alert.priority === "high"
                    ? "border-red-200 bg-red-50/80 dark:border-red-900/50 dark:bg-red-950/20"
                    : alert.priority === "medium"
                    ? "border-amber-200 bg-amber-50/80 dark:border-amber-900/50 dark:bg-amber-950/20"
                    : "border-slate-200 bg-slate-50 dark:border-slate-600 dark:bg-slate-700/40"
                }`}
              >
                <p className="text-sm font-medium text-slate-900 dark:text-white">{alert.title}</p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{alert.detail}</p>
              </li>
            ))}
          </ul>
        </div>

        {/* Compliance Gauge */}
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-5">
          <h3 className="font-semibold text-slate-900 dark:text-white mb-4">Taux de conformité global</h3>
          <div className="flex items-center justify-center">
            <div className="relative">
              <RadialBarChart
                width={200}
                height={200}
                innerRadius="70%"
                outerRadius="100%"
                data={[{ name: "compliance", value: apiData?.stats.global_compliance || 0 }]}
                startAngle={180}
                endAngle={0}
              >
                <RadialBar
                  background={{ fill: '#e2e8f0' }}
                  dataKey="value"
                  cornerRadius={10}
                  fill={
                    (apiData?.stats.global_compliance || 0) >= 70 
                      ? "#10b981" 
                      : (apiData?.stats.global_compliance || 0) >= 50 
                      ? "#f59e0b" 
                      : "#ef4444"
                  }
                />
              </RadialBarChart>
              <div className="absolute inset-0 flex items-end justify-center pb-8">
                <div className="text-center">
                  <span className="text-3xl font-bold text-slate-900 dark:text-white">
                    {apiData?.stats.global_compliance || 0}%
                  </span>
                </div>
              </div>
            </div>
          </div>
          <div className="flex justify-center gap-4 mt-4 text-xs">
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
              <span className="text-slate-600">{apiData?.stats.employees_compliant || 0} conformes</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full bg-red-500"></div>
              <span className="text-slate-600">{apiData?.stats.employees_with_gaps || 0} écarts</span>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Row 1: Skills Gap + Training Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Skills Gap by Department */}
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Conformité par département
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Conformité moyenne par catégorie de poste
              </p>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={skillsGapData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:stroke-slate-700" />
              <XAxis type="number" domain={[0, 100]} stroke="#64748b" fontSize={11} />
              <YAxis dataKey="department" type="category" stroke="#64748b" fontSize={11} width={100} />
              <Tooltip 
                contentStyle={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "8px" }}
                formatter={(value: number) => [`${value}%`, "Conformité"]}
              />
              <Bar 
                dataKey="avg_compliance" 
                fill="#6366f1" 
                radius={[0, 8, 8, 0]}
                name="Conformité"
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Training Progress */}
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Progression des formations
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                6 derniers mois
              </p>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={trainingProgressData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:stroke-slate-700" />
              <XAxis dataKey="month" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} />
              <Tooltip contentStyle={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "8px" }} />
              <Legend />
              <Line type="monotone" dataKey="completed" stroke="#10b981" strokeWidth={2} name="Terminées" dot={{ fill: "#10b981" }} />
              <Line type="monotone" dataKey="inProgress" stroke="#8b5cf6" strokeWidth={2} name="En cours" dot={{ fill: "#8b5cf6" }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Charts Row 2: Skill Distribution + Critical Skills */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Skill Distribution Pie */}
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-5">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
            Distribution des niveaux
          </h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie
                data={skillDistribution}
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={80}
                paddingAngle={2}
                dataKey="value"
                nameKey="name"
              >
                {skillDistribution.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
          <div className="grid grid-cols-2 gap-2 mt-2">
            {skillDistribution.map((item, index) => (
              <div key={index} className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                <div className="min-w-0">
                  <p className="text-xs text-slate-600 dark:text-slate-400 truncate">{item.name}</p>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{item.value}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Critical Skills */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-5">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Compétences les plus critiques
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700">
                  <th className="text-left py-2 px-3 text-xs font-semibold text-slate-500">Compétence</th>
                  <th className="text-left py-2 px-3 text-xs font-semibold text-slate-500">Catégorie</th>
                  <th className="text-center py-2 px-3 text-xs font-semibold text-slate-500">Employés affectés</th>
                  <th className="text-center py-2 px-3 text-xs font-semibold text-slate-500">Écarts critiques</th>
                </tr>
              </thead>
              <tbody>
                {criticalSkills.slice(0, 5).map((skill, idx) => (
                  <tr key={idx} className="border-b border-slate-100 dark:border-slate-700/50">
                    <td className="py-2 px-3 font-medium text-slate-800 dark:text-slate-200">{skill.skill_name}</td>
                    <td className="py-2 px-3 text-slate-600 dark:text-slate-400">{skill.skill_category}</td>
                    <td className="py-2 px-3 text-center">
                      <span className="px-2 py-1 bg-slate-100 dark:bg-slate-700 rounded text-xs">{skill.employees_affected}</span>
                    </td>
                    <td className="py-2 px-3 text-center">
                      <span className="px-2 py-1 bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 rounded text-xs font-medium">
                        {skill.critical_gaps}
                      </span>
                    </td>
                  </tr>
                ))}
                {criticalSkills.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-4 text-center text-slate-500">
                      Aucune compétence critique détectée
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Requests */}
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Demandes récentes
          </h3>
          <Link to="/hr/demandes" className="text-indigo-600 dark:text-indigo-400 text-sm font-medium hover:underline">
            Voir tout
          </Link>
        </div>
        <div className="space-y-3">
          {apiData?.recent_requests?.length > 0 ? (
            apiData.recent_requests.slice(0, 5).map((request: any) => (
              <div
                key={request.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-slate-50 dark:bg-slate-700/50 rounded-lg"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-400 to-violet-500 flex items-center justify-center text-white font-bold text-sm">
                    {request.employee?.charAt(0) || "?"}
                  </div>
                  <div>
                    <p className="font-medium text-slate-900 dark:text-white">{request.employee}</p>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      {request.department} • {request.skill}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-500">
                    {request.date ? new Date(request.date).toLocaleDateString("fr-FR", { day: "2-digit", month: "short" }) : "-"}
                  </span>
                  {getStatusBadge(request.status)}
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-8 text-slate-500">
              <FileSpreadsheet className="w-12 h-12 mx-auto mb-2 opacity-50" />
              <p>Aucune demande récente</p>
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <p>Dernière mise à jour: {new Date().toLocaleDateString("fr-FR", { year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })}</p>
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1">
            <Users className="w-3 h-3" /> {apiData?.stats.total_employees || 0} employés
          </span>
          <span className="flex items-center gap-1">
            <Briefcase className="w-3 h-3" /> {apiData?.stats.total_jobs || 0} postes
          </span>
          <span className="flex items-center gap-1">
            <Award className="w-3 h-3" /> {apiData?.stats.total_skills || 0} compétences
          </span>
        </div>
      </div>
    </div>
  );
}
