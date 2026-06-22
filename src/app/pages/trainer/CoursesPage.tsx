import { useEffect, useState, useCallback, useRef } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { apiRequest } from "../../lib/api";
import {
  Plus, Search, LayoutGrid, List, Filter, ChevronDown,
  BookOpen, Users, Clock, BarChart3, Edit3, Trash2,
  Eye, Upload, Archive, Copy, MoreVertical, Star,
  CheckCircle2, AlertCircle, PauseCircle, XCircle,
  TrendingUp, Zap, Sparkles, RefreshCw, X,
  Layers, Target, Award, ArrowUpRight, Video,
  FileText, Brain, Link as LinkIcon, Image,
  Mic, Presentation, FlaskConical, ChevronRight
} from "lucide-react";

// ── Types ─────────────────────────────────────────────────────────────────────
type CourseStatus = "draft" | "review" | "published" | "archived";
type ViewMode = "grid" | "list";
type SortKey = "updated_at" | "title" | "enrolled_count" | "completion_rate";

interface Course {
  id: number;
  title: string;
  description?: string;
  status: CourseStatus;
  format: "presentiel" | "distanciel" | "hybride";
  level: "debutant" | "intermediaire" | "avance";
  estimated_hours: number;
  max_participants: number;
  is_confidential: number;
  tags?: string[] | string;
  version: number;
  published_at?: string;
  created_at: string;
  updated_at: string;
  modules_count: number;
  resources_count: number;
  enrolled_count: number;
  completion_rate: number;
  avg_score: number;
}

// ── Config ────────────────────────────────────────────────────────────────────
const API_BASE = (import.meta as any).env?.VITE_API_BASE_URL ?? "/api";

const STATUS_CFG: Record<CourseStatus, {
  label: string; dot: string; bg: string; text: string; border: string; icon: any;
}> = {
  draft:     { label: "Brouillon",   dot: "bg-slate-400",   bg: "bg-slate-100 dark:bg-slate-700/60",          text: "text-slate-600 dark:text-slate-400",    border: "border-slate-200 dark:border-slate-600", icon: PauseCircle },
  review:    { label: "En révision", dot: "bg-amber-400",   bg: "bg-amber-50 dark:bg-amber-900/30",           text: "text-amber-700 dark:text-amber-400",    border: "border-amber-200 dark:border-amber-700", icon: AlertCircle },
  published: { label: "Publiée",     dot: "bg-emerald-400", bg: "bg-emerald-50 dark:bg-emerald-900/30",       text: "text-emerald-700 dark:text-emerald-400", border: "border-emerald-200 dark:border-emerald-700", icon: CheckCircle2 },
  archived:  { label: "Archivée",    dot: "bg-rose-400",    bg: "bg-rose-50 dark:bg-rose-900/30",             text: "text-rose-700 dark:text-rose-400",      border: "border-rose-200 dark:border-rose-700",   icon: XCircle },
};

const FORMAT_LABEL: Record<string, string> = {
  presentiel: "🏢 Présentiel",
  distanciel: "💻 Distanciel",
  hybride:    "🔀 Hybride",
};

const LEVEL_CFG: Record<string, { label: string; color: string }> = {
  debutant:      { label: "Débutant",      color: "text-emerald-600 dark:text-emerald-400" },
  intermediaire: { label: "Intermédiaire", color: "text-amber-600 dark:text-amber-400" },
  avance:        { label: "Avancé",        color: "text-red-600 dark:text-red-400" },
};

