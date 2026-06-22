import { useState, useRef, useEffect } from "react";
import {
  X, ArrowLeft, ArrowRight, BookOpen, CheckCircle2,
  Clock, Lock, Play, File, Image, Mic, FileText,
  Presentation, FlaskConical, Brain, ChevronDown,
  ChevronRight, ChevronLeft, Layers, Users, Target,
  Star, Award, Lightbulb, Check, AlertTriangle,
  Eye, Download, Volume2, Pause, SkipBack, SkipForward,
  ZoomIn, Maximize2
} from "lucide-react";
import type { CourseData, CourseModule, Resource } from "./ContentCreatorPage";
import type { ResourceData, SimulationStep, Slide } from "./ResourceEditor";

// ─── Helpers ──────────────────────────────────────────────────────────────────
const LEVEL_CFG = {
  debutant:      { label: "Débutant",      color: "text-emerald-600 dark:text-emerald-400", bg: "bg-emerald-50 dark:bg-emerald-900/20" },
  intermediaire: { label: "Intermédiaire", color: "text-amber-600 dark:text-amber-400",    bg: "bg-amber-50 dark:bg-amber-900/20" },
  avance:        { label: "Avancé",        color: "text-red-600 dark:text-red-400",         bg: "bg-red-50 dark:bg-red-900/20" },
};
const FORMAT_ICON: Record<string, string> = { presentiel: "🏢", distanciel: "💻", hybride: "🔀" };

function fmtMin(min?: number) {
  if (!min) return null;
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m > 0 ? `${h}h ${m}min` : `${h}h`;
}

const TYPE_ICON: Record<string, any> = {
  video: Play, pdf: File, image: Image, audio: Mic,
  text: FileText, presentation: Presentation, simulation: FlaskConical, quiz: Brain,
};

const TYPE_COLOR: Record<string, string> = {
  video: "text-red-500",        pdf: "text-emerald-500",
  image: "text-amber-500",      audio: "text-pink-500",
  text: "text-slate-500",       presentation: "text-orange-500",
  simulation: "text-teal-500",  quiz: "text-violet-500",
};

const TYPE_BG: Record<string, string> = {
  video: "bg-red-50 dark:bg-red-900/20",
  pdf: "bg-emerald-50 dark:bg-emerald-900/20",
  image: "bg-amber-50 dark:bg-amber-900/20",
  audio: "bg-pink-50 dark:bg-pink-900/20",
  text: "bg-slate-50 dark:bg-slate-800",
  presentation: "bg-orange-50 dark:bg-orange-900/20",
  simulation: "bg-teal-50 dark:bg-teal-900/20",
  quiz: "bg-violet-50 dark:bg-violet-900/20",
};

