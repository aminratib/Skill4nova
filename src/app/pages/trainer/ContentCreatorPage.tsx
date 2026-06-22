/**
 * ContentCreatorPage.tsx — VERSION CORRIGÉE
 *
 * SEULES LES PARTIES SUIVANTES ONT ÉTÉ MODIFIÉES (UI intacte) :
 *
 * 1. Interface CourseData  → ajout du champ `id?: number`
 * 2. Interface Resource    → ajout du champ `quiz_data?: any`
 * 3. Props du composant    → accepte `courseId?: number` (création vs édition)
 * 4. useEffect au montage → GET /api/trainer/courses/:id si courseId fourni
 * 5. handleSave()         → remplace le setTimeout() par PUT (ou POST si nouveau)
 * 6. onSave du QuizBuilder → stocke dans resource.quiz_data, PAS dans url
 * 7. handleAIGenerate()   → appelle POST /api/trainer/ai-assist
 * 8. buildPayload()       → sérialise les modules vers le format attendu par Flask
 *
 * Tout le reste (JSX, styles, composants ModuleCard, ResourceRow, etc.) est
 * strictement identique à l'original.
 */

import { useState, useRef, useCallback, useEffect } from "react";
import { useAuth } from "../../contexts/AuthContext";
import {
  Save, Upload, Eye, ArrowLeft, Settings, History,
  Plus, Trash2, GripVertical, ChevronDown, ChevronUp,
  Video, FileText, Link, File, BookOpen, Brain,
  AlertCircle, CheckCircle2, Clock, Users, Target,
  Layers, Tag, Globe, Lock, Sparkles, Zap, X,
  Image, Mic, Presentation, FlaskConical, Map,
  MoreVertical, Copy, Edit3, FolderOpen, BarChart3,
  Award, Play, ExternalLink, ChevronRight, Lightbulb,
  MessageSquare, ClipboardList
} from "lucide-react";
import QuizBuilder from "./QuizBuilder";
import ResourceEditor from "./ResourceEditor";
import CoursePreviewPage from "./Coursepreviewpage";
import type { ResourceData } from "./ResourceEditor";
import TargetSkillsSection from "./TargetSkillsSection";

// ─── Types aligned with DB ────────────────────────────────────────────────────
export type ResourceType = "video" | "pdf" | "quiz" | "link" | "image" | "audio" | "text" | "presentation" | "simulation";
export type CourseStatus = "draft" | "review" | "published" | "archived";
export type CourseFormat = "presentiel" | "distanciel" | "hybride";
export type CourseLevel = "debutant" | "intermediaire" | "avance";

export interface Resource {
  id: string;
  title: string;
  type: ResourceType;
  url: string;
  description?: string;
  duration_minutes?: number;
  order: number;
  content?: string;
  file_url?: string;
  file_name?: string;
  file_size?: number;
  slides?: any[];
  simulation_steps?: any[];
  // ── FIX BUG #2 : champ dédié pour les données de quiz ──────────────────
  quiz_data?: any;
}

export interface CourseModule {
  id: string;
  title: string;
  description: string;
  order: number;
  resources: Resource[];
  expanded: boolean;
  objectives?: string;
  duration_minutes?: number;
  prerequisite_module_id?: string | null;
}

export interface SkillTarget {
  skill_id: number;
  skill_name: string;
  target_level: number;
}

export interface CourseData {
  // ── FIX BUG #3 : id nécessaire pour le PUT /courses/:id ─────────────────
  id?: number;
  title: string;
  description: string;
  objectives: string;
  expected_outcomes: string;
  prerequisites: string;
  target_audience: string;
  format: CourseFormat;
  level: CourseLevel;
  estimated_hours: number;
  max_participants: number;
  tags: string[];
  status: CourseStatus;
  is_confidential: boolean;
  modules: CourseModule[];
  target_skills: SkillTarget[];
}

const API_BASE = "http://localhost:5000/api";

// ─── Resource type configs ────────────────────────────────────────────────────
const RESOURCE_TYPES: Record<ResourceType, { label: string; icon: any; color: string; bg: string; border: string }> = {
  video:        { label: "Vidéo",          icon: Video,         color: "text-red-600",    bg: "bg-red-50 dark:bg-red-900/20",        border: "border-red-200 dark:border-red-800" },
  pdf:          { label: "PDF",            icon: File,          color: "text-emerald-600", bg: "bg-emerald-50 dark:bg-emerald-900/20", border: "border-emerald-200 dark:border-emerald-800" },
  quiz:         { label: "Quiz",           icon: Brain,         color: "text-violet-600", bg: "bg-violet-50 dark:bg-violet-900/20",   border: "border-violet-200 dark:border-violet-800" },
  link:         { label: "Lien",           icon: Link,          color: "text-blue-600",   bg: "bg-blue-50 dark:bg-blue-900/20",       border: "border-blue-200 dark:border-blue-800" },
  image:        { label: "Image",          icon: Image,         color: "text-amber-600",  bg: "bg-amber-50 dark:bg-amber-900/20",     border: "border-amber-200 dark:border-amber-800" },
  audio:        { label: "Audio",          icon: Mic,           color: "text-pink-600",   bg: "bg-pink-50 dark:bg-pink-900/20",       border: "border-pink-200 dark:border-pink-800" },
  text:         { label: "Texte",          icon: FileText,      color: "text-slate-600",  bg: "bg-slate-50 dark:bg-slate-800",        border: "border-slate-200 dark:border-slate-700" },
  presentation: { label: "Présentation",   icon: Presentation,  color: "text-orange-600", bg: "bg-orange-50 dark:bg-orange-900/20",   border: "border-orange-200 dark:border-orange-800" },
  simulation:   { label: "Simulation",     icon: FlaskConical,  color: "text-teal-600",   bg: "bg-teal-50 dark:bg-teal-900/20",       border: "border-teal-200 dark:border-teal-800" },
};

