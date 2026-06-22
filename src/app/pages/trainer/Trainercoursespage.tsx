import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useNavigate } from "react-router";
import {
  Plus, Search, Filter, BookOpen, Users, Clock,
  BarChart3, Eye, Edit3, Trash2, Copy, Upload,
  ChevronDown, Star, Play, Archive, Globe, Lock,
  TrendingUp, Award, Layers, CheckCircle2, AlertCircle,
  MoreVertical, RefreshCw, Sparkles
} from "lucide-react";

const API_BASE = "http://localhost:5000/api";

type CourseStatus = "draft" | "review" | "published" | "archived";
type CourseFormat = "presentiel" | "distanciel" | "hybride";

interface CourseCard {
  id: number;
  title: string;
  description: string;
  status: CourseStatus;
  format: CourseFormat;
  level: string;
  estimated_hours: number;
  max_participants: number;
  enrolled_count: number;
  completion_rate: number;
  avg_score: number;
  modules_count: number;
  resources_count: number;
  tags: string[];
  is_confidential: boolean;
  created_at: string;
  updated_at: string;
  target_skills: { skill_name: string }[];
}

const STATUS_CFG: Record<CourseStatus, { label: string; color: string; bg: string; border: string; dot: string }> = {
  draft:     { label: "Brouillon",   color: "text-slate-600 dark:text-slate-400",   bg: "bg-slate-100 dark:bg-slate-700",            border: "border-slate-300 dark:border-slate-600", dot: "bg-slate-400" },
  review:    { label: "En révision", color: "text-amber-700 dark:text-amber-400",   bg: "bg-amber-100 dark:bg-amber-900/30",         border: "border-amber-300 dark:border-amber-700", dot: "bg-amber-500" },
  published: { label: "Publiée",     color: "text-emerald-700 dark:text-emerald-400", bg: "bg-emerald-100 dark:bg-emerald-900/30",   border: "border-emerald-300 dark:border-emerald-700", dot: "bg-emerald-500" },
  archived:  { label: "Archivée",    color: "text-rose-700 dark:text-rose-400",     bg: "bg-rose-100 dark:bg-rose-900/30",           border: "border-rose-300 dark:border-rose-700", dot: "bg-rose-500" },
};

const FORMAT_ICON: Record<CourseFormat, string> = {
  presentiel: "🏢", distanciel: "💻", hybride: "🔀"
};

const LEVEL_COLOR: Record<string, string> = {
  debutant: "text-emerald-600 dark:text-emerald-400",
  intermediaire: "text-amber-600 dark:text-amber-400",
  avance: "text-red-600 dark:text-red-400",
};