// ─── Resource Viewer ──────────────────────────────────────────────────────────
function ResourceViewer({ resource }: { resource: ResourceData }) {
  const [simStep, setSimStep] = useState(0);
  const [simDone, setSimDone] = useState<boolean[]>([]);
  const [slideIdx, setSlideIdx] = useState(0);
  const [showHint, setShowHint] = useState(false);

  // ── VIDEO ──────────────────────────────────────────────────────────────────
  if (resource.type === "video") {
    return (
      <div className="space-y-4">
        {resource.file_url ? (
          <div className="rounded-2xl overflow-hidden bg-black shadow-xl">
            <video controls className="w-full max-h-96 object-contain">
              <source src={resource.file_url} />
            </video>
          </div>
        ) : (
          <div className="rounded-2xl bg-slate-900 flex items-center justify-center h-48">
            <div className="text-center">
              <Play className="w-12 h-12 text-slate-600 mx-auto mb-2" />
              <p className="text-slate-500 text-sm">Vidéo non disponible</p>
            </div>
          </div>
        )}
        {resource.content && (
          <div className="p-5 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" /> Notes de cours
            </p>
            <div className="prose prose-sm dark:prose-invert max-w-none text-slate-700 dark:text-slate-300"
              dangerouslySetInnerHTML={{ __html: resource.content }} />
          </div>
        )}
      </div>
    );
  }

  // ── PDF ────────────────────────────────────────────────────────────────────
  if (resource.type === "pdf") {
    return (
      <div className="space-y-4">
        {resource.file_url ? (
          <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between px-4 py-3 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <File className="w-4 h-4 text-emerald-600" />
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{resource.file_name ?? "Document"}</span>
              </div>
              <a href={resource.file_url} target="_blank" rel="noreferrer"
                className="flex items-center gap-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 dark:bg-indigo-900/30 px-3 py-1.5 rounded-xl hover:bg-indigo-100 transition-colors">
                <Download className="w-3.5 h-3.5" /> Télécharger
              </a>
            </div>
            <iframe src={`${resource.file_url}#toolbar=0`} className="w-full h-96" title="PDF" />
          </div>
        ) : (
          <div className="rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 flex items-center justify-center h-32">
            <p className="text-slate-400 text-sm">Document non disponible</p>
          </div>
        )}
        {resource.content && (
          <div className="prose prose-sm dark:prose-invert max-w-none p-5 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700"
            dangerouslySetInnerHTML={{ __html: resource.content }} />
        )}
      </div>
    );
  }

  // ── IMAGE ──────────────────────────────────────────────────────────────────
  if (resource.type === "image") {
    return (
      <div className="space-y-4">
        {resource.file_url ? (
          <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
            <img src={resource.file_url} alt={resource.title} className="w-full object-contain max-h-96" />
          </div>
        ) : (
          <div className="rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center h-40">
            <p className="text-slate-400 text-sm">Image non disponible</p>
          </div>
        )}
        {resource.content && (
          <div className="prose prose-sm dark:prose-invert max-w-none p-5 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700"
            dangerouslySetInnerHTML={{ __html: resource.content }} />
        )}
      </div>
    );
  }

  // ── AUDIO ──────────────────────────────────────────────────────────────────
  if (resource.type === "audio") {
    return (
      <div className="space-y-4">
        {resource.file_url ? (
          <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 p-6 shadow-xl">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-14 h-14 rounded-2xl bg-pink-500/20 border border-pink-500/30 flex items-center justify-center">
                <Mic className="w-7 h-7 text-pink-400" />
              </div>
              <div>
                <p className="font-bold text-white">{resource.title}</p>
                <p className="text-sm text-slate-400 mt-0.5">{resource.file_name ?? "Piste audio"}</p>
              </div>
            </div>
            <audio controls className="w-full" style={{ colorScheme: "dark" }}>
              <source src={resource.file_url} />
            </audio>
          </div>
        ) : (
          <div className="rounded-2xl bg-slate-800 flex items-center justify-center h-28">
            <p className="text-slate-400 text-sm">Audio non disponible</p>
          </div>
        )}
        {resource.content && (
          <div className="prose prose-sm dark:prose-invert max-w-none p-5 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Transcription</p>
            <div dangerouslySetInnerHTML={{ __html: resource.content }} />
          </div>
        )}
      </div>
    );
  }

  // ── TEXT ───────────────────────────────────────────────────────────────────
  if (resource.type === "text") {
    return (
      <div className="p-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 ">
        <div
          className="prose prose-slate dark:prose-invert max-w-none text-sm leading-relaxed"
          dangerouslySetInnerHTML={{ __html: resource.content || "<p class='text-slate-400 italic'>Aucun contenu</p>" }}
        />
      </div>
    );
  }

  // ── PRESENTATION ───────────────────────────────────────────────────────────
  if (resource.type === "presentation") {
    if (resource.file_url) {
      return (
        <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700">
          <div className="flex items-center justify-between px-4 py-3 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
            <div className="flex items-center gap-2">
              <Presentation className="w-4 h-4 text-orange-600" />
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{resource.file_name ?? "Présentation"}</span>
            </div>
            <a href={resource.file_url} target="_blank" rel="noreferrer"
              className="flex items-center gap-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 dark:bg-indigo-900/30 px-3 py-1.5 rounded-xl hover:bg-indigo-100 transition-colors">
              <Download className="w-3.5 h-3.5" /> Télécharger
            </a>
          </div>
          <iframe src={resource.file_url} className="w-full h-96" title="Présentation" />
        </div>
      );
    }

    const slides = resource.slides ?? [];
    if (slides.length === 0) return <div className="text-center py-8 text-slate-400 text-sm">Aucune diapositive</div>;
    const slide = slides[slideIdx];

    return (
      <div className="space-y-3">
        {/* Slide */}
        <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-lg aspect-video"
          style={{ backgroundColor: slide.background_color ?? "#ffffff" }}>
          <div className={`h-full flex ${slide.layout === "two-col" ? "divide-x divide-white/10" : ""}`}>
            {(slide.layout === "image-left" && slide.image_url) && (
              <div className="w-2/5 flex-shrink-0">
                <img src={slide.image_url} alt="" className="w-full h-full object-cover" />
              </div>
            )}
            <div className="flex-1 p-8 flex flex-col justify-center overflow-hidden">
              {slide.layout === "title" ? (
                <div className="text-center">
                  <p className={`text-3xl font-black mb-4 ${slide.background_color && ["#1e293b","#0f172a","#1e1b4b","#450a0a","#14532d","#78350f"].includes(slide.background_color) ? "text-white" : "text-slate-900"}`}>
                    {slide.title}
                  </p>
                  <div className={`text-sm leading-relaxed ${slide.background_color && ["#1e293b","#0f172a","#1e1b4b"].includes(slide.background_color) ? "text-slate-300" : "text-slate-600"}`}
                    dangerouslySetInnerHTML={{ __html: slide.content }} />
                </div>
              ) : (
                <>
                  <p className={`text-xl font-bold mb-4 ${slide.background_color && ["#1e293b","#0f172a","#1e1b4b","#450a0a","#14532d","#78350f"].includes(slide.background_color) ? "text-white" : "text-slate-900"}`}>
                    {slide.title}
                  </p>
                  <div className={`text-sm leading-relaxed ${slide.background_color && ["#1e293b","#0f172a","#1e1b4b"].includes(slide.background_color) ? "text-slate-300" : "text-slate-700"}`}
                    dangerouslySetInnerHTML={{ __html: slide.content }} />
                </>
              )}
            </div>
            {(slide.layout === "image-right" && slide.image_url) && (
              <div className="w-2/5 flex-shrink-0">
                <img src={slide.image_url} alt="" className="w-full h-full object-cover" />
              </div>
            )}
          </div>
        </div>

        {/* Navigation */}
        <div className="flex items-center gap-3">
          <button onClick={() => setSlideIdx(i => Math.max(0, i - 1))} disabled={slideIdx === 0}
            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="flex-1 flex justify-center gap-1.5">
            {slides.map((_, i) => (
              <button key={i} onClick={() => setSlideIdx(i)}
                className={`rounded-full transition-all ${i === slideIdx ? "w-6 h-2.5 bg-indigo-600" : "w-2.5 h-2.5 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300"}`} />
            ))}
          </div>
          <span className="text-xs text-slate-400">{slideIdx + 1}/{slides.length}</span>
          <button onClick={() => setSlideIdx(i => Math.min(slides.length - 1, i + 1))} disabled={slideIdx === slides.length - 1}
            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // ── SIMULATION ─────────────────────────────────────────────────────────────
  if (resource.type === "simulation") {
    const steps = resource.simulation_steps ?? [];
    if (steps.length === 0) return <div className="text-center py-8 text-slate-400 text-sm">Aucune étape définie</div>;
    const step = steps[simStep];
    const allDone = simDone.filter(Boolean).length === steps.length;

    const markDone = () => {
      const next = [...simDone];
      next[simStep] = true;
      setSimDone(next);
      if (simStep < steps.length - 1) {
        setTimeout(() => setSimStep(s => s + 1), 300);
      }
      setShowHint(false);
    };

    return (
      <div className="space-y-4">
        {/* Progress */}
        <div className="flex items-center gap-3 p-4 bg-teal-50 dark:bg-teal-900/20 border border-teal-200 dark:border-teal-800 rounded-2xl">
          <FlaskConical className="w-5 h-5 text-teal-600 flex-shrink-0" />
          <div className="flex-1">
            <div className="flex items-center justify-between mb-1">
              <p className="text-sm font-semibold text-teal-800 dark:text-teal-200">Progression</p>
              <span className="text-xs text-teal-600 dark:text-teal-400 font-semibold">{simDone.filter(Boolean).length}/{steps.length}</span>
            </div>
            <div className="h-1.5 bg-teal-200 dark:bg-teal-800 rounded-full overflow-hidden">
              <div className="h-full bg-teal-600 rounded-full transition-all duration-500"
                style={{ width: `${(simDone.filter(Boolean).length / steps.length) * 100}%` }} />
            </div>
          </div>
        </div>

        {allDone ? (
          <div className="flex flex-col items-center gap-4 py-12 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-2xl">
            <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center">
              <Award className="w-8 h-8 text-emerald-600" />
            </div>
            <div className="text-center">
              <p className="text-lg font-bold text-emerald-800 dark:text-emerald-200">Simulation terminée !</p>
              <p className="text-sm text-emerald-600 dark:text-emerald-400 mt-1">Vous avez complété toutes les étapes avec succès.</p>
            </div>
            <button onClick={() => { setSimStep(0); setSimDone([]); setShowHint(false); }}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl text-sm font-semibold hover:bg-emerald-700 transition-colors">
              Recommencer
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Step list */}
            <div className="flex gap-2 overflow-x-auto pb-1">
              {steps.map((s, i) => (
                <button key={s.id} onClick={() => setSimStep(i)}
                  className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${i === simStep
                    ? "bg-teal-600 text-white border-teal-600"
                    : simDone[i]
                    ? "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-700"
                    : "bg-white dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700"
                    }`}>
                  {simDone[i] ? <Check className="w-3 h-3" /> : <span className="w-3.5 h-3.5 rounded-full border-current border flex items-center justify-center text-[9px]">{i + 1}</span>}
                  {s.title || `Étape ${i + 1}`}
                </button>
              ))}
            </div>

            {/* Current step */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 text-sm font-bold flex items-center justify-center">
                    {simStep + 1}
                  </div>
                  <p className="font-bold text-slate-800 dark:text-white">{step.title}</p>
                </div>
              </div>
              <div className="p-5 space-y-4">
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{step.instruction}</p>

                {step.image_url && (
                  <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
                    <img src={step.image_url} alt="Capture d'écran" className="w-full object-contain max-h-56" />
                  </div>
                )}

                <div className="flex items-center gap-3 p-3 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 rounded-xl">
                  <Target className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">Action attendue</p>
                    <p className="text-sm text-indigo-600 dark:text-indigo-400 mt-0.5">{step.expected_action}</p>
                  </div>
                </div>

                {step.hint && (
                  <div>
                    <button onClick={() => setShowHint(h => !h)}
                      className="flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-400 hover:text-amber-800 transition-colors">
                      <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                      {showHint ? "Masquer l'indice" : "Afficher l'indice"}
                    </button>
                    {showHint && (
                      <div className="mt-2 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl">
                        <p className="text-sm text-amber-700 dark:text-amber-300">{step.hint}</p>
                      </div>
                    )}
                  </div>
                )}

                <button onClick={markDone}
                  className="w-full flex items-center justify-center gap-2 py-3 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-semibold text-sm transition-colors shadow-sm">
                  <Check className="w-4 h-4" />
                  {simStep < steps.length - 1 ? "Étape suivante" : "Terminer la simulation"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
}

// ─── MAIN CoursePreviewPage ───────────────────────────────────────────────────
export default function CoursePreviewPage({
  course,
  onClose,
}: {
  course: CourseData;
  onClose: () => void;
}) {
  const [currentModule, setCurrentModule] = useState(0);
  const [currentResource, setCurrentResource] = useState(0);
  const [completedResources, setCompletedResources] = useState<Set<string>>(new Set());
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [expandedModules, setExpandedModules] = useState<Set<number>>(new Set([0]));

  const module = course.modules[currentModule];
  const resource = module?.resources[currentResource];

  const allResources = course.modules.flatMap(m => m.resources);
  const totalResources = allResources.length;
  const doneCount = completedResources.size;
  const progress = totalResources > 0 ? Math.round((doneCount / totalResources) * 100) : 0;

  const goNext = () => {
    if (resource) {
      setCompletedResources(prev => new Set([...prev, resource.id]));
    }
    if (currentResource < (module?.resources.length ?? 0) - 1) {
      setCurrentResource(r => r + 1);
    } else if (currentModule < course.modules.length - 1) {
      setCurrentModule(m => m + 1);
      setCurrentResource(0);
      setExpandedModules(prev => new Set([...prev, currentModule + 1]));
    }
  };

  const goPrev = () => {
    if (currentResource > 0) {
      setCurrentResource(r => r - 1);
    } else if (currentModule > 0) {
      const prevMod = course.modules[currentModule - 1];
      setCurrentModule(m => m - 1);
      setCurrentResource(prevMod.resources.length - 1);
    }
  };

  const isFirst = currentModule === 0 && currentResource === 0;
  const isLast = currentModule === course.modules.length - 1 &&
    currentResource === (module?.resources.length ?? 1) - 1;

  const lvlCfg = LEVEL_CFG[course.level];
  const TypeIcon = resource ? (TYPE_ICON[resource.type] ?? FileText) : FileText;

  // Cast resource to ResourceData for the viewer
  const resourceAsData: ResourceData | null = resource ? {
    id: resource.id,
    title: resource.title,
    type: resource.type as any,
    file_url: resource.url || undefined,
    content: (resource as any).content,
    description: resource.description,
    duration_minutes: resource.duration_minutes,
    slides: (resource as any).slides,
    simulation_steps: (resource as any).simulation_steps,
  } : null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-50 dark:bg-slate-950 flex flex-col overflow-hidden">
      {/* ── Top Bar ──────────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-4 px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex-shrink-0 shadow-sm">
        <button onClick={onClose}
          className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 dark:hover:text-white transition-colors px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl">
          <ArrowLeft className="w-4 h-4" /> Retour à l'édition
        </button>

        <div className="flex-1 flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-indigo-50 dark:bg-indigo-900/30 border border-indigo-200 dark:border-indigo-800 rounded-xl">
            <Eye className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wide">Aperçu employé</span>
          </div>
          <span className="text-sm font-bold text-slate-800 dark:text-white truncate">{course.title || "Sans titre"}</span>
        </div>

        {/* Progress */}
        <div className="flex items-center gap-3 flex-shrink-0">
          <div className="text-right hidden sm:block">
            <p className="text-xs text-slate-400">Progression simulée</p>
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">{progress}%</p>
          </div>
          <div className="w-24 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 rounded-full transition-all duration-500"
              style={{ width: `${progress}%` }} />
          </div>
          <button onClick={() => setSidebarOpen(o => !o)}
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-slate-400 transition-colors">
            <Layers className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* ── SIDEBAR ────────────────────────────────────────────────────────── */}
        {sidebarOpen && (
          <div className="w-72 flex-shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
            {/* Course info */}
            <div className="p-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap gap-1.5 mb-2">
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${lvlCfg.bg} ${lvlCfg.color}`}>
                  {lvlCfg.label}
                </span>
                <span className="text-[10px] text-slate-400">{FORMAT_ICON[course.format]} {course.format}</span>
                <span className="text-[10px] text-slate-400 flex items-center gap-0.5">
                  <Clock className="w-2.5 h-2.5" /> {course.estimated_hours}h
                </span>
              </div>
              {/* Overall progress */}
              <div>
                <div className="flex justify-between text-xs text-slate-400 mb-1">
                  <span>{doneCount}/{totalResources} ressources</span>
                  <span className="font-semibold">{progress}%</span>
                </div>
                <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 rounded-full transition-all duration-500"
                    style={{ width: `${progress}%` }} />
                </div>
              </div>
            </div>

            {/* Module tree */}
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {course.modules.map((mod, mi) => {
                const modDone = mod.resources.filter(r => completedResources.has(r.id)).length;
                const isExpanded = expandedModules.has(mi);
                return (
                  <div key={mod.id}>
                    <button
                      onClick={() => {
                        setExpandedModules(prev => {
                          const next = new Set(prev);
                          next.has(mi) ? next.delete(mi) : next.add(mi);
                          return next;
                        });
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition-colors ${mi === currentModule
                        ? "bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300"
                        : "text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                        }`}
                    >
                      <div className={`w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-bold flex-shrink-0 ${mi === currentModule ? "bg-indigo-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-500"}`}>
                        {modDone === mod.resources.length && mod.resources.length > 0
                          ? <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                          : mi + 1
                        }
                      </div>
                      <span className="flex-1 text-xs font-semibold truncate">{mod.title || `Module ${mi + 1}`}</span>
                      <span className="text-[10px] text-slate-400 flex-shrink-0">{modDone}/{mod.resources.length}</span>
                      {isExpanded ? <ChevronDown className="w-3.5 h-3.5 flex-shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 flex-shrink-0" />}
                    </button>

                    {isExpanded && (
                      <div className="pl-3 space-y-0.5 mt-0.5">
                        {mod.resources.map((res, ri) => {
                          const Ic = TYPE_ICON[res.type] ?? FileText;
                          const isDone = completedResources.has(res.id);
                          const isCurrent = mi === currentModule && ri === currentResource;
                          return (
                            <button
                              key={res.id}
                              onClick={() => { setCurrentModule(mi); setCurrentResource(ri); }}
                              className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-left transition-all ${isCurrent
                                ? "bg-indigo-100 dark:bg-indigo-900/30 text-indigo-800 dark:text-indigo-200"
                                : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                                }`}
                            >
                              <div className={`w-5 h-5 rounded-lg flex items-center justify-center flex-shrink-0 ${TYPE_BG[res.type]}`}>
                                {isDone
                                  ? <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                                  : <Ic className={`w-3 h-3 ${TYPE_COLOR[res.type]}`} />
                                }
                              </div>
                              <span className="flex-1 text-xs truncate">{res.title || `Ressource ${ri + 1}`}</span>
                              {res.duration_minutes && (
                                <span className="text-[10px] text-slate-400 flex-shrink-0">{res.duration_minutes}min</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}

              {course.modules.length === 0 && (
                <div className="py-8 text-center">
                  <p className="text-xs text-slate-400">Aucun module dans cette formation</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── MAIN CONTENT ───────────────────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto">
          {resource && resourceAsData ? (
            <div className="max-w-7xl mx-auto px-4 lg:px-6 py-6 space-y-5">
              {/* Resource header */}
              <div className="flex items-start gap-4">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 ${TYPE_BG[resource.type]}`}>
                  <TypeIcon className={`w-6 h-6 ${TYPE_COLOR[resource.type]}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${TYPE_BG[resource.type]} ${TYPE_COLOR[resource.type]}`}>
                      {resource.type}
                    </span>
                    {resource.duration_minutes && (
                      <span className="flex items-center gap-1 text-xs text-slate-400">
                        <Clock className="w-3 h-3" />{fmtMin(resource.duration_minutes)}
                      </span>
                    )}
                    {completedResources.has(resource.id) && (
                      <span className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Complété
                      </span>
                    )}
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">{resource.title}</h2>
                  {resource.description && (
                    <p className="text-sm text-slate-500 mt-1">{resource.description}</p>
                  )}
                </div>
              </div>

              {/* Resource content */}
              <ResourceViewer resource={resourceAsData} />

              {/* Navigation */}
              <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-700">
                <button onClick={goPrev} disabled={isFirst}
                  className="flex items-center gap-2 px-4 py-2.5 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-xl text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                  <ArrowLeft className="w-4 h-4" /> Précédent
                </button>

                <button
                  onClick={goNext}
                  disabled={isLast}
                  className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition-colors shadow-sm disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {completedResources.has(resource.id) ? "Suivant" : "Marquer et continuer"}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            /* Course landing when no resource is selected */
            <div className="max-w-3xl mx-auto px-4 lg:px-6 py-8 space-y-6">
              {/* Hero */}
              <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-900 via-violet-900 to-slate-900 p-8">
                <div className="absolute inset-0 opacity-[0.04]"
                  style={{ backgroundImage: "radial-gradient(circle, white 1px, transparent 1px)", backgroundSize: "24px 24px" }} />
                <div className="relative">
                  <div className="flex flex-wrap gap-2 mb-4">
                    <span className={`text-xs font-semibold px-3 py-1 rounded-full ${lvlCfg.bg} ${lvlCfg.color}`}>{lvlCfg.label}</span>
                    <span className="text-xs text-white/60 bg-white/10 px-3 py-1 rounded-full">{FORMAT_ICON[course.format]} {course.format}</span>
                    <span className="text-xs text-white/60 bg-white/10 px-3 py-1 rounded-full flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {course.estimated_hours}h
                    </span>
                    <span className="text-xs text-white/60 bg-white/10 px-3 py-1 rounded-full flex items-center gap-1">
                      <Users className="w-3 h-3" /> Max {course.max_participants}
                    </span>
                  </div>
                  <h1 className="text-2xl font-black text-white mb-3">{course.title || "Formation sans titre"}</h1>
                  {course.description && <p className="text-white/60 text-sm leading-relaxed">{course.description}</p>}
                </div>
              </div>

              {/* Objectives */}
              {course.objectives && (
                <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <Target className="w-5 h-5 text-indigo-500" />
                    <h3 className="font-bold text-slate-900 dark:text-white text-sm">Objectifs pédagogiques</h3>
                  </div>
                  <div className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">{course.objectives}</div>
                </div>
              )}

              {/* Skills */}
              {course.target_skills?.length > 0 && (
                <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <Star className="w-5 h-5 text-amber-500" />
                    <h3 className="font-bold text-slate-900 dark:text-white text-sm">Compétences développées</h3>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {course.target_skills.map((sk, i) => (
                      <span key={i} className="flex items-center gap-1.5 text-sm font-medium bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-800 px-3 py-1 rounded-full">
                        {sk.skill_name}
                        <span className="text-xs text-indigo-400">Niv. {sk.target_level}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Start button */}
              {course.modules.length > 0 && (
                <button
                  onClick={() => { setCurrentModule(0); setCurrentResource(0); setExpandedModules(new Set([0])); }}
                  className="w-full flex items-center justify-center gap-3 py-4 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white rounded-2xl font-bold text-base transition-all shadow-lg shadow-indigo-500/20"
                >
                  <Play className="w-5 h-5" /> Commencer la formation
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}