const RICH_TYPES: ResourceType[] = ["video", "pdf", "image", "audio", "text", "presentation", "simulation"];

const STATUS_CFG: Record<CourseStatus, { label: string; color: string; bg: string; dot: string }> = {
  draft:     { label: "Brouillon",   color: "text-slate-600 dark:text-slate-400",     bg: "bg-slate-100 dark:bg-slate-700",          dot: "bg-slate-400" },
  review:    { label: "En révision", color: "text-amber-700 dark:text-amber-400",     bg: "bg-amber-100 dark:bg-amber-900/30",       dot: "bg-amber-500" },
  published: { label: "Publiée",     color: "text-emerald-700 dark:text-emerald-400", bg: "bg-emerald-100 dark:bg-emerald-900/30",   dot: "bg-emerald-500" },
  archived:  { label: "Archivée",    color: "text-rose-700 dark:text-rose-400",       bg: "bg-rose-100 dark:bg-rose-900/30",         dot: "bg-rose-500" },
};

const DEFAULT_COURSE: CourseData = {
  title: "",
  description: "",
  objectives: "",
  expected_outcomes: "",
  prerequisites: "",
  target_audience: "",
  format: "hybride",
  level: "intermediaire",
  estimated_hours: 8,
  max_participants: 20,
  tags: [],
  status: "draft",
  is_confidential: false,
  modules: [],
  target_skills: [],
};

const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

// ─── Convert Resource <-> ResourceData ───────────────────────────────────────
function resourceToResourceData(resource: Resource): ResourceData {
  return {
    id: resource.id,
    title: resource.title,
    type: resource.type as any,
    content: resource.content,
    file_url: resource.file_url || resource.url || undefined,
    file_name: resource.file_name,
    file_size: resource.file_size,
    duration_minutes: resource.duration_minutes,
    description: resource.description,
    slides: resource.slides,
    simulation_steps: resource.simulation_steps,
  };
}

function resourceDataToResource(data: ResourceData, original: Resource): Resource {
  return {
    ...original,
    title: data.title,
    description: data.description,
    duration_minutes: data.duration_minutes,
    content: data.content,
    file_url: data.file_url,
    file_name: data.file_name,
    file_size: data.file_size,
    slides: data.slides,
    simulation_steps: data.simulation_steps,
    url: data.file_url ?? original.url,
  };
}

// ─── Serialize course → Flask payload ────────────────────────────────────────
/**
 * FIX BUG #1 & #2 : construit le payload complet envoyé à Flask.
 * - Chaque ressource transmet quiz_data dans son propre champ (pas dans url).
 * - Les IDs temporaires frontend (string uid) sont ignorés côté Flask.
 */
function buildPayload(course: CourseData) {
  return {
    title:             course.title,
    description:       course.description,
    objectives:        course.objectives,
    expected_outcomes: course.expected_outcomes,
    prerequisites:     course.prerequisites,
    target_audience:   course.target_audience,
    format:            course.format,
    level:             course.level,
    estimated_hours:   course.estimated_hours,
    max_participants:  course.max_participants,
    tags:              course.tags,
    status:            course.status,
    is_confidential:   course.is_confidential,
    target_skills:     course.target_skills,
    modules: course.modules.map((mod, mi) => ({
      title:            mod.title,
      description:      mod.description,
      objectives:       mod.objectives ?? "",
      order:            mi,
      duration_minutes: mod.duration_minutes,
      is_mandatory:     true,
      resources: mod.resources.map((res, ri) => ({
        title:            res.title,
        type:             res.type,
        // url = lien externe ou file_url uploadé
        url:              res.type === "link" ? res.url : (res.file_url ?? ""),
        content:          res.content ?? null,
        description:      res.description ?? "",
        duration_minutes: res.duration_minutes,
        order:            ri,
        file_url:         res.file_url,
        file_name:        res.file_name,
        file_size:        res.file_size,
        slides:           res.slides,
        simulation_steps: res.simulation_steps,
        is_mandatory:     true,
        // ── FIX BUG #2 : quiz_data dans son propre champ ──────────────
        quiz_data:        res.type === "quiz" ? (res.quiz_data ?? null) : null,
      })),
    })),
  };
}

