import { useMemo, useState, useEffect } from "react";
import { Link } from "react-router";
import { useAuth } from "../contexts/AuthContext";
import {
  ShoppingBag,
  CheckCircle,
  XCircle,
  Clock,
  Video,
  Users,
  TrendingUp,
  Plus,
  MoreVertical,
  Star,
  DollarSign,
  Filter,
  BarChart3,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

const statIconClass: Record<string, { wrap: string; icon: string }> = {
  indigo: {
    wrap: "bg-indigo-50 dark:bg-indigo-900/20",
    icon: "text-indigo-600 dark:text-indigo-400",
  },
  violet: {
    wrap: "bg-violet-50 dark:bg-violet-900/20",
    icon: "text-violet-600 dark:text-violet-400",
  },
  emerald: {
    wrap: "bg-emerald-50 dark:bg-emerald-900/20",
    icon: "text-emerald-600 dark:text-emerald-400",
  },
  amber: {
    wrap: "bg-amber-50 dark:bg-amber-900/20",
    icon: "text-amber-600 dark:text-amber-400",
  },
};

type RequestFilter = "all" | "new" | "pending";

export default function TrainerDashboard() {
  const { token } = useAuth();
  const [apiData, setApiData] = useState<any>(null);
  const [requestFilter, setRequestFilter] = useState<RequestFilter>("all");

  useEffect(() => {
    if (!token) return;
    fetch("http://localhost:5000/trainer/dashboard-stats", {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(d => { if (!d.error) setApiData(d); })
      .catch(e => console.error(e));
  }, [token]);

  const revenueTrend = [
    { month: "Jan", k: 8.2 },
    { month: "Fév", k: 9.1 },
    { month: "Mar", k: 10.4 },
    { month: "Avr", k: 9.8 },
    { month: "Mai", k: 11.2 },
    { month: "Juin", k: 12.0 },
  ];

  const pipelineStages = [
    { label: "Nouvelles", count: 8, pct: 100 },
    { label: "Proposition envoyée", count: 5, pct: 62 },
    { label: "En négociation", count: 3, pct: 38 },
    { label: "Signées / clos", count: 2, pct: 25 },
  ];

  const stats = [
    {
      label: "Demandes reçues",
      value: apiData ? apiData.stats.requests.toString() : "0",
      change: "+12",
      icon: ShoppingBag,
      color: "indigo" as const,
    },
    {
      label: "Cours actifs",
      value: apiData ? apiData.stats.courses.toString() : "0",
      change: "+3",
      icon: Video,
      color: "violet" as const,
    },
    {
      label: "Apprenants",
      value: apiData ? apiData.stats.students.toString() : "0",
      change: "+28",
      icon: Users,
      color: "emerald" as const,
    },
    {
      label: "Taux satisfaction",
      value: apiData ? apiData.stats.rating.toString() : "0.0",
      change: "+0.2",
      icon: Star,
      color: "amber" as const,
    },
  ];

  const trainingRequests = apiData ? apiData.training_requests : [];

  const myCourses = apiData ? apiData.my_courses : [];

  const recentStudents = [
    {
      name: "Sophie Laurent",
      course: "TypeScript Masterclass",
      progress: 85,
      lastActivity: "Il y a 1h",
      avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&h=100&fit=crop",
    },
    {
      name: "Jean Martin",
      course: "Node.js API Development",
      progress: 92,
      lastActivity: "Il y a 3h",
      avatar: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=100&h=100&fit=crop",
    },
    {
      name: "Pierre Dubois",
      course: "Software Architecture",
      progress: 67,
      lastActivity: "Hier",
      avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100&h=100&fit=crop",
    },
    {
      name: "Marie Leroux",
      course: "TypeScript Masterclass",
      progress: 43,
      lastActivity: "Il y a 2 jours",
      avatar: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=100&h=100&fit=crop",
    },
  ];

  const filteredTrainingRequests = useMemo(() => {
    if (requestFilter === "all") return trainingRequests;
    return trainingRequests.filter((r) => r.status === requestFilter);
  }, [requestFilter, trainingRequests]);

  const filterCounts = useMemo(() => {
    const all = trainingRequests.length;
    const neu = trainingRequests.filter((r) => r.status === "new").length;
    const pend = trainingRequests.filter((r) => r.status === "pending").length;
    return { all, neu, pend };
  }, [trainingRequests]);

  return (
    <div className="p-4 lg:p-6 space-y-4 lg:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl lg:text-2xl font-bold text-slate-900 dark:text-white">
            Tableau de bord Formateur
          </h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1 text-sm lg:text-base">
            Gérez vos cours et demandes de formation
          </p>
        </div>
        <Link
          to="/trainer/contenu"
          className="inline-flex px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-lg hover:from-indigo-700 hover:to-violet-700 transition-all items-center gap-2 text-sm shadow-sm hover:shadow-md"
        >
          <Plus className="w-5 h-5" />
          Créer un cours
        </Link>
      </div>

      {/* Advanced: revenus + pipeline */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6">
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-4 lg:p-6">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-white">Revenus cumulés (k€)</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">6 derniers mois — prévisionnel</p>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={revenueTrend}>
              <defs>
                <linearGradient id="trainerRev" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:stroke-slate-700" />
              <XAxis dataKey="month" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#fff",
                  border: "1px solid #e2e8f0",
                  borderRadius: "8px",
                }}
                wrapperClassName="dark:text-slate-900"
                formatter={(v: number) => [`${v} k€`, "Revenus"]}
              />
              <Area
                type="monotone"
                dataKey="k"
                stroke="#7c3aed"
                strokeWidth={2}
                fill="url(#trainerRev)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-4 lg:p-6">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-white">Pipeline des missions</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Conversion relative à l&apos;étape « Nouvelles »</p>
            </div>
          </div>
          <div className="space-y-4">
            {pipelineStages.map((stage) => (
              <div key={stage.label}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-slate-700 dark:text-slate-200">{stage.label}</span>
                  <span className="font-medium text-slate-900 dark:text-white">{stage.count}</span>
                </div>
                <div className="h-2.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all"
                    style={{ width: `${stage.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          const iconStyle = statIconClass[stat.color];
          return (
            <div
              key={index}
              className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-4 lg:p-6 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between mb-4">
                <div
                  className={`w-12 h-12 rounded-lg flex items-center justify-center ${iconStyle.wrap}`}
                >
                  <Icon className={`w-6 h-6 ${iconStyle.icon}`} />
                </div>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">{stat.label}</p>
              <div className="flex items-end justify-between">
                <h3 className="text-2xl lg:text-3xl font-bold text-slate-900 dark:text-white">
                  {stat.value}
                </h3>
                <span className="text-sm text-emerald-600 dark:text-emerald-400 font-medium">
                  +{stat.change}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Training Requests Marketplace */}
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-4 lg:p-6 hover:shadow-md transition-shadow">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-4">
          <div>
            <h3 className="text-base lg:text-lg font-semibold text-slate-900 dark:text-white">
              Marketplace - Demandes de formation
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Nouvelles opportunités de formation
            </p>
          </div>
          <div className="flex gap-2 flex-wrap items-center">
            <Filter className="w-4 h-4 text-slate-400 shrink-0 hidden sm:block" />
            {(
              [
                { id: "all" as const, label: "Toutes", count: filterCounts.all },
                { id: "new" as const, label: "Nouvelles", count: filterCounts.neu },
                { id: "pending" as const, label: "En attente", count: filterCounts.pend },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRequestFilter(tab.id)}
                className={`px-3 py-1.5 text-sm rounded-lg border transition-colors ${
                  requestFilter === tab.id
                    ? "bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/50"
                    : "bg-slate-50 dark:bg-slate-700/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700"
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-4">
          {filteredTrainingRequests.map((request) => (
            <div
              key={request.id}
              className="p-5 bg-slate-50 dark:bg-slate-700/40 rounded-lg border border-slate-200 dark:border-slate-600 hover:shadow-md transition-all"
            >
              <div className="flex items-start justify-between mb-3 gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-3 mb-2">
                    <h4 className="font-semibold text-slate-900 dark:text-white text-lg">
                      {request.title}
                    </h4>
                    <span
                      className={`px-2 py-1 text-xs rounded-full ${
                        request.status === "new"
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                          : "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"
                      }`}
                    >
                      {request.status === "new" ? "Nouveau" : "En attente"}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mb-3">
                    {request.description}
                  </p>
                  <div className="flex flex-wrap gap-2 mb-3">
                    {request.skills.map((skill, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 text-xs text-slate-700 dark:text-slate-300 rounded-md"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-sm text-slate-600 dark:text-slate-400">
                    <div className="flex items-center gap-1">
                      <Users className="w-4 h-4 shrink-0" />
                      <span>{request.employees} employés</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <DollarSign className="w-4 h-4 shrink-0" />
                      <span className="font-medium text-slate-900 dark:text-white">
                        {request.budget}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Clock className="w-4 h-4 shrink-0" />
                      <span>Avant le {request.deadline}</span>
                    </div>
                  </div>
                </div>
                <button className="text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 shrink-0">
                  <MoreVertical className="w-5 h-5" />
                </button>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-slate-200 dark:border-slate-600">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Entreprise:{" "}
                  <span className="font-medium text-slate-900 dark:text-white">{request.company}</span>
                </p>
                <div className="flex gap-2 flex-wrap">
                  <button className="px-4 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors flex items-center gap-2 text-sm">
                    <XCircle className="w-4 h-4" />
                    Refuser
                  </button>
                  <button className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-lg hover:from-indigo-700 hover:to-violet-700 transition-all flex items-center gap-2 text-sm shadow-sm">
                    <CheckCircle className="w-4 h-4" />
                    Accepter
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* My Courses & Recent Students */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6">
        {/* My Courses */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-4 lg:p-6 hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-base lg:text-lg font-semibold text-slate-900 dark:text-white">Mes cours</h3>
            <Link
              to="/trainer/cours"
              className="text-indigo-600 dark:text-indigo-400 text-sm font-medium hover:text-indigo-700 dark:hover:text-indigo-300"
            >
              Voir tout
            </Link>
          </div>
          <div className="space-y-4">
            {myCourses.map((course) => (
              <div
                key={course.id}
                className="p-4 bg-slate-50 dark:bg-slate-700/50 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700/80 transition-colors border border-transparent dark:border-slate-600/50"
              >
                <div className="flex items-start justify-between mb-3 gap-2">
                  <div className="flex-1 min-w-0">
                    <h4 className="font-semibold text-slate-900 dark:text-white mb-1">
                      {course.title}
                    </h4>
                    <div className="flex flex-wrap items-center gap-4 text-sm text-slate-600 dark:text-slate-400">
                      <div className="flex items-center gap-1">
                        <Users className="w-4 h-4" />
                        <span>{course.students} étudiants</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                        <span className="font-medium text-slate-900 dark:text-white">
                          {course.rating}
                        </span>
                        <span>({course.reviews})</span>
                      </div>
                      <span className="font-medium text-emerald-600 dark:text-emerald-400">
                        {course.revenue}
                      </span>
                    </div>
                  </div>
                  <button className="text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 shrink-0">
                    <MoreVertical className="w-5 h-5" />
                  </button>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400">
                    <span>Progression moyenne</span>
                    <span className="font-medium text-slate-900 dark:text-white">{course.progress}%</span>
                  </div>
                  <div className="h-2 bg-slate-200 dark:bg-slate-600 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-500 dark:bg-indigo-400 rounded-full"
                      style={{ width: `${course.progress}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-500 mt-2">
                    Mis à jour {course.lastUpdate}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Students Activity */}
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-4 lg:p-6 hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-base lg:text-lg font-semibold text-slate-900 dark:text-white">
              Activité récente
            </h3>
          </div>
          <div className="space-y-4">
            {recentStudents.map((student, index) => (
              <div key={index} className="flex items-start gap-3">
                <img
                  src={student.avatar}
                  alt={student.name}
                  className="w-10 h-10 rounded-full object-cover ring-2 ring-slate-200 dark:ring-slate-600"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-slate-900 dark:text-white text-sm truncate">
                    {student.name}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                    {student.course}
                  </p>
                  <div className="mt-2 space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-500">
                        {student.lastActivity}
                      </span>
                      <span className="font-medium text-slate-900 dark:text-white">
                        {student.progress}%
                      </span>
                    </div>
                    <div className="h-1.5 bg-slate-200 dark:bg-slate-600 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-violet-500 dark:bg-violet-400 rounded-full"
                        style={{ width: `${student.progress}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