// ─── Course Card Component ────────────────────────────────────────────────────
function CourseCardItem({ course, onEdit, onDuplicate, onDelete, onPublish }:
  { course: CourseCard; onEdit: () => void; onDuplicate: () => void; onDelete: () => void; onPublish: () => void }) {
  const [showMenu, setShowMenu] = useState(false);
  const st = STATUS_CFG[course.status];

  return (
    <div className="group bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200">
      {/* Top accent */}
      <div className={`h-1 ${course.status === "published" ? "bg-gradient-to-r from-emerald-400 to-teal-500"
        : course.status === "review" ? "bg-gradient-to-r from-amber-400 to-orange-400"
        : course.status === "archived" ? "bg-gradient-to-r from-rose-400 to-red-500"
        : "bg-gradient-to-r from-slate-300 to-slate-400"}`} />

      <div className="p-5">
        {/* Header row */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className={`flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${st.bg} ${st.color} ${st.border}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />{st.label}
              </span>
              <span className="text-[10px] text-slate-400">{FORMAT_ICON[course.format]} {course.format}</span>
              {course.is_confidential && (
                <span className="flex items-center gap-1 text-[10px] text-slate-400"><Lock className="w-2.5 h-2.5" /> Confidentiel</span>
              )}
            </div>
            <h3 className="font-bold text-slate-900 dark:text-white text-sm leading-snug line-clamp-2">{course.title || <span className="italic text-slate-400">Sans titre</span>}</h3>
            {course.description && (
              <p className="text-xs text-slate-400 mt-1 line-clamp-2">{course.description}</p>
            )}
          </div>
          <div className="relative flex-shrink-0">
            <button onClick={() => setShowMenu(m => !m)}
              className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
              <MoreVertical className="w-4 h-4 text-slate-400" />
            </button>
            {showMenu && (
              <div className="absolute right-0 top-full mt-1 w-44 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg z-20 overflow-hidden">
                <button onClick={() => { onEdit(); setShowMenu(false); }}
                  className="flex items-center gap-2 w-full px-3 py-2.5 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors">
                  <Edit3 className="w-4 h-4" /> Modifier
                </button>
                {course.status === "draft" && (
                  <button onClick={() => { onPublish(); setShowMenu(false); }}
                    className="flex items-center gap-2 w-full px-3 py-2.5 text-sm text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-colors">
                    <Upload className="w-4 h-4" /> Publier
                  </button>
                )}
                <button onClick={() => { onDuplicate(); setShowMenu(false); }}
                  className="flex items-center gap-2 w-full px-3 py-2.5 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors">
                  <Copy className="w-4 h-4" /> Dupliquer
                </button>
                <div className="h-px bg-slate-100 dark:bg-slate-700 mx-2" />
                <button onClick={() => { onDelete(); setShowMenu(false); }}
                  className="flex items-center gap-2 w-full px-3 py-2.5 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
                  <Trash2 className="w-4 h-4" /> Supprimer
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-4 gap-2 mb-4">
          {[
            { icon: Layers, value: course.modules_count, label: "modules" },
            { icon: BookOpen, value: course.resources_count, label: "ressources" },
            { icon: Users, value: course.enrolled_count, label: "inscrits" },
            { icon: Clock, value: `${course.estimated_hours}h`, label: "durée" },
          ].map((s, i) => {
            const Ic = s.icon;
            return (
              <div key={i} className="text-center p-2 bg-slate-50 dark:bg-slate-700/40 rounded-xl">
                <Ic className="w-3.5 h-3.5 text-slate-400 mx-auto mb-0.5" />
                <p className="text-sm font-bold text-slate-800 dark:text-white leading-none">{s.value}</p>
                <p className="text-[9px] text-slate-400 mt-0.5">{s.label}</p>
              </div>
            );
          })}
        </div>

        {/* Progress (if published) */}
        {course.status === "published" && course.enrolled_count > 0 && (
          <div className="mb-4">
            <div className="flex justify-between text-xs text-slate-500 mb-1">
              <span>Taux de complétion</span>
              <span className="font-semibold text-slate-700 dark:text-slate-300">{course.completion_rate}%</span>
            </div>
            <div className="h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 rounded-full"
                style={{ width: `${course.completion_rate}%` }} />
            </div>
          </div>
        )}

        {/* Skills tags */}
        {course.target_skills?.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-4">
            {course.target_skills.slice(0, 3).map((sk, i) => (
              <span key={i} className="text-[10px] bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-800 px-2 py-0.5 rounded-full">
                {sk.skill_name}
              </span>
            ))}
            {course.target_skills.length > 3 && (
              <span className="text-[10px] text-slate-400">+{course.target_skills.length - 3}</span>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2 pt-3 border-t border-slate-100 dark:border-slate-700">
          <button onClick={onEdit}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20 hover:bg-indigo-100 dark:hover:bg-indigo-900/30 rounded-xl transition-colors">
            <Edit3 className="w-3.5 h-3.5" /> Modifier
          </button>
          {course.status === "published" && (
            <button className="flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 hover:bg-emerald-100 dark:hover:bg-emerald-900/30 rounded-xl transition-colors">
              <BarChart3 className="w-3.5 h-3.5" /> Statistiques
            </button>
          )}
          {course.status === "draft" && (
            <button onClick={onPublish}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors">
              <Upload className="w-3.5 h-3.5" /> Publier
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── MAIN PAGE ────────────────────────────────────────────────────────────────
export default function TrainerCoursesPage() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [courses, setCourses] = useState<CourseCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<CourseStatus | "all">("all");

  const fetchCourses = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/trainer/courses`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setCourses(data.courses ?? []);
    } catch { setCourses([]); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { fetchCourses(); }, [fetchCourses]);

  const filtered = courses.filter(c => {
    const matchSearch = !search || c.title.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || c.status === statusFilter;
    return matchSearch && matchStatus;
  });

  // Stats
  const published = courses.filter(c => c.status === "published").length;
  const totalEnrolled = courses.reduce((s, c) => s + (c.enrolled_count ?? 0), 0);
  const avgCompletion = courses.filter(c => c.enrolled_count > 0).length > 0
    ? Math.round(courses.filter(c => c.enrolled_count > 0).reduce((s, c) => s + c.completion_rate, 0) / courses.filter(c => c.enrolled_count > 0).length)
    : 0;

  return (
    <div className="p-4 lg:p-6 space-y-5 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-indigo-600" /> Mes formations
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">Gérez et publiez votre contenu pédagogique</p>
        </div>
        <button
          onClick={() => navigate("/trainer/content/create")}
          className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold text-sm transition-colors shadow-sm"
        >
          <Plus className="w-4 h-4" /> Créer une formation
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Total formations", value: courses.length, icon: BookOpen, color: "indigo" },
          { label: "Publiées", value: published, icon: Globe, color: "emerald" },
          { label: "Apprenants inscrits", value: totalEnrolled, icon: Users, color: "blue" },
          { label: "Taux complétion moy.", value: `${avgCompletion}%`, icon: TrendingUp, color: "violet" },
        ].map((kpi, i) => {
          const Ic = kpi.icon;
          return (
            <div key={i} className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center bg-${kpi.color}-50 dark:bg-${kpi.color}-900/20`}>
                  <Ic className={`w-5 h-5 text-${kpi.color}-600 dark:text-${kpi.color}-400`} />
                </div>
                <div>
                  <p className="text-xl font-bold text-slate-900 dark:text-white leading-none">{kpi.value}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{kpi.label}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Rechercher une formation…"
            className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div className="flex gap-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-1">
          {(["all", "draft", "review", "published", "archived"] as const).map(s => (
            <button key={s} onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${statusFilter === s
                ? "bg-indigo-600 text-white"
                : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                }`}>
              {s === "all" ? "Toutes" : STATUS_CFG[s].label}
            </button>
          ))}
        </div>
        <button onClick={fetchCourses} className="flex items-center gap-1.5 px-3 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-slate-400 hover:text-indigo-600 transition-colors text-xs">
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Course grid */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-20 text-center bg-white dark:bg-slate-800 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700">
          <BookOpen className="w-16 h-16 text-slate-200 mx-auto mb-4" />
          <p className="font-bold text-slate-500 text-lg mb-1">
            {search || statusFilter !== "all" ? "Aucune formation trouvée" : "Aucune formation créée"}
          </p>
          <p className="text-sm text-slate-400 mb-5">
            {search || statusFilter !== "all" ? "Modifiez vos filtres" : "Commencez par créer votre première formation pédagogique"}
          </p>
          {!search && statusFilter === "all" && (
            <button onClick={() => navigate("/trainer/content/create")}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition-colors">
              <Plus className="w-4 h-4" /> Créer ma première formation
            </button>
          )}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(course => (
            <CourseCardItem
              key={course.id}
              course={course}
              onEdit={() => navigate(`/trainer/content/edit/${course.id}`)}
              onDuplicate={() => console.log("duplicate", course.id)}
              onDelete={() => console.log("delete", course.id)}
              onPublish={() => console.log("publish", course.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}