// ─── ResourceRow component ────────────────────────────────────────────────────
// (identique à l'original)
function ResourceRow({
  resource, moduleId, onUpdate, onDelete, onOpenQuiz, onOpenEditor
}: {
  resource: Resource;
  moduleId: string;
  onUpdate: (moduleId: string, resId: string, field: string, value: any) => void;
  onDelete: (moduleId: string, resId: string) => void;
  onOpenQuiz: (moduleId: string, resId: string) => void;
  onOpenEditor: (moduleId: string, resId: string) => void;
}) {
  const cfg = RESOURCE_TYPES[resource.type];
  const Ic = cfg.icon;
  const isRich = RICH_TYPES.includes(resource.type);
  const hasContent = resource.file_url || resource.content || (resource.slides && resource.slides.length > 0) || (resource.simulation_steps && resource.simulation_steps.length > 0);

  return (
    <div className={`group flex items-center gap-3 p-3 rounded-xl border ${cfg.border} ${cfg.bg} transition-all hover:shadow-sm`}>
      <GripVertical className="w-4 h-4 text-slate-300 cursor-grab flex-shrink-0" />
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 bg-white dark:bg-slate-800 shadow-sm`}>
        <Ic className={`w-4 h-4 ${cfg.color}`} />
      </div>
      <input
        type="text"
        value={resource.title}
        onChange={e => onUpdate(moduleId, resource.id, "title", e.target.value)}
        placeholder={`Titre ${cfg.label.toLowerCase()}...`}
        className="flex-1 bg-transparent border-none text-sm text-slate-800 dark:text-white font-medium focus:outline-none placeholder:text-slate-400 min-w-0"
      />

      {isRich && hasContent && (
        <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800 flex-shrink-0">
          <CheckCircle2 className="w-2.5 h-2.5" /> Contenu
        </span>
      )}

      {/* ── FIX BUG #2 indicator : quiz configuré ── */}
      {resource.type === "quiz" && resource.quiz_data?.questions?.length > 0 && (
        <span className="flex items-center gap-1 text-[10px] font-semibold text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-900/20 px-2 py-0.5 rounded-full border border-violet-200 dark:border-violet-800 flex-shrink-0">
          <CheckCircle2 className="w-2.5 h-2.5" /> {resource.quiz_data.questions.length} question{resource.quiz_data.questions.length > 1 ? "s" : ""}
        </span>
      )}

      {resource.type === "quiz" ? (
        <button
          onClick={() => onOpenQuiz(moduleId, resource.id)}
          className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-violet-600 text-white hover:bg-violet-700 transition-colors flex-shrink-0"
        >
          <Edit3 className="w-3 h-3" /> Éditer quiz
        </button>
      ) : resource.type === "link" ? (
        <input
          type="text"
          value={resource.url}
          onChange={e => onUpdate(moduleId, resource.id, "url", e.target.value)}
          placeholder="https://..."
          className="w-52 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-1.5 rounded-lg text-xs text-slate-600 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 flex-shrink-0"
        />
      ) : (
        <button
          onClick={() => onOpenEditor(moduleId, resource.id)}
          className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors flex-shrink-0 ${hasContent
            ? "bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600"
            : `${cfg.bg} ${cfg.color} border ${cfg.border} hover:opacity-80`
          }`}
        >
          <Edit3 className="w-3 h-3" />
          {hasContent ? "Modifier" : "Ajouter contenu"}
        </button>
      )}

      <input
        type="number"
        value={resource.duration_minutes ?? ""}
        onChange={e => onUpdate(moduleId, resource.id, "duration_minutes", e.target.value ? Number(e.target.value) : undefined)}
        placeholder="min"
        className="w-16 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-1.5 rounded-lg text-xs text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 flex-shrink-0 text-center"
      />
      <button
        onClick={() => onDelete(moduleId, resource.id)}
        className="opacity-0 group-hover:opacity-100 p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-all flex-shrink-0"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