// ── Helpers ───────────────────────────────────────────────────────────────────
function parseTags(tags: string[] | string | undefined): string[] {
  if (!tags) return [];
  if (Array.isArray(tags)) return tags;
  try { return JSON.parse(tags); } catch { return []; }
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "à l'instant";
  if (m < 60) return `il y a ${m}min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `il y a ${h}h`;
  const d = Math.floor(h / 24);
  if (d < 30) return `il y a ${d}j`;
  return new Date(dateStr).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

function completionColor(rate: number) {
  if (rate >= 80) return "#10b981";
  if (rate >= 50) return "#f59e0b";
  return "#ef4444";
}

// ── Mock data ─────────────────────────────────────────────────────────────────
const MOCK_COURSES: Course[] = [
  {
    id: 1, title: "Cybersécurité pour tous — Niveau 1", status: "published",
    description: "Une formation complète sur les fondamentaux de la cybersécurité, pensée pour les équipes RH et Finance.",
    format: "hybride", level: "debutant", estimated_hours: 8, max_participants: 20, is_confidential: 0,
    tags: ["cybersécurité", "rgpd", "phishing"], version: 3, modules_count: 5, resources_count: 18,
    enrolled_count: 45, completion_rate: 88, avg_score: 84,
    published_at: "2025-03-15T10:00:00", created_at: "2025-02-01T09:00:00", updated_at: "2025-04-28T14:32:00",
  },
  {
    id: 2, title: "Excel Avancé — Tableaux croisés & Power Query", status: "published",
    description: "Maîtrisez les fonctionnalités avancées d'Excel pour transformer vos données en insights.",
    format: "distanciel", level: "avance", estimated_hours: 12, max_participants: 15, is_confidential: 0,
    tags: ["excel", "data", "bureautique"], version: 2, modules_count: 7, resources_count: 24,
    enrolled_count: 32, completion_rate: 91, avg_score: 79,
    published_at: "2025-01-10T10:00:00", created_at: "2024-12-05T11:00:00", updated_at: "2025-04-20T09:15:00",
  },
  {
    id: 3, title: "Communication managériale & Leadership", status: "review",
    description: "Développez vos soft-skills pour mieux fédérer vos équipes et communiquer avec impact.",
    format: "presentiel", level: "intermediaire", estimated_hours: 16, max_participants: 12, is_confidential: 0,
    tags: ["management", "communication", "leadership"], version: 1, modules_count: 6, resources_count: 15,
    enrolled_count: 0, completion_rate: 0, avg_score: 0,
    created_at: "2025-04-01T10:00:00", updated_at: "2025-05-02T16:00:00",
  },
  {
    id: 4, title: "RGPD & Protection des données personnelles", status: "published",
    description: "Tout ce que chaque collaborateur doit savoir sur le RGPD.",
    format: "distanciel", level: "debutant", estimated_hours: 4, max_participants: 50, is_confidential: 0,
    tags: ["rgpd", "conformité", "légal"], version: 4, modules_count: 3, resources_count: 11,
    enrolled_count: 87, completion_rate: 78, avg_score: 88,
    published_at: "2024-09-01T10:00:00", created_at: "2024-08-15T09:00:00", updated_at: "2025-03-10T11:00:00",
  },
  {
    id: 5, title: "Accueil client & Relation commerciale", status: "draft",
    description: "Formation en cours de création sur les techniques d'accueil et de relation client.",
    format: "hybride", level: "debutant", estimated_hours: 6, max_participants: 20, is_confidential: 0,
    tags: ["commercial", "relation-client"], version: 1, modules_count: 2, resources_count: 4,
    enrolled_count: 0, completion_rate: 0, avg_score: 0,
    created_at: "2025-04-28T14:00:00", updated_at: "2025-05-08T10:30:00",
  },
  {
    id: 6, title: "Gestion du stress & QVT", status: "archived",
    description: "Programme bien-être en entreprise — archivé suite à mise à jour du catalogue.",
    format: "presentiel", level: "debutant", estimated_hours: 8, max_participants: 10, is_confidential: 0,
    tags: ["qvt", "stress", "bien-être"], version: 2, modules_count: 4, resources_count: 9,
    enrolled_count: 28, completion_rate: 65, avg_score: 72,
    created_at: "2024-05-01T09:00:00", updated_at: "2024-12-01T09:00:00",
  },
];

// ── Delete confirm modal ──────────────────────────────────────────────────────
function DeleteModal({ course, onConfirm, onCancel }: {
  course: Course; onConfirm: () => void; onCancel: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div
        className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 w-full max-w-md shadow-2xl"
        style={{ animation: "modalIn .18s cubic-bezier(.4,0,.2,1)" }}
      >
        <div className="w-12 h-12 rounded-2xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center mx-auto mb-4">
          <Trash2 className="w-6 h-6 text-red-600 dark:text-red-400" />
        </div>
        <h3 className="text-center font-bold text-slate-900 dark:text-white text-lg mb-1">Supprimer la formation ?</h3>
        <p className="text-center text-sm text-slate-500 dark:text-slate-400 mb-1">
          <span className="font-semibold text-slate-700 dark:text-slate-200">« {course.title} »</span>
        </p>
        <p className="text-center text-xs text-slate-400 mb-6">
          Cette action est irréversible. Tous les modules, ressources et progressions seront supprimés.
        </p>
        <div className="flex gap-3">
          <button onClick={onCancel}
            className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
            Annuler
          </button>
          <button onClick={onConfirm}
            className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-sm font-semibold text-white transition-colors">
            Supprimer
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Context menu ──────────────────────────────────────────────────────────────
function ContextMenu({ course, onEdit, onDuplicate, onDelete, onChangeStatus, onClose }: {
  course: Course;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onChangeStatus: (s: CourseStatus) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const fn = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); };
    document.addEventListener("mousedown", fn);
    return () => document.removeEventListener("mousedown", fn);
  }, []);

  const nextStatuses = (["draft", "review", "published", "archived"] as CourseStatus[]).filter(s => s !== course.status);

  return (
    <div ref={ref}
      className="absolute right-0 top-8 z-40 w-52 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden"
      style={{ animation: "menuIn .12s ease" }}
    >
      <div className="p-1">
        <button onClick={onEdit}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors text-left">
          <Edit3 className="w-4 h-4 text-indigo-500" /> Modifier
        </button>
        <button onClick={onDuplicate}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors text-left">
          <Copy className="w-4 h-4 text-slate-400" /> Dupliquer
        </button>
      </div>
      <div className="border-t border-slate-100 dark:border-slate-700 p-1">
        <p className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Changer le statut</p>
        {nextStatuses.map(s => {
          const cfg = STATUS_CFG[s];
          const Ic = cfg.icon;
          return (
            <button key={s} onClick={() => { onChangeStatus(s); onClose(); }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors text-left">
              <Ic className={`w-4 h-4 ${cfg.text}`} /> {cfg.label}
            </button>
          );
        })}
      </div>
      <div className="border-t border-slate-100 dark:border-slate-700 p-1">
        <button onClick={onDelete}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors text-left">
          <Trash2 className="w-4 h-4" /> Supprimer
        </button>
      </div>
    </div>
  );
}

// ── Course Card (grid) ────────────────────────────────────────────────────────
function CourseCard({ course, onEdit, onDelete, onDuplicate, onChangeStatus, style }: {
  course: Course;
  onEdit: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onChangeStatus: (s: CourseStatus) => void;
  style?: React.CSSProperties;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const cfg = STATUS_CFG[course.status];
  const StatusIcon = cfg.icon;
  const tags = parseTags(course.tags);
  const levelCfg = LEVEL_CFG[course.level] ?? LEVEL_CFG.intermediaire;
  const completionPct = Math.round(course.completion_rate);

  // Palette based on title hash for card accent color
  const ACCENTS = [
    "from-indigo-500 to-violet-600",
    "from-cyan-500 to-blue-600",
    "from-emerald-500 to-teal-600",
    "from-amber-500 to-orange-600",
    "from-rose-500 to-pink-600",
    "from-violet-500 to-purple-600",
  ];
  const accent = ACCENTS[course.id % ACCENTS.length];

  return (
    <div
      className="group relative flex flex-col bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 overflow-hidden transition-all duration-300 hover:shadow-xl hover:shadow-slate-200/60 dark:hover:shadow-slate-900/60 hover:-translate-y-0.5"
      style={style}
    >
      {/* Accent bar */}
      <div className={`h-1.5 w-full bg-gradient-to-r ${accent}`} />

      {/* Header */}
      <div className="p-5 pb-3">
        <div className="flex items-start justify-between gap-2 mb-3">
          {/* Status badge */}
          <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full border ${cfg.bg} ${cfg.text} ${cfg.border}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
            {cfg.label}
          </span>

          {/* Menu */}
          <div className="relative flex-shrink-0">
            <button
              onClick={e => { e.stopPropagation(); setMenuOpen(v => !v); }}
              className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all"
            >
              <MoreVertical className="w-4 h-4" />
            </button>
            {menuOpen && (
              <ContextMenu
                course={course}
                onEdit={() => { onEdit(); setMenuOpen(false); }}
                onDuplicate={() => { onDuplicate(); setMenuOpen(false); }}
                onDelete={() => { onDelete(); setMenuOpen(false); }}
                onChangeStatus={onChangeStatus}
                onClose={() => setMenuOpen(false)}
              />
            )}
          </div>
        </div>

        {/* Title */}
        <h3 className="font-bold text-slate-900 dark:text-white text-sm leading-snug mb-1.5 line-clamp-2">
          {course.title}
        </h3>
        {course.description && (
          <p className="text-xs text-slate-400 dark:text-slate-500 line-clamp-2 leading-relaxed">
            {course.description}
          </p>
        )}
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-0 border-y border-slate-100 dark:border-slate-700/60 mx-5 mb-4">
        {[
          { icon: Layers, label: "Modules", val: course.modules_count, color: "text-indigo-500" },
          { icon: BookOpen, label: "Ressources", val: course.resources_count, color: "text-cyan-500" },
          { icon: Clock, label: "Heures", val: course.estimated_hours, color: "text-violet-500" },
        ].map((s, i) => (
          <div key={i} className={`flex flex-col items-center py-3 ${i > 0 ? "border-l border-slate-100 dark:border-slate-700/60" : ""}`}>
            <s.icon className={`w-3.5 h-3.5 ${s.color} mb-1`} />
            <span className="text-base font-extrabold text-slate-800 dark:text-white leading-none">{s.val}</span>
            <span className="text-[9px] text-slate-400 mt-0.5 font-medium">{s.label}</span>
          </div>
        ))}
      </div>

      {/* Enrolled + completion */}
      <div className="px-5 mb-4 space-y-2.5">
        {course.enrolled_count > 0 ? (
          <>
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                <Users className="w-3.5 h-3.5" />
                <span>{course.enrolled_count} apprenants</span>
              </div>
              <span className="font-bold text-slate-700 dark:text-slate-200">{completionPct}%</span>
            </div>
            <div className="h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{ width: `${completionPct}%`, backgroundColor: completionColor(completionPct) }}
              />
            </div>
            {course.avg_score > 0 && (
              <div className="flex items-center gap-1.5">
                <Award className="w-3 h-3 text-amber-400" />
                <span className="text-[11px] text-slate-400">Score moyen :</span>
                <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">{course.avg_score}/100</span>
              </div>
            )}
          </>
        ) : (
          <div className="flex items-center gap-2 py-1.5 px-3 bg-slate-50 dark:bg-slate-700/40 rounded-xl">
            <Users className="w-3.5 h-3.5 text-slate-300" />
            <span className="text-xs text-slate-400 italic">Aucun inscrit</span>
          </div>
        )}
      </div>

      {/* Tags */}
      {tags.length > 0 && (
        <div className="px-5 mb-3 flex flex-wrap gap-1">
          {tags.slice(0, 3).map(t => (
            <span key={t} className="text-[10px] font-medium px-2 py-0.5 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 rounded-full">
              {t}
            </span>
          ))}
          {tags.length > 3 && (
            <span className="text-[10px] font-medium px-2 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-400 rounded-full">
              +{tags.length - 3}
            </span>
          )}
        </div>
      )}

      {/* Footer */}
      <div className="mt-auto px-5 pb-4 pt-2 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
        <div className="flex items-center gap-2 text-[10px] text-slate-400">
          <span className={levelCfg.color + " font-semibold"}>{levelCfg.label}</span>
          <span>·</span>
          <span>{FORMAT_LABEL[course.format]?.replace(/^.+\s/, "") ?? course.format}</span>
          <span>·</span>
          <span>v{course.version}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={onEdit}
            className="flex items-center gap-1 text-[11px] font-semibold px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors"
          >
            <Edit3 className="w-3 h-3" /> Éditer
          </button>
        </div>
      </div>

      {/* Updated at */}
      <div className="absolute bottom-4 left-5 text-[9px] text-slate-300 dark:text-slate-600 pointer-events-none">
        {timeAgo(course.updated_at)}
      </div>
    </div>
  );
}

// ── Course Row (list view) ────────────────────────────────────────────────────
function CourseRow({ course, onEdit, onDelete, onDuplicate, onChangeStatus, style }: {
  course: Course;
  onEdit: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onChangeStatus: (s: CourseStatus) => void;
  style?: React.CSSProperties;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const cfg = STATUS_CFG[course.status];
  const levelCfg = LEVEL_CFG[course.level] ?? LEVEL_CFG.intermediaire;
  const tags = parseTags(course.tags);

  return (
    <div
      className="group relative flex items-center gap-4 px-5 py-4 bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 transition-all duration-200 hover:shadow-md hover:border-indigo-200 dark:hover:border-indigo-800/50"
      style={style}
    >
      {/* Status dot */}
      <div className={`w-2 h-2 rounded-full flex-shrink-0 ${cfg.dot}`} />

      {/* Title + desc */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span className="font-bold text-sm text-slate-900 dark:text-white truncate">{course.title}</span>
          {course.is_confidential === 1 && (
            <span className="text-[9px] font-bold px-1.5 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-500 rounded">CONFIDENTIEL</span>
          )}
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span className={levelCfg.color + " font-semibold text-[11px]"}>{levelCfg.label}</span>
          <span>·</span>
          <span>{FORMAT_LABEL[course.format] ?? course.format}</span>
          <span>·</span>
          <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{course.estimated_hours}h</span>
          {tags.slice(0, 2).map(t => (
            <span key={t} className="text-[10px] px-1.5 py-0.5 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-500 rounded-full">{t}</span>
          ))}
        </div>
      </div>

      {/* Modules + resources */}
      <div className="hidden sm:flex items-center gap-4 flex-shrink-0">
        <div className="text-center">
          <p className="font-bold text-slate-800 dark:text-white text-sm">{course.modules_count}</p>
          <p className="text-[9px] text-slate-400">modules</p>
        </div>
        <div className="text-center">
          <p className="font-bold text-slate-800 dark:text-white text-sm">{course.resources_count}</p>
          <p className="text-[9px] text-slate-400">ressources</p>
        </div>
      </div>

      {/* Enrolled + completion */}
      <div className="hidden md:flex items-center gap-3 flex-shrink-0 w-36">
        {course.enrolled_count > 0 ? (
          <div className="flex-1">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] text-slate-400">{course.enrolled_count} inscrits</span>
              <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300">{Math.round(course.completion_rate)}%</span>
            </div>
            <div className="h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full">
              <div className="h-full rounded-full" style={{ width: `${course.completion_rate}%`, backgroundColor: completionColor(course.completion_rate) }} />
            </div>
          </div>
        ) : (
          <span className="text-xs text-slate-300 italic">Aucun inscrit</span>
        )}
      </div>

      {/* Status badge */}
      <span className={`hidden lg:inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full border flex-shrink-0 ${cfg.bg} ${cfg.text} ${cfg.border}`}>
        <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
        {cfg.label}
      </span>

      {/* Updated */}
      <span className="hidden xl:block text-xs text-slate-400 flex-shrink-0 w-24 text-right">{timeAgo(course.updated_at)}</span>

      {/* Actions */}
      <div className="flex items-center gap-1 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
        <button onClick={onEdit}
          className="p-2 rounded-lg text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors">
          <Edit3 className="w-4 h-4" />
        </button>
        <div className="relative">
          <button onClick={e => { e.stopPropagation(); setMenuOpen(v => !v); }}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
            <MoreVertical className="w-4 h-4" />
          </button>
          {menuOpen && (
            <ContextMenu
              course={course}
              onEdit={() => { onEdit(); setMenuOpen(false); }}
              onDuplicate={() => { onDuplicate(); setMenuOpen(false); }}
              onDelete={() => { onDelete(); setMenuOpen(false); }}
              onChangeStatus={onChangeStatus}
              onClose={() => setMenuOpen(false)}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// ── Summary KPI strip ─────────────────────────────────────────────────────────
function KpiStrip({ courses }: { courses: Course[] }) {
  const published = courses.filter(c => c.status === "published").length;
  const drafts    = courses.filter(c => c.status === "draft" || c.status === "review").length;
  const totalEnrolled = courses.reduce((s, c) => s + c.enrolled_count, 0);
  const avgCompletion = courses.filter(c => c.enrolled_count > 0).reduce((s, c, _, a) => s + c.completion_rate / a.length, 0);

  const kpis = [
    { label: "Total formations", value: courses.length,               icon: BookOpen,   color: "text-indigo-500",   bg: "bg-indigo-50 dark:bg-indigo-900/20" },
    { label: "Publiées",         value: published,                    icon: CheckCircle2, color: "text-emerald-500", bg: "bg-emerald-50 dark:bg-emerald-900/20" },
    { label: "En création",      value: drafts,                       icon: Edit3,       color: "text-amber-500",   bg: "bg-amber-50 dark:bg-amber-900/20" },
    { label: "Apprenants total", value: totalEnrolled,                icon: Users,       color: "text-cyan-500",    bg: "bg-cyan-50 dark:bg-cyan-900/20" },
    { label: "Complétion moy.",  value: `${Math.round(avgCompletion)}%`, icon: TrendingUp, color: "text-violet-500", bg: "bg-violet-50 dark:bg-violet-900/20" },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
      {kpis.map((k, i) => (
        <div
          key={i}
          className="flex items-center gap-3 px-4 py-3.5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 transition-all hover:shadow-sm"
          style={{ animation: `fadeSlideUp .4s ${i * 0.05}s both` }}
        >
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${k.bg}`}>
            <k.icon className={`w-4.5 h-4.5 ${k.color}`} style={{ width: 18, height: 18 }} />
          </div>
          <div className="min-w-0">
            <p className="text-xl font-extrabold text-slate-900 dark:text-white leading-none">{k.value}</p>
            <p className="text-[10px] text-slate-400 mt-0.5 font-medium truncate">{k.label}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function CoursesPage() {
  const { token } = useAuth();
  const [courses,     setCourses]     = useState<Course[]>(MOCK_COURSES);
  const [loading,     setLoading]     = useState(false);
  const [viewMode,    setViewMode]    = useState<ViewMode>("grid");
  const [search,      setSearch]      = useState("");
  const [filterStatus, setFilterStatus] = useState<CourseStatus | "all">("all");
  const [filterFormat, setFilterFormat] = useState<string>("all");
  const [filterLevel,  setFilterLevel]  = useState<string>("all");
  const [sortBy,      setSortBy]      = useState<SortKey>("updated_at");
  const [sortDir,     setSortDir]     = useState<"asc" | "desc">("desc");
  const [showFilters, setShowFilters] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Course | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // ── Load from API ───────────────────────────────────────────────────────────
  const loadCourses = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const data = await apiRequest<{ courses: Course[] }>("/trainer/courses", token);
      if (data.courses?.length) setCourses(data.courses);
    } catch { /* keep mock */ }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { loadCourses(); }, [loadCourses]);

  // ── Handlers ────────────────────────────────────────────────────────────────
  const handleNew = () => {
    window.location.hash = "#/trainer/courses/new";
  };

  const handleEdit = (course: Course) => {
    window.location.hash = `#/trainer/courses/${course.id}/edit`;
  };

  const handleDelete = async (course: Course) => {
    if (!token) return;
    try {
      await apiRequest(`/trainer/courses/${course.id}`, token, { method: "DELETE" });
      setCourses(prev => prev.filter(c => c.id !== course.id));
    } catch {
      setCourses(prev => prev.filter(c => c.id !== course.id)); // optimistic mock
    }
    setDeleteTarget(null);
  };

  const handleDuplicate = async (course: Course) => {
    const clone: Course = {
      ...course,
      id: Date.now(),
      title: `${course.title} (copie)`,
      status: "draft",
      enrolled_count: 0,
      completion_rate: 0,
      avg_score: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    setCourses(prev => [clone, ...prev]);
  };

  const handleChangeStatus = async (course: Course, newStatus: CourseStatus) => {
    if (token) {
      try {
        await apiRequest(`/trainer/courses/${course.id}/status`, token, {
          method: "PUT",
          body: JSON.stringify({ status: newStatus }),
        });
      } catch { /* continue */ }
    }
    setCourses(prev => prev.map(c =>
      c.id === course.id ? { ...c, status: newStatus, updated_at: new Date().toISOString() } : c
    ));
  };

  // ── Filter + sort ───────────────────────────────────────────────────────────
  const filtered = courses
    .filter(c => {
      const q = search.toLowerCase();
      const titleMatch = c.title.toLowerCase().includes(q);
      const tagMatch   = parseTags(c.tags).some(t => t.toLowerCase().includes(q));
      const descMatch  = (c.description ?? "").toLowerCase().includes(q);
      if (q && !titleMatch && !tagMatch && !descMatch) return false;
      if (filterStatus !== "all" && c.status !== filterStatus) return false;
      if (filterFormat !== "all" && c.format !== filterFormat) return false;
      if (filterLevel  !== "all" && c.level  !== filterLevel)  return false;
      return true;
    })
    .sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1;
      switch (sortBy) {
        case "title":          return a.title.localeCompare(b.title) * dir;
        case "enrolled_count": return (a.enrolled_count - b.enrolled_count) * dir;
        case "completion_rate":return (a.completion_rate - b.completion_rate) * dir;
        case "updated_at":
        default:               return (new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime()) * dir;
      }
    });

  const hasFilters = filterStatus !== "all" || filterFormat !== "all" || filterLevel !== "all" || search !== "";
  const activeFilterCount = [filterStatus !== "all", filterFormat !== "all", filterLevel !== "all"].filter(Boolean).length;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <style>{`
        @keyframes fadeSlideUp { from { opacity:0; transform:translateY(12px) } to { opacity:1; transform:none } }
        @keyframes modalIn    { from { opacity:0; transform:scale(.96)         } to { opacity:1; transform:none } }
        @keyframes menuIn     { from { opacity:0; transform:scale(.95) translateY(-4px) } to { opacity:1; transform:none } }
      `}</style>

      {/* ── Delete confirm ─────────────────────────────────────────────────── */}
      {deleteTarget && (
        <DeleteModal
          course={deleteTarget}
          onConfirm={() => handleDelete(deleteTarget)}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      <div className="max-w-7xl mx-auto px-4 lg:px-6 py-6 space-y-5">

        {/* ── PAGE HEADER ──────────────────────────────────────────────────── */}
        <div
          className="flex flex-col sm:flex-row sm:items-end gap-4 justify-between"
          style={{ animation: "fadeSlideUp .35s both" }}
        >
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-400 mb-1 font-medium">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              Espace formateur
              <ChevronRight className="w-3 h-3" />
              <span className="text-slate-600 dark:text-slate-300">Mes formations</span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Mes formations
            </h1>
            <p className="text-sm text-slate-400 mt-0.5">
              {courses.length} formation{courses.length > 1 ? "s" : ""} créée{courses.length > 1 ? "s" : ""}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {loading && (
              <button onClick={loadCourses} className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-slate-600 hover:bg-white dark:hover:bg-slate-800 transition-colors">
                <RefreshCw className="w-4 h-4 animate-spin" />
              </button>
            )}
            <button
              onClick={handleNew}
              className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold text-sm transition-all shadow-sm hover:shadow-md hover:shadow-indigo-200 dark:hover:shadow-indigo-900/30 active:scale-95"
            >
              <Plus className="w-4 h-4" /> Nouvelle formation
            </button>
          </div>
        </div>

        {/* ── KPI STRIP ────────────────────────────────────────────────────── */}
        <KpiStrip courses={courses} />

        {/* ── TOOLBAR ──────────────────────────────────────────────────────── */}
        <div
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
          style={{ animation: "fadeSlideUp .4s .1s both" }}
        >
          {/* Search */}
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <input
              ref={searchRef}
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Rechercher une formation, tag…"
              className="w-full pl-10 pr-9 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-700 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-400 transition-all"
            />
            {search && (
              <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300 hover:text-slate-500">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filters toggle */}
          <button
            onClick={() => setShowFilters(v => !v)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium transition-all ${showFilters || activeFilterCount > 0
              ? "bg-indigo-50 dark:bg-indigo-900/20 border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300"
              : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300"
              }`}
          >
            <Filter className="w-4 h-4" />
            Filtres
            {activeFilterCount > 0 && (
              <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>

          {/* Sort */}
          <div className="flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm">
            <span className="text-slate-400 text-xs font-medium">Trier</span>
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as SortKey)}
              className="bg-transparent text-slate-700 dark:text-slate-200 text-xs font-semibold focus:outline-none cursor-pointer"
            >
              <option value="updated_at">Récents</option>
              <option value="title">Titre A-Z</option>
              <option value="enrolled_count">Inscrits</option>
              <option value="completion_rate">Complétion</option>
            </select>
            <button onClick={() => setSortDir(d => d === "asc" ? "desc" : "asc")}
              className="text-slate-400 hover:text-indigo-600 transition-colors font-bold text-xs ml-1">
              {sortDir === "desc" ? "↓" : "↑"}
            </button>
          </div>

          {/* View mode */}
          <div className="flex bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden flex-shrink-0">
            {(["grid", "list"] as ViewMode[]).map(v => (
              <button
                key={v}
                onClick={() => setViewMode(v)}
                className={`p-2.5 transition-colors ${viewMode === v
                  ? "bg-indigo-600 text-white"
                  : "text-slate-400 hover:text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700"
                  }`}
              >
                {v === "grid" ? <LayoutGrid className="w-4 h-4" /> : <List className="w-4 h-4" />}
              </button>
            ))}
          </div>
        </div>

        {/* ── FILTER PANEL ─────────────────────────────────────────────────── */}
        {showFilters && (
          <div
            className="flex flex-wrap items-center gap-3 p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700"
            style={{ animation: "fadeSlideUp .2s both" }}
          >
            {/* Status */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider mr-1">Statut</span>
              {(["all", "draft", "review", "published", "archived"] as const).map(s => (
                <button key={s} onClick={() => setFilterStatus(s)}
                  className={`text-xs font-medium px-3 py-1.5 rounded-lg transition-all ${filterStatus === s
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600"
                    }`}>
                  {s === "all" ? "Tous" : STATUS_CFG[s].label}
                </button>
              ))}
            </div>
            <div className="w-px h-6 bg-slate-200 dark:bg-slate-700" />
            {/* Format */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider mr-1">Format</span>
              {(["all", "presentiel", "distanciel", "hybride"] as const).map(f => (
                <button key={f} onClick={() => setFilterFormat(f)}
                  className={`text-xs font-medium px-3 py-1.5 rounded-lg transition-all ${filterFormat === f
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600"
                    }`}>
                  {f === "all" ? "Tous" : FORMAT_LABEL[f]}
                </button>
              ))}
            </div>
            <div className="w-px h-6 bg-slate-200 dark:bg-slate-700" />
            {/* Level */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider mr-1">Niveau</span>
              {(["all", "debutant", "intermediaire", "avance"] as const).map(l => (
                <button key={l} onClick={() => setFilterLevel(l)}
                  className={`text-xs font-medium px-3 py-1.5 rounded-lg transition-all ${filterLevel === l
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600"
                    }`}>
                  {l === "all" ? "Tous" : LEVEL_CFG[l]?.label ?? l}
                </button>
              ))}
            </div>
            {hasFilters && (
              <>
                <div className="w-px h-6 bg-slate-200 dark:bg-slate-700" />
                <button
                  onClick={() => { setFilterStatus("all"); setFilterFormat("all"); setFilterLevel("all"); setSearch(""); }}
                  className="text-xs font-semibold text-red-500 hover:text-red-700 flex items-center gap-1"
                >
                  <X className="w-3 h-3" /> Réinitialiser
                </button>
              </>
            )}
          </div>
        )}

        {/* ── STATUS QUICK TABS ─────────────────────────────────────────────── */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-hide">
          {(["all", "draft", "review", "published", "archived"] as const).map(s => {
            const count = s === "all" ? courses.length : courses.filter(c => c.status === s).length;
            return (
              <button
                key={s}
                onClick={() => setFilterStatus(s)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium flex-shrink-0 transition-all ${filterStatus === s
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm border border-slate-200 dark:border-slate-700"
                  : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-white/50 dark:hover:bg-slate-800/50"
                  }`}
              >
                {s !== "all" && <span className={`w-2 h-2 rounded-full ${STATUS_CFG[s].dot}`} />}
                {s === "all" ? "Toutes" : STATUS_CFG[s].label}
                <span className={`text-[11px] font-bold px-1.5 py-0.5 rounded-full ${filterStatus === s ? "bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400" : "bg-slate-100 dark:bg-slate-700 text-slate-400"}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* ── RESULTS ──────────────────────────────────────────────────────── */}
        {loading && courses.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24">
            <div className="w-10 h-10 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mb-4" />
            <p className="text-slate-400 text-sm">Chargement des formations…</p>
          </div>
        ) : filtered.length === 0 ? (
          /* Empty state */
          <div className="flex flex-col items-center justify-center py-24 bg-white dark:bg-slate-800 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700">
            <div className="w-16 h-16 rounded-2xl bg-indigo-50 dark:bg-indigo-900/20 flex items-center justify-center mb-4">
              {hasFilters ? <Search className="w-8 h-8 text-indigo-300" /> : <BookOpen className="w-8 h-8 text-indigo-300" />}
            </div>
            <p className="font-bold text-slate-700 dark:text-slate-200 mb-1">
              {hasFilters ? "Aucun résultat" : "Aucune formation créée"}
            </p>
            <p className="text-sm text-slate-400 mb-5 text-center max-w-xs">
              {hasFilters
                ? "Essayez d'ajuster vos filtres ou votre recherche."
                : "Commencez par créer votre première formation pour vos apprenants."}
            </p>
            {hasFilters ? (
              <button onClick={() => { setFilterStatus("all"); setFilterFormat("all"); setFilterLevel("all"); setSearch(""); }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors">
                <X className="w-4 h-4" /> Effacer les filtres
              </button>
            ) : (
              <button onClick={handleNew}
                className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold text-sm transition-colors">
                <Plus className="w-4 h-4" /> Créer ma première formation
              </button>
            )}
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((course, i) => (
              <CourseCard
                key={course.id}
                course={course}
                onEdit={() => handleEdit(course)}
                onDelete={() => setDeleteTarget(course)}
                onDuplicate={() => handleDuplicate(course)}
                onChangeStatus={s => handleChangeStatus(course, s)}
                style={{ animation: `fadeSlideUp .35s ${i * 0.04}s both` }}
              />
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((course, i) => (
              <CourseRow
                key={course.id}
                course={course}
                onEdit={() => handleEdit(course)}
                onDelete={() => setDeleteTarget(course)}
                onDuplicate={() => handleDuplicate(course)}
                onChangeStatus={s => handleChangeStatus(course, s)}
                style={{ animation: `fadeSlideUp .3s ${i * 0.03}s both` }}
              />
            ))}
          </div>
        )}

        {/* ── FOOTER COUNT ─────────────────────────────────────────────────── */}
        {filtered.length > 0 && (
          <p className="text-center text-xs text-slate-400 pb-4">
            {filtered.length} formation{filtered.length > 1 ? "s" : ""} affichée{filtered.length > 1 ? "s" : ""}
            {hasFilters && ` sur ${courses.length}`}
          </p>
        )}
      </div>
    </div>
  );
}