// ─── Module Card ──────────────────────────────────────────────────────────────
function ModuleCard({
  module, index, onUpdate, onDelete, onAddResource, onUpdateResource, onDeleteResource, onToggle, onOpenQuiz, onOpenEditor
}: {
  module: CourseModule;
  index: number;
  onUpdate: (id: string, field: string, value: any) => void;
  onDelete: (id: string) => void;
  onAddResource: (moduleId: string, type: ResourceType) => void;
  onUpdateResource: (moduleId: string, resId: string, field: string, value: any) => void;
  onDeleteResource: (moduleId: string, resId: string) => void;
  onToggle: (id: string) => void;
  onOpenQuiz: (moduleId: string, resId: string) => void;
  onOpenEditor: (moduleId: string, resId: string) => void;
}) {
  const totalMin = module.resources.reduce((sum, r) => sum + (r.duration_minutes ?? 0), 0);

  return (
    <div className="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden bg-white dark:bg-slate-800/50 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-center gap-3 px-4 py-3 bg-slate-50 dark:bg-slate-800 border-b border-slate-100 dark:border-slate-700">
        <GripVertical className="w-4 h-4 text-slate-300 cursor-grab flex-shrink-0" />
        <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white text-xs font-bold flex items-center justify-center flex-shrink-0">
          {index + 1}
        </div>
        <input
          type="text"
          value={module.title}
          onChange={e => onUpdate(module.id, "title", e.target.value)}
          placeholder="Titre du module…"
          className="flex-1 bg-transparent border-none text-sm font-semibold text-slate-800 dark:text-white focus:outline-none placeholder:text-slate-400"
        />
        <div className="flex items-center gap-2 flex-shrink-0">
          {totalMin > 0 && (
            <span className="flex items-center gap-1 text-[11px] text-slate-400">
              <Clock className="w-3 h-3" />{totalMin} min
            </span>
          )}
          <span className="text-[11px] text-slate-400">{module.resources.length} ressource{module.resources.length > 1 ? "s" : ""}</span>
          <button onClick={() => onToggle(module.id)} className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors">
            {module.expanded ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
          </button>
          <button onClick={() => onDelete(module.id)} className="p-1.5 hover:bg-red-100 dark:hover:bg-red-900/30 text-red-400 hover:text-red-600 rounded-lg transition-colors">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {module.expanded && (
        <div className="p-4 space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Description</label>
              <textarea
                value={module.description}
                onChange={e => onUpdate(module.id, "description", e.target.value)}
                placeholder="Résumé de ce module…"
                rows={2}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Objectifs</label>
              <textarea
                value={module.objectives ?? ""}
                onChange={e => onUpdate(module.id, "objectives", e.target.value)}
                placeholder="Ce que l'apprenant saura faire…"
                rows={2}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
              />
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Ressources pédagogiques</span>
              <div className="flex items-center gap-1">
                {(Object.entries(RESOURCE_TYPES) as [ResourceType, any][]).map(([type, cfg]) => {
                  const Ic = cfg.icon;
                  return (
                    <button
                      key={type}
                      onClick={() => onAddResource(module.id, type)}
                      title={`Ajouter ${cfg.label}`}
                      className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all hover:scale-110 ${cfg.bg} border ${cfg.border}`}
                    >
                      <Ic className={`w-3.5 h-3.5 ${cfg.color}`} />
                    </button>
                  );
                })}
              </div>
            </div>

            {module.resources.length === 0 ? (
              <div className="py-6 text-center border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
                <FolderOpen className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-xs text-slate-400">Cliquez sur une icône pour ajouter une ressource</p>
              </div>
            ) : (
              <div className="space-y-2">
                {module.resources
                  .sort((a, b) => a.order - b.order)
                  .map(res => (
                    <ResourceRow
                      key={res.id}
                      resource={res}
                      moduleId={module.id}
                      onUpdate={onUpdateResource}
                      onDelete={onDeleteResource}
                      onOpenQuiz={onOpenQuiz}
                      onOpenEditor={onOpenEditor}
                    />
                  ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Tag input ────────────────────────────────────────────────────────────────
function TagInput({ tags, onChange }: { tags: string[]; onChange: (tags: string[]) => void }) {
  const [input, setInput] = useState("");
  const add = () => {
    const t = input.trim().toLowerCase();
    if (t && !tags.includes(t)) { onChange([...tags, t]); }
    setInput("");
  };
  return (
    <div className="flex flex-wrap gap-1.5 p-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl min-h-[40px]">
      {tags.map(t => (
        <span key={t} className="flex items-center gap-1 text-xs font-medium bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-full">
          {t}
          <button onClick={() => onChange(tags.filter(x => x !== t))}><X className="w-3 h-3" /></button>
        </span>
      ))}
      <input
        value={input}
        onChange={e => setInput(e.target.value)}
        onKeyDown={e => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); } }}
        placeholder={tags.length === 0 ? "Ajouter un tag…" : ""}
        className="flex-1 min-w-[100px] bg-transparent border-none text-xs text-slate-600 dark:text-white focus:outline-none"
      />
    </div>
  );
}

function Section({ title, icon: Icon, children, accent }: { title: string; icon: any; children: React.ReactNode; accent?: string }) {
  return (
    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
      <div className={`flex items-center gap-3 px-5 py-3.5 border-b border-slate-100 dark:border-slate-700 ${accent ?? "bg-slate-50 dark:bg-slate-800/80"}`}>
        <Icon className="w-4 h-4 text-indigo-500" />
        <h2 className="text-sm font-bold text-slate-800 dark:text-white uppercase tracking-wide">{title}</h2>
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

function AIModal({ onClose, onGenerate }: { onClose: () => void; onGenerate: (prompt: string, target: string) => void }) {
  const [prompt, setPrompt] = useState("");
  const [target, setTarget] = useState("objectives");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 w-full max-w-lg shadow-2xl">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 dark:text-white">Assistant IA pédagogique</h3>
            <p className="text-xs text-slate-400">Générez du contenu automatiquement</p>
          </div>
          <button onClick={onClose} className="ml-auto p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"><X className="w-4 h-4 text-slate-400" /></button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Générer pour</label>
            <div className="flex gap-2 flex-wrap">
              {[
                { id: "objectives", label: "Objectifs" },
                { id: "description", label: "Description" },
                { id: "expected_outcomes", label: "Résultats attendus" },
                { id: "module_titles", label: "Titres modules" },
              ].map(o => (
                <button key={o.id} onClick={() => setTarget(o.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${target === o.id ? "bg-indigo-600 text-white" : "bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300"}`}>
                  {o.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Décrivez votre formation</label>
            <textarea
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
              placeholder="Ex: Formation cybersécurité pour les employés RH et Finance, niveau débutant, 8h…"
              rows={4}
              className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
            />
          </div>
          <button
            onClick={() => { onGenerate(prompt, target); onClose(); }}
            disabled={!prompt.trim()}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-violet-600 to-indigo-600 text-white rounded-xl font-semibold text-sm hover:from-violet-700 hover:to-indigo-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Zap className="w-4 h-4" /> Générer avec l'IA
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── MAIN PAGE ────────────────────────────────────────────────────────────────
/**
 * Props :
 *   courseId  → undefined = nouvelle formation (POST)
 *               number    = formation existante (GET au montage + PUT à la sauvegarde)
 *
 * Usage dans votre router :
 *   <Route path="/trainer/content/new"       element={<ContentCreatorPage />} />
 *   <Route path="/trainer/content/edit/:id"  element={<ContentCreatorPage courseId={Number(params.id)} />} />
 */
export default function ContentCreatorPage({ courseId }: { courseId?: number }) {
  const { token } = useAuth();
  const [course, setCourse] = useState<CourseData>(DEFAULT_COURSE);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<"info" | "structure" | "settings">("info");
  const [showAI, setShowAI] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [quizContext, setQuizContext] = useState<{ moduleId: string; resourceId: string } | null>(null);
  const [editorContext, setEditorContext] = useState<{ moduleId: string; resourceId: string } | null>(null);

  // ── FIX BUG #3 : chargement de la formation existante au montage ───────────
  useEffect(() => {
    if (!courseId || !token) return;

    const load = async () => {
      try {
        const res = await fetch(`${API_BASE}/trainer/courses/${courseId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const c = data.course;

        // Reconstruire le state frontend depuis la réponse Flask
        setCourse({
          id:               c.id,
          title:            c.title ?? "",
          description:      c.description ?? "",
          objectives:       c.objectives ?? "",
          expected_outcomes: c.expected_outcomes ?? "",
          prerequisites:    c.prerequisites ?? "",
          target_audience:  c.target_audience ?? "",
          format:           c.format ?? "hybride",
          level:            c.level ?? "intermediaire",
          estimated_hours:  c.estimated_hours ?? 8,
          max_participants: c.max_participants ?? 20,
          tags:             Array.isArray(c.tags) ? c.tags : [],
          status:           c.status ?? "draft",
          is_confidential:  !!c.is_confidential,
          target_skills:    c.target_skills ?? [],
          modules: (c.modules ?? []).map((mod: any) => ({
            id:          String(mod.id),
            title:       mod.title ?? "",
            description: mod.description ?? "",
            objectives:  mod.objectives ?? "",
            order:       mod.sort_order ?? 0,
            expanded:    true,
            duration_minutes: mod.duration_minutes,
            resources: (mod.resources ?? []).map((res: any) => ({
              id:               String(res.id),
              title:            res.title ?? "",
              type:             res.type ?? "text",
              url:              res.url ?? "",
              description:      res.description ?? "",
              duration_minutes: res.duration_minutes,
              order:            res.sort_order ?? 0,
              content:          res.content ?? undefined,
              file_url:         res.url || undefined,
              file_name:        res.file_name ?? undefined,
              file_size:        res.file_size ?? undefined,
              slides:           res.slides ?? undefined,
              simulation_steps: res.simulation_steps ?? undefined,
              // ── FIX BUG #2 : quiz_data chargé depuis Flask ───────────
              quiz_data:        res.quiz_data ?? undefined,
            })),
          })),
        });
      } catch (e: any) {
        setLoadError("Impossible de charger la formation : " + e.message);
      }
    };

    load();
  }, [courseId, token]);

  // ── Helpers ───────────────────────────────────────────────────────────────
  const updateCourse = (field: keyof CourseData, value: any) => {
    setCourse(prev => ({ ...prev, [field]: value }));
    setSaved(false);
  };

  const addModule = () => {
    const m: CourseModule = {
      id: uid(), title: "", description: "", order: course.modules.length,
      resources: [], expanded: true, objectives: "",
    };
    updateCourse("modules", [...course.modules, m]);
  };

  const updateModule = (id: string, field: string, value: any) => {
    updateCourse("modules", course.modules.map(m => m.id === id ? { ...m, [field]: value } : m));
  };

  const deleteModule = (id: string) => {
    updateCourse("modules", course.modules.filter(m => m.id !== id));
  };

  const toggleModule = (id: string) => {
    updateCourse("modules", course.modules.map(m => m.id === id ? { ...m, expanded: !m.expanded } : m));
  };

  const addResource = (moduleId: string, type: ResourceType) => {
    const res: Resource = { id: uid(), title: "", type, url: "", order: 0 };
    updateCourse("modules", course.modules.map(m => {
      if (m.id !== moduleId) return m;
      return { ...m, resources: [...m.resources, { ...res, order: m.resources.length }] };
    }));
  };

  const updateResource = (moduleId: string, resId: string, field: string, value: any) => {
    updateCourse("modules", course.modules.map(m => {
      if (m.id !== moduleId) return m;
      return { ...m, resources: m.resources.map(r => r.id === resId ? { ...r, [field]: value } : r) };
    }));
  };

  const updateResourceFull = (moduleId: string, resId: string, updated: ResourceData) => {
    updateCourse("modules", course.modules.map(m => {
      if (m.id !== moduleId) return m;
      return {
        ...m,
        resources: m.resources.map(r =>
          r.id === resId ? resourceDataToResource(updated, r) : r
        ),
      };
    }));
  };

  const deleteResource = (moduleId: string, resId: string) => {
    updateCourse("modules", course.modules.map(m => {
      if (m.id !== moduleId) return m;
      return { ...m, resources: m.resources.filter(r => r.id !== resId) };
    }));
  };

  const getEditorResource = (): Resource | null => {
    if (!editorContext) return null;
    const mod = course.modules.find(m => m.id === editorContext.moduleId);
    return mod?.resources.find(r => r.id === editorContext.resourceId) ?? null;
  };

  // ── FIX BUG #1 : handleSave appelle réellement l'API Flask ───────────────
  const handleSave = async () => {
    if (!token) return;
    setSaving(true);
    try {
      const payload = buildPayload(course);
      const existingId = course.id ?? courseId;

      let res: Response;
      if (existingId) {
        // Formation existante → PUT
        res = await fetch(`${API_BASE}/trainer/courses/${existingId}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
      } else {
        // Nouvelle formation → POST
        res = await fetch(`${API_BASE}/trainer/courses`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ ...payload, status: course.status }),
        });
      }

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? `HTTP ${res.status}`);
      }

      const data = await res.json();

      // Si POST (nouvelle formation) : mémoriser le nouvel id
      if (!existingId && data.id) {
        setCourse(prev => ({ ...prev, id: data.id }));
        // Mettre à jour l'URL sans rechargement (optionnel)
        window.history.replaceState({}, "", `/trainer/content/edit/${data.id}`);
      }

      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e: any) {
      alert("Erreur de sauvegarde : " + e.message);
    } finally {
      setSaving(false);
    }
  };

  // ── FIX BUG #4 : handleAIGenerate appelle l'endpoint Flask ───────────────
  const handleAIGenerate = async (prompt: string, target: string) => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE}/trainer/ai-assist`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          course_id: course.id ?? courseId,
          target,
          prompt,
        }),
      });
      if (!res.ok) return;
      const data = await res.json();
      const result: string = data.result ?? "";

      // Injecter le résultat dans le bon champ
      if (target === "objectives")         updateCourse("objectives", result);
      else if (target === "description")   updateCourse("description", result);
      else if (target === "expected_outcomes") updateCourse("expected_outcomes", result);
      else if (target === "module_titles") {
        // Résultat = JSON array de titres → créer les modules
        try {
          const titles: string[] = JSON.parse(result);
          const newModules = titles.map((t, i) => ({
            id: uid(), title: t, description: "", objectives: "",
            order: course.modules.length + i, resources: [], expanded: true,
          }));
          updateCourse("modules", [...course.modules, ...newModules]);
        } catch { /* ignore parse error */ }
      }
    } catch { /* silencieux */ }
  };

  const totalMinutes = course.modules.reduce((sum, m) =>
    sum + m.resources.reduce((s, r) => s + (r.duration_minutes ?? 0), 0), 0
  );
  const totalResources = course.modules.reduce((sum, m) => sum + m.resources.length, 0);
  const statusCfg = STATUS_CFG[course.status];
  const editorResource = getEditorResource();

  const navTabs = [
    { id: "info", label: "Informations", icon: FileText },
    { id: "structure", label: "Modules & Contenu", icon: Layers },
    { id: "settings", label: "Paramètres & Compétences", icon: Settings },
  ] as const;

  // ── Error state ───────────────────────────────────────────────────────────
  if (loadError) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-3" />
          <p className="text-slate-600 dark:text-slate-300">{loadError}</p>
          <button onClick={() => setLoadError(null)} className="mt-4 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm">
            Réessayer
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">

      {/* ── QUIZ BUILDER MODAL ─────────────────────────────────────────────── */}
      {quizContext && (
        <QuizBuilder
          moduleId={quizContext.moduleId}
          resourceId={quizContext.resourceId}
          // Pré-charger le quiz existant si disponible
          initialQuiz={(() => {
            const mod = course.modules.find(m => m.id === quizContext.moduleId);
            const res = mod?.resources.find(r => r.id === quizContext.resourceId);
            return res?.quiz_data ?? undefined;
          })()}
          onClose={() => setQuizContext(null)}
          onSave={(quizData) => {
            // ── FIX BUG #2 : stocker dans quiz_data, PAS dans url ──────────
            updateResource(quizContext.moduleId, quizContext.resourceId, "quiz_data", quizData);
            setQuizContext(null);
          }}
        />
      )}

      {/* ── RESOURCE EDITOR MODAL ──────────────────────────────────────────── */}
      {editorContext && editorResource && (
        <ResourceEditor
          resource={resourceToResourceData(editorResource)}
          token={token}
          onClose={() => setEditorContext(null)}
          onSave={(updated: ResourceData) => {
            updateResourceFull(editorContext.moduleId, editorContext.resourceId, updated);
            setEditorContext(null);
          }}
        />
      )}

      {/* ── COURSE PREVIEW MODAL ───────────────────────────────────────────── */}
      {showPreview && (
        <CoursePreviewPage
          course={course}
          onClose={() => setShowPreview(false)}
        />
      )}

      {showAI && <AIModal onClose={() => setShowAI(false)} onGenerate={handleAIGenerate} />}

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* STICKY HEADER */}
      {/* ══════════════════════════════════════════════════════════════════════ */}
      <div className="sticky top-0 z-40 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 lg:px-6">
          <div className="flex items-center gap-3 py-3">
            <button className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 dark:hover:text-white transition-colors"
              onClick={() => window.history.back()}>
              <ArrowLeft className="w-4 h-4" /> Mes formations
            </button>
            <ChevronRight className="w-3.5 h-3.5 text-slate-300" />

            <input
              type="text"
              value={course.title}
              onChange={e => updateCourse("title", e.target.value)}
              placeholder="Titre de la formation…"
              className="flex-1 text-base font-bold text-slate-900 dark:text-white bg-transparent border-none focus:outline-none placeholder:text-slate-300 dark:placeholder:text-slate-600 min-w-0"
            />

            <div className="flex items-center gap-1.5 flex-shrink-0">
              <span className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full ${statusCfg.bg} ${statusCfg.color}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${statusCfg.dot}`} />
                {statusCfg.label}
              </span>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                onClick={() => setShowAI(true)}
                className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl bg-gradient-to-r from-violet-500 to-indigo-500 text-white hover:from-violet-600 hover:to-indigo-600 transition-all shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5" /> IA
              </button>

              <button
                onClick={() => setShowPreview(true)}
                className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <Eye className="w-3.5 h-3.5" /> Aperçu
              </button>

              <button
                onClick={handleSave}
                disabled={saving}
                className={`flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-xl transition-all shadow-sm ${saved
                  ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400"
                  : "bg-indigo-600 hover:bg-indigo-700 text-white"
                }`}
              >
                {saving ? (
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : saved ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                {saving ? "Sauvegarde…" : saved ? "Sauvegardé ✓" : "Sauvegarder"}
              </button>

              <button
                onClick={() => { updateCourse("status", "published"); setTimeout(handleSave, 100); }}
                className="flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition-all shadow-sm"
              >
                <Upload className="w-3.5 h-3.5" /> Publier
              </button>
            </div>
          </div>

          <div className="flex gap-0.5">
            {navTabs.map(tab => {
              const Ic = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveSection(tab.id)}
                  className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-all ${activeSection === tab.id
                    ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                    : "border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                  }`}
                >
                  <Ic className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
            <div className="ml-auto flex items-center gap-4 pb-2 text-xs text-slate-400">
              <span className="flex items-center gap-1"><Layers className="w-3.5 h-3.5" />{course.modules.length} modules</span>
              <span className="flex items-center gap-1"><BookOpen className="w-3.5 h-3.5" />{totalResources} ressources</span>
              {totalMinutes > 0 && <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{Math.round(totalMinutes / 60)}h{totalMinutes % 60 > 0 ? `${totalMinutes % 60}min` : ""}</span>}
            </div>
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* CONTENT — identique à l'original */}
      {/* ══════════════════════════════════════════════════════════════════════ */}
      <div className="max-w-7xl mx-auto px-4 lg:px-6 py-6">

        {activeSection === "info" && (
          <div className="grid lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 space-y-5">
              <Section title="Identité de la formation" icon={BookOpen}>
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Titre de la formation <span className="text-red-400">*</span></label>
                    <input type="text" value={course.title} onChange={e => updateCourse("title", e.target.value)}
                      placeholder="Ex: Cybersécurité pour tous — Niveau 1"
                      className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Description</label>
                    <textarea value={course.description} onChange={e => updateCourse("description", e.target.value)}
                      placeholder="Présentez la formation, son contexte et sa valeur ajoutée…" rows={4}
                      className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Objectifs pédagogiques</label>
                    <textarea value={course.objectives} onChange={e => updateCourse("objectives", e.target.value)}
                      placeholder="À l'issue de cette formation, le participant sera capable de…" rows={5}
                      className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none font-mono" />
                  </div>
                </div>
              </Section>

              <Section title="Résultats & prérequis" icon={Target}>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Résultats attendus</label>
                    <textarea value={course.expected_outcomes} onChange={e => updateCourse("expected_outcomes", e.target.value)}
                      placeholder="Ce que l'apprenant sera capable de faire après la formation…" rows={4}
                      className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Prérequis</label>
                    <textarea value={course.prerequisites} onChange={e => updateCourse("prerequisites", e.target.value)}
                      placeholder="Connaissances ou compétences nécessaires avant de commencer…" rows={4}
                      className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Public cible</label>
                    <input type="text" value={course.target_audience} onChange={e => updateCourse("target_audience", e.target.value)}
                      placeholder="Ex: Commerciaux junior, équipe RH, managers de proximité…"
                      className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                  </div>
                </div>
              </Section>
            </div>

            {/* Sidebar */}
            <div className="space-y-5">
              <Section title="Paramètres clés" icon={Settings}>
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Format</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {([
                        { id: "presentiel", label: "Présentiel", icon: "🏢" },
                        { id: "distanciel", label: "Distanciel", icon: "💻" },
                        { id: "hybride", label: "Hybride", icon: "🔀" },
                      ] as const).map(f => (
                        <button key={f.id} onClick={() => updateCourse("format", f.id)}
                          className={`flex flex-col items-center gap-1 py-2.5 px-2 rounded-xl border text-xs font-medium transition-all ${course.format === f.id
                            ? "bg-indigo-50 dark:bg-indigo-900/30 border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300"
                            : "border-slate-200 dark:border-slate-700 text-slate-500 hover:border-slate-300"
                          }`}>
                          <span className="text-base">{f.icon}</span>{f.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Niveau</label>
                    <div className="flex gap-1.5">
                      {([
                        { id: "debutant", label: "Débutant" },
                        { id: "intermediaire", label: "Interméd." },
                        { id: "avance", label: "Avancé" },
                      ] as const).map(l => (
                        <button key={l.id} onClick={() => updateCourse("level", l.id)}
                          className={`flex-1 py-2 rounded-xl border text-xs font-medium transition-all ${course.level === l.id
                            ? "bg-indigo-600 border-indigo-600 text-white"
                            : "border-slate-200 dark:border-slate-700 text-slate-500"
                          }`}>
                          {l.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Durée (h)</label>
                      <input type="number" value={course.estimated_hours} onChange={e => updateCourse("estimated_hours", Number(e.target.value))} min={1}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-center font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Max participants</label>
                      <input type="number" value={course.max_participants} onChange={e => updateCourse("max_participants", Number(e.target.value))} min={1}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-center font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Tags</label>
                    <TagInput tags={course.tags} onChange={tags => updateCourse("tags", tags)} />
                    <p className="text-[10px] text-slate-400 mt-1">Entrée ou virgule pour valider</p>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700/40 rounded-xl">
                    <div className="flex items-center gap-2">
                      <Lock className="w-4 h-4 text-slate-400" />
                      <div>
                        <p className="text-sm font-medium text-slate-700 dark:text-slate-200">Confidentiel</p>
                        <p className="text-[10px] text-slate-400">Visible uniquement par les inscrits</p>
                      </div>
                    </div>
                    <button onClick={() => updateCourse("is_confidential", !course.is_confidential)}
                      className="relative flex-shrink-0 transition-colors rounded-full"
                      style={{ width: 40, height: 22, backgroundColor: course.is_confidential ? "#4f46e5" : "#e2e8f0" }}>
                      <span className="absolute top-0.5 left-0.5 w-[18px] h-[18px] rounded-full bg-white shadow transition-transform"
                        style={{ transform: course.is_confidential ? "translateX(18px)" : "translateX(0)" }} />
                    </button>
                  </div>
                </div>
              </Section>
            </div>
          </div>
        )}

        {activeSection === "structure" && (
          <div className="space-y-4">
            {course.modules.length === 0 && (
              <div className="py-20 text-center bg-white dark:bg-slate-800 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700">
                <Layers className="w-14 h-14 text-slate-200 mx-auto mb-3" />
                <p className="font-semibold text-slate-500 mb-1">Aucun module créé</p>
                <p className="text-sm text-slate-400 mb-6">Structurez votre formation en modules thématiques</p>
                <button onClick={addModule}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition-colors">
                  <Plus className="w-4 h-4" /> Créer le premier module
                </button>
              </div>
            )}
            <div className="space-y-3">
              {course.modules.map((mod, idx) => (
                <ModuleCard
                  key={mod.id}
                  module={mod}
                  index={idx}
                  onUpdate={updateModule}
                  onDelete={deleteModule}
                  onAddResource={addResource}
                  onUpdateResource={updateResource}
                  onDeleteResource={deleteResource}
                  onToggle={toggleModule}
                  onOpenQuiz={(mId, rId) => setQuizContext({ moduleId: mId, resourceId: rId })}
                  onOpenEditor={(mId, rId) => setEditorContext({ moduleId: mId, resourceId: rId })}
                />
              ))}
            </div>
            {course.modules.length > 0 && (
              <button onClick={addModule}
                className="w-full flex items-center justify-center gap-2 py-3 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-2xl text-sm text-slate-400 hover:text-indigo-600 hover:border-indigo-300 dark:hover:border-indigo-700 transition-all">
                <Plus className="w-4 h-4" /> Ajouter un module
              </button>
            )}
          </div>
        )}

        {activeSection === "settings" && (
          <div className="grid lg:grid-cols-2 gap-5">
            <TargetSkillsSection courseId={course.id} />

            <Section title="Publication & statut" icon={Globe}>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Statut de la formation</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(["draft", "review", "published", "archived"] as CourseStatus[]).map(s => {
                      const cfg = STATUS_CFG[s];
                      return (
                        <button key={s} onClick={() => updateCourse("status", s)}
                          className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-sm font-medium transition-all ${course.status === s
                            ? `${cfg.bg} ${cfg.color} border-current ring-2 ring-indigo-300 dark:ring-indigo-700`
                            : "border-slate-200 dark:border-slate-700 text-slate-500 hover:border-slate-300"
                          }`}>
                          <span className={`w-2 h-2 rounded-full ${cfg.dot}`} />{cfg.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="pt-3 border-t border-slate-100 dark:border-slate-700 space-y-3">
                  {[
                    { icon: BarChart3, label: "Modules créés",   val: course.modules.length },
                    { icon: BookOpen,  label: "Ressources",       val: totalResources },
                    { icon: Clock,     label: "Durée estimée",    val: `${course.estimated_hours}h` },
                    { icon: Users,     label: "Max participants", val: course.max_participants },
                  ].map((item, i) => (
                    <div key={i} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700/40 rounded-xl">
                      <div className="flex items-center gap-2">
                        <item.icon className="w-4 h-4 text-slate-400" />
                        <span className="text-sm text-slate-600 dark:text-slate-300">{item.label}</span>
                      </div>
                      <span className="font-bold text-slate-800 dark:text-white">{item.val}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Section>

            <div className="lg:col-span-2">
              <Section title="Checklist de publication" icon={ClipboardList}>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {[
                    { label: "Titre renseigné",       ok: course.title.trim().length > 3 },
                    { label: "Description présente",  ok: course.description.trim().length > 10 },
                    { label: "Objectifs définis",     ok: course.objectives.trim().length > 10 },
                    { label: "Au moins 1 module",     ok: course.modules.length > 0 },
                    { label: "Ressources ajoutées",   ok: totalResources > 0 },
                    { label: "Compétences ciblées",   ok: course.target_skills.length > 0 },
                    { label: "Public cible défini",   ok: course.target_audience.trim().length > 3 },
                    { label: "Durée renseignée",      ok: course.estimated_hours > 0 },
                  ].map((item, i) => (
                    <div key={i} className={`flex items-center gap-2.5 p-3 rounded-xl border transition-all ${item.ok
                      ? "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800"
                      : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                    }`}>
                      {item.ok
                        ? <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                        : <AlertCircle className="w-4 h-4 text-slate-300 flex-shrink-0" />
                      }
                      <span className={`text-xs font-medium ${item.ok ? "text-emerald-700 dark:text-emerald-300" : "text-slate-500"}`}>
                        {item.label}
                      </span>
                    </div>
                  ))}
                </div>
              </Section>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}