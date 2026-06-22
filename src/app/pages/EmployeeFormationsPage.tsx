import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../contexts/AuthContext";
import {
  GraduationCap, Search, RefreshCw, Play,
  CheckCircle2, Clock, BookOpen, User, Calendar, X,
  FileText, Link as LinkIcon, Video, Download, ChevronRight,
  AlertCircle, Brain, Target, MapPin, Globe, Star,
  MessageSquare, Award, TrendingUp, ArrowUpDown, TrendingDown,
  Zap, ChevronDown, ThumbsUp
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────
type EnrollStatus = "invited"|"confirmed"|"in_progress"|"completed"|"dropped"|"absent"|"not_started"|"pending";
type TrainingType = "mobilite_verticale"|"mobilite_horizontale"|"baisse_performance"|"direct";

interface TargetSkill { skill_name: string; target_level: number; skill_category: string }
interface Session { id: number; title: string; session_date: string; start_time: string; end_time: string; location: string; is_online: boolean; meeting_link: string; status: string }
interface Resource { id: number; title: string; type: string; url?: string }

interface Formation {
  enrollment_id: number;
  training_request_id: number | null;
  training_id: number | null;
  enrollment_status: EnrollStatus;
  progress: number;
  attendance_rate: number | null;
  final_score: number | null;
  certificate_url: string | null;
  employee_rating: number | null;
  confirmed_at: string | null;
  completed_at: string | null;
  source: "hr_request" | "direct";
  // Détails formation
  title: string; description?: string;
  training_type: TrainingType;
  objectives?: string; expected_outcomes?: string;
  format?: string; start_date?: string; end_date?: string;
  estimated_hours?: number; priority?: string;
  // Formateur
  trainer_name?: string; trainer_avatar?: string | null;
  trainer_speciality?: string; trainer_exp?: number;
  // Compétences
  target_skills: TargetSkill[];
}

interface FormationDetail extends Formation { sessions: Session[]; resources: Resource[] }
interface FeedbackState { rating: number; text: string }

const API_BASE = (import.meta as any).env?.VITE_API_BASE_URL ?? "http://localhost:5000";

// ─── Config ───────────────────────────────────────────────────────────────────
const ENROLL_CFG: Record<EnrollStatus, { label: string; color: string; bg: string; border: string; icon: React.ElementType }> = {
  completed:   { label: "Terminée",     color: "text-emerald-700 dark:text-emerald-300", bg: "bg-emerald-50 dark:bg-emerald-900/20", border: "border-emerald-200 dark:border-emerald-800", icon: CheckCircle2 },
  in_progress: { label: "En cours",     color: "text-indigo-700 dark:text-indigo-300",   bg: "bg-indigo-50 dark:bg-indigo-900/20",   border: "border-indigo-200 dark:border-indigo-800",   icon: Play },
  confirmed:   { label: "Confirmée",    color: "text-teal-700 dark:text-teal-300",       bg: "bg-teal-50 dark:bg-teal-900/20",       border: "border-teal-200 dark:border-teal-800",       icon: CheckCircle2 },
  invited:     { label: "Invité(e)",    color: "text-violet-700 dark:text-violet-300",   bg: "bg-violet-50 dark:bg-violet-900/20",   border: "border-violet-200 dark:border-violet-800",   icon: Zap },
  not_started: { label: "Non démarrée", color: "text-slate-600 dark:text-slate-400",    bg: "bg-slate-50 dark:bg-slate-700/40",     border: "border-slate-200 dark:border-slate-600",    icon: Clock },
  pending:     { label: "En attente",   color: "text-amber-700 dark:text-amber-300",     bg: "bg-amber-50 dark:bg-amber-900/20",     border: "border-amber-200 dark:border-amber-800",     icon: AlertCircle },
  dropped:     { label: "Abandonné",    color: "text-red-600 dark:text-red-400",         bg: "bg-red-50 dark:bg-red-900/20",         border: "border-red-200 dark:border-red-800",         icon: X },
  absent:      { label: "Absent(e)",    color: "text-orange-600 dark:text-orange-400",   bg: "bg-orange-50 dark:bg-orange-900/20",   border: "border-orange-200 dark:border-orange-800",   icon: AlertCircle },
};
const TYPE_CFG: Record<TrainingType, { label: string; icon: React.ReactNode; color: string }> = {
  mobilite_verticale:   { label: "Mobilité Verticale",   icon: <TrendingUp className="w-3 h-3" />,  color: "text-indigo-600" },
  mobilite_horizontale: { label: "Mobilité Horizontale", icon: <ArrowUpDown className="w-3 h-3" />, color: "text-violet-600" },
  baisse_performance:   { label: "Renforcement",         icon: <TrendingDown className="w-3 h-3" />,color: "text-amber-600" },
  direct:               { label: "Formation directe",    icon: <GraduationCap className="w-3 h-3" />, color: "text-slate-600" },
};
const FORMAT_ICON: Record<string, React.ReactNode> = {
  presentiel:  <MapPin className="w-3 h-3" />,
  distanciel:  <Globe className="w-3 h-3" />,
  hybride:     <Zap className="w-3 h-3" />,
};
const RESOURCE_ICON: Record<string, React.ElementType> = {
  video: Video, pdf: FileText, link: LinkIcon, document: FileText,
};
const LEVEL_LABELS: Record<number, string> = { 1:"Débutant", 2:"Basique", 3:"Intermédiaire", 4:"Avancé", 5:"Expert" };

// ─── Sub-components ───────────────────────────────────────────────────────────
function ProgressBar({ value, color = "bg-indigo-500" }: { value: number; color?: string }) {
  return (
    <div className="w-full h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
      <div className={`h-full ${color} rounded-full transition-all duration-700`} style={{ width: `${Math.min(value, 100)}%` }} />
    </div>
  );
}

function TrainerCard({ name, avatar, speciality, exp }: { name: string; avatar?: string | null; speciality?: string; exp?: number }) {
  return (
    <div className="flex items-center gap-3 p-3 bg-gradient-to-r from-indigo-50 to-violet-50 dark:from-indigo-900/20 dark:to-violet-900/20 rounded-xl border border-indigo-100 dark:border-indigo-800">
      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-400 to-violet-500 flex items-center justify-center text-white font-bold overflow-hidden flex-shrink-0">
        {avatar ? <img src={avatar} alt={name} className="w-full h-full object-cover" /> : name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase()}
      </div>
      <div className="min-w-0">
        <p className="font-semibold text-sm text-slate-800 dark:text-white">{name}</p>
        {speciality && <p className="text-xs text-slate-500 truncate">{speciality}{exp ? ` · ${exp} ans d'exp.` : ""}</p>}
      </div>
      <Award className="w-4 h-4 text-indigo-400 ml-auto flex-shrink-0" />
    </div>
  );
}

function StarRating({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map(n => (
        <button key={n} onClick={() => onChange(n)} className="transition-transform hover:scale-110">
          <Star className={`w-6 h-6 ${n <= value ? "text-amber-400 fill-amber-400" : "text-slate-300 dark:text-slate-600"}`} />
        </button>
      ))}
    </div>
  );
}

// ─── Detail Modal ─────────────────────────────────────────────────────────────
function DetailModal({ enrollmentId, onClose, token }: { enrollmentId: number; onClose: () => void; token: string }) {
  const [detail, setDetail]         = useState<FormationDetail | null>(null);
  const [loading, setLoading]       = useState(true);
  const [activeTab, setActiveTab]   = useState<"overview"|"skills"|"sessions"|"resources"|"feedback">("overview");
  const [feedback, setFeedback]     = useState<FeedbackState>({ rating: 0, text: "" });
  const [submittingFb, setSubmittingFb] = useState(false);
  const [fbSent, setFbSent]         = useState(false);

  useEffect(() => {
    fetch(`${API_BASE}/employee/formations/${enrollmentId}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(d => {
        const f = d.formation ?? null;
        if (f) {
          setDetail({ ...f, sessions: f.sessions ?? [], resources: f.resources ?? [], target_skills: f.target_skills ?? [] });
          if (f.employee_rating) setFeedback(fb => ({ ...fb, rating: f.employee_rating }));
          if (f.employee_feedback) setFeedback(fb => ({ ...fb, text: f.employee_feedback }));
        }
      })
      .finally(() => setLoading(false));
  }, [enrollmentId, token]);

  const submitFeedback = async () => {
    if (!detail) return;
    setSubmittingFb(true);
    await fetch(`${API_BASE}/employee/formations/${enrollmentId}/feedback`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ rating: feedback.rating, feedback: feedback.text }),
    });
    setSubmittingFb(false);
    setFbSent(true);
  };

  if (loading) return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-1">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white dark:bg-slate-800 rounded-2xl p-8 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    </div>
  );
  if (!detail) return null;

  const cfg = ENROLL_CFG[detail.enrollment_status] ?? ENROLL_CFG.not_started;
  const Ic  = cfg.icon;
  const progColor = detail.progress >= 100 ? "bg-emerald-500" : detail.progress > 0 ? "bg-indigo-500" : "bg-slate-200";
  const typeCfg = TYPE_CFG[detail.training_type] ?? TYPE_CFG.direct;

  const TABS = [
    { id: "overview",  label: "Aperçu",      show: true },
    { id: "skills",    label: `Compétences (${detail.target_skills.length})`, show: detail.target_skills.length > 0 },
    { id: "sessions",  label: `Sessions (${detail.sessions.length})`,         show: detail.sessions.length > 0 },
    { id: "resources", label: `Ressources (${detail.resources.length})`,      show: detail.resources.length > 0 },
    { id: "feedback",  label: "Mon avis",    show: detail.enrollment_status === "completed" },
  ].filter(t => t.show);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-xl shadow-2xl max-h-[88vh] flex flex-col">
        {/* Sticky header */}
        <div className="sticky top-0 bg-white dark:bg-slate-800 px-5 pt-5 pb-0 border-b border-slate-200 dark:border-slate-700 z-10 rounded-t-2xl">
          <div className="flex items-start justify-between mb-3">
            <div className="flex-1 min-w-0 pr-2">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${cfg.bg} ${cfg.border} ${cfg.color}`}>
                  <Ic className="w-3 h-3" />{cfg.label}
                </span>
                <span className={`inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full ${typeCfg.color} bg-slate-100 dark:bg-slate-700`}>
                  {typeCfg.icon}{typeCfg.label}
                </span>
                {detail.format && FORMAT_ICON[detail.format] && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-500 dark:text-slate-400 px-2 py-0.5 bg-slate-100 dark:bg-slate-700 rounded-full">
                    {FORMAT_ICON[detail.format]}{detail.format}
                  </span>
                )}
              </div>
              <h3 className="font-bold text-slate-900 dark:text-white leading-tight">{detail.title}</h3>
            </div>
            <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Progress bar */}
          <div className="space-y-1 mb-3">
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Progression</span>
              <span className={`font-bold ${detail.progress >= 100 ? "text-emerald-600" : "text-indigo-600"}`}>{detail.progress}%</span>
            </div>
            <ProgressBar value={detail.progress} color={progColor} />
          </div>

          {/* Tabs */}
          <div className="flex gap-0.5 overflow-x-auto pb-px">
            {TABS.map(t => (
              <button key={t.id} onClick={() => setActiveTab(t.id as any)}
                className={`px-3 py-2 text-xs font-medium whitespace-nowrap border-b-2 transition-all ${
                  activeTab === t.id ? "border-indigo-600 text-indigo-600 dark:text-indigo-400" : "border-transparent text-slate-500 hover:text-slate-700"
                }`}>{t.label}</button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto">
          <div className="p-5 space-y-4">
            {/* ── OVERVIEW ── */}
            {activeTab === "overview" && (
              <>
                {/* Description */}
                {detail.description && (
                  <div className={`p-4 rounded-xl border ${cfg.border} ${cfg.bg}`}>
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{detail.description}</p>
                  </div>
                )}

                {/* Objectives */}
                {detail.objectives && (
                  <div>
                    <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2 flex items-center gap-1.5"><Target className="w-3.5 h-3.5 text-indigo-500" />Objectifs</h4>
                    <p className="text-sm text-slate-600 dark:text-slate-300 bg-indigo-50 dark:bg-indigo-900/20 rounded-xl p-3">{detail.objectives}</p>
                  </div>
                )}

                {/* Expected outcomes */}
                {detail.expected_outcomes && (
                  <div>
                    <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2 flex items-center gap-1.5"><TrendingUp className="w-3.5 h-3.5 text-emerald-500" />Résultats attendus</h4>
                    <p className="text-sm text-slate-600 dark:text-slate-300 bg-emerald-50 dark:bg-emerald-900/20 rounded-xl p-3">{detail.expected_outcomes}</p>
                  </div>
                )}

                {/* Info grid */}
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {[
                    { label: "Formateur",   value: detail.trainer_name, show: !!detail.trainer_name },
                    { label: "Début",       value: detail.start_date ? new Date(detail.start_date).toLocaleDateString("fr-FR") : null, show: !!detail.start_date },
                    { label: "Fin",         value: detail.end_date ? new Date(detail.end_date).toLocaleDateString("fr-FR") : null, show: !!detail.end_date },
                    { label: "Durée",       value: detail.estimated_hours ? `${detail.estimated_hours}h estimées` : null, show: !!detail.estimated_hours },
                    { label: "Assiduité",   value: detail.attendance_rate != null ? `${detail.attendance_rate}%` : null, show: detail.attendance_rate != null },
                    { label: "Score final", value: detail.final_score != null ? `${detail.final_score}/100` : null, show: detail.final_score != null },
                  ].filter(i => i.show).map(({ label, value }) => (
                    <div key={label} className="bg-slate-50 dark:bg-slate-700/40 rounded-xl p-3">
                      <p className="text-[10px] text-slate-400 uppercase tracking-wide mb-0.5">{label}</p>
                      <p className="font-semibold text-slate-800 dark:text-white text-sm">{value}</p>
                    </div>
                  ))}
                </div>

                {/* Trainer card */}
                {detail.trainer_name && (
                  <TrainerCard name={detail.trainer_name} avatar={detail.trainer_avatar} speciality={detail.trainer_speciality} exp={detail.trainer_exp} />
                )}

                {/* Certificate */}
                {detail.certificate_url && (
                  <a href={detail.certificate_url} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-3 p-4 bg-gradient-to-r from-amber-50 to-yellow-50 dark:from-amber-900/20 dark:to-yellow-900/20 rounded-xl border border-amber-200 dark:border-amber-800 hover:shadow-md transition-all group">
                    <Award className="w-8 h-8 text-amber-500 flex-shrink-0" />
                    <div>
                      <p className="font-semibold text-amber-800 dark:text-amber-200 text-sm">Certificat disponible</p>
                      <p className="text-xs text-amber-600 dark:text-amber-400">Cliquez pour télécharger</p>
                    </div>
                    <Download className="w-4 h-4 text-amber-500 ml-auto group-hover:translate-y-0.5 transition-transform" />
                  </a>
                )}
              </>
            )}

            {/* ── SKILLS ── */}
            {activeTab === "skills" && detail.target_skills.length > 0 && (
              <div className="space-y-3">
                <p className="text-xs text-slate-400">Compétences que cette formation vise à développer</p>
                {detail.target_skills.map((s, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 bg-white dark:bg-slate-700/40 rounded-xl border border-slate-200 dark:border-slate-600">
                    <div className="w-9 h-9 rounded-lg bg-violet-50 dark:bg-violet-900/30 flex items-center justify-center flex-shrink-0">
                      <Brain className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm text-slate-800 dark:text-white">{s.skill_name}</p>
                      <p className="text-xs text-slate-400">{s.skill_category}</p>
                    </div>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300 flex-shrink-0">
                      Niveau {s.target_level} · {LEVEL_LABELS[s.target_level] ?? ""}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* ── SESSIONS ── */}
            {activeTab === "sessions" && (
              <div className="space-y-3">
                {detail.sessions.map(session => (
                  <div key={session.id} className="p-4 bg-white dark:bg-slate-700/40 rounded-xl border border-slate-200 dark:border-slate-600 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-sm text-slate-800 dark:text-white">{session.title}</p>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0 ${
                        session.status === "completed" ? "bg-emerald-50 text-emerald-700" :
                        session.status === "in_progress" ? "bg-indigo-50 text-indigo-700" :
                        session.status === "cancelled"  ? "bg-red-50 text-red-600" :
                        "bg-amber-50 text-amber-700"
                      }`}>{session.status}</span>
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                      <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{new Date(session.session_date).toLocaleDateString("fr-FR")}</span>
                      <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{session.start_time} – {session.end_time}</span>
                      {session.is_online ? (
                        <span className="flex items-center gap-1"><Globe className="w-3 h-3 text-indigo-500" />En ligne</span>
                      ) : session.location ? (
                        <span className="flex items-center gap-1"><MapPin className="w-3 h-3 text-teal-500" />{session.location}</span>
                      ) : null}
                    </div>
                    {session.is_online && session.meeting_link && (
                      <a href={session.meeting_link} target="_blank" rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20 px-3 py-1.5 rounded-lg hover:bg-indigo-100 transition-colors font-medium">
                        <Video className="w-3.5 h-3.5" /> Rejoindre la session
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* ── RESOURCES ── */}
            {activeTab === "resources" && (
              <div className="space-y-2">
                {detail.resources.length === 0 ? (
                  <div className="text-center py-8 text-slate-400">
                    <BookOpen className="w-10 h-10 mx-auto mb-2 opacity-40" />
                    <p className="text-sm">Aucune ressource disponible</p>
                  </div>
                ) : detail.resources.map(r => {
                  const RIcon = RESOURCE_ICON[r.type?.toLowerCase()] ?? FileText;
                  return (
                    <div key={r.id} className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-700/40 rounded-xl border border-slate-200 dark:border-slate-600">
                      <div className="w-9 h-9 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 flex items-center justify-center flex-shrink-0">
                        <RIcon className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                      </div>
                      <span className="text-sm font-medium text-slate-800 dark:text-white flex-1 truncate">{r.title}</span>
                      {r.url && (
                        <a href={r.url} target="_blank" rel="noopener noreferrer"
                          className="p-2 text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-lg transition-colors flex-shrink-0">
                          <Download className="w-4 h-4" />
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* ── FEEDBACK ── */}
            {activeTab === "feedback" && (
              <div className="space-y-5">
                {fbSent ? (
                  <div className="text-center py-8 space-y-3">
                    <ThumbsUp className="w-12 h-12 text-emerald-500 mx-auto" />
                    <p className="font-semibold text-slate-800 dark:text-white">Merci pour votre avis !</p>
                    <p className="text-sm text-slate-400">Votre retour a bien été enregistré.</p>
                  </div>
                ) : (
                  <>
                    <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-xl border border-amber-100 dark:border-amber-800">
                      <h4 className="font-semibold text-amber-900 dark:text-amber-100 text-sm mb-1">Évaluer la formation</h4>
                      <p className="text-xs text-amber-700 dark:text-amber-300">Votre retour aide à améliorer les futures formations.</p>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Note globale</label>
                      <StarRating value={feedback.rating} onChange={n => setFeedback(f => ({ ...f, rating: n }))} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Commentaire</label>
                      <textarea value={feedback.text} onChange={e => setFeedback(f => ({ ...f, text: e.target.value }))} rows={4}
                        placeholder="Partagez votre expérience : points forts, axes d'amélioration, impact sur votre travail…"
                        className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-xl text-sm bg-white dark:bg-slate-700 text-slate-800 dark:text-white resize-none focus:outline-none focus:ring-2 focus:ring-indigo-400 placeholder:text-slate-400" />
                    </div>
                    <button onClick={submitFeedback} disabled={submittingFb || feedback.rating === 0}
                      className="w-full py-3 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl text-sm font-bold hover:from-indigo-700 hover:to-violet-700 disabled:opacity-50 flex items-center justify-center gap-2">
                      {submittingFb ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <MessageSquare className="w-4 h-4" />}
                      Soumettre mon avis
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Formation Card ───────────────────────────────────────────────────────────
function FormationCard({ formation, onClick }: { formation: Formation; onClick: () => void }) {
  const cfg      = ENROLL_CFG[formation.enrollment_status] ?? ENROLL_CFG.not_started;
  const Ic       = cfg.icon;
  const typeCfg  = TYPE_CFG[formation.training_type] ?? TYPE_CFG.direct;
  const progColor = formation.progress >= 100 ? "bg-emerald-500" : formation.progress > 0 ? "bg-indigo-500" : "bg-slate-300";

  return (
    <div onClick={onClick}
      className={`bg-white dark:bg-slate-800 rounded-2xl border-2 p-5 cursor-pointer hover:shadow-lg transition-all hover:-translate-y-0.5 group ${cfg.border}`}>
      {/* Top */}
      <div className="flex items-start gap-3 mb-4">
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${cfg.bg}`}>
          <GraduationCap className={`w-5 h-5 ${cfg.color}`} />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-slate-900 dark:text-white text-sm leading-tight group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors line-clamp-2">{formation.title}</h3>
          {formation.trainer_name && (
            <div className="flex items-center gap-1.5 mt-1">
              <div className="w-5 h-5 rounded-full bg-gradient-to-br from-indigo-400 to-violet-500 flex items-center justify-center text-[9px] font-bold text-white overflow-hidden flex-shrink-0">
                {formation.trainer_avatar ? <img src={formation.trainer_avatar} className="w-full h-full object-cover" /> : formation.trainer_name[0]}
              </div>
              <p className="text-xs text-slate-400 truncate">{formation.trainer_name}</p>
            </div>
          )}
        </div>
        <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border flex-shrink-0 ${cfg.bg} ${cfg.border} ${cfg.color}`}>
          <Ic className="w-3 h-3" />{cfg.label}
        </span>
      </div>

      {/* Type + format badges */}
      <div className="flex flex-wrap gap-1.5 mb-3">
        <span className={`inline-flex items-center gap-0.5 text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 font-medium ${typeCfg.color}`}>
          {typeCfg.icon}{typeCfg.label}
        </span>
        {formation.format && FORMAT_ICON[formation.format] && (
          <span className="inline-flex items-center gap-0.5 text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500">
            {FORMAT_ICON[formation.format]}{formation.format}
          </span>
        )}
        {formation.target_skills.length > 0 && (
          <span className="inline-flex items-center gap-0.5 text-[10px] px-2 py-0.5 rounded-full bg-violet-50 dark:bg-violet-900/20 text-violet-600 dark:text-violet-400">
            <Brain className="w-2.5 h-2.5" />{formation.target_skills.length} compétence{formation.target_skills.length > 1 ? "s" : ""}
          </span>
        )}
      </div>

      {/* Progress */}
      <div className="space-y-1.5 mb-3">
        <div className="flex justify-between text-xs">
          <span className="text-slate-500">Progression</span>
          <span className={`font-bold ${formation.progress >= 100 ? "text-emerald-600" : "text-indigo-600"}`}>{formation.progress}%</span>
        </div>
        <ProgressBar value={formation.progress} color={progColor} />
      </div>

      {/* Dates */}
      {(formation.start_date || formation.end_date) && (
        <div className="flex gap-3 text-[11px] text-slate-400 mb-2">
          {formation.start_date && <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />Début {new Date(formation.start_date).toLocaleDateString("fr-FR")}</span>}
          {formation.end_date   && <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />Fin {new Date(formation.end_date).toLocaleDateString("fr-FR")}</span>}
        </div>
      )}

      {/* Score / Certificat */}
      {formation.final_score != null && (
        <div className="flex items-center gap-1.5 text-xs text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-900/20 px-2.5 py-1 rounded-lg mb-2">
          <Star className="w-3 h-3 fill-teal-500" /> Score : {formation.final_score}/100
        </div>
      )}
      {formation.certificate_url && (
        <div className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 px-2.5 py-1 rounded-lg mb-2">
          <Award className="w-3 h-3" /> Certificat disponible
        </div>
      )}

      <div className="flex justify-end mt-1">
        <span className="text-xs text-indigo-600 dark:text-indigo-400 font-medium flex items-center gap-0.5 group-hover:gap-1.5 transition-all">
          Voir les détails <ChevronRight className="w-3.5 h-3.5" />
        </span>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function EmployeeFormationsPage() {
  const { token } = useAuth();
  const [formations, setFormations]   = useState<Formation[]>([]);
  const [loading, setLoading]         = useState(true);
  const [stats, setStats]             = useState({ total: 0, completed: 0, in_progress: 0, not_started: 0, avg_progress: 0 });
  const [search, setSearch]           = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterType, setFilterType]   = useState("all");
  const [selectedId, setSelectedId]   = useState<number | null>(null);

  const fetchData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res  = await fetch(`${API_BASE}/employee/formations`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setFormations(data.formations ?? []);
      setStats(data.stats ?? { total: 0, completed: 0, in_progress: 0, not_started: 0, avg_progress: 0 });
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const filtered = formations.filter(f => {
    if (filterStatus !== "all") {
      const normalizedStatus = f.enrollment_status === "confirmed" ? "in_progress" : f.enrollment_status;
      if (normalizedStatus !== filterStatus) return false;
    }
    if (filterType !== "all" && f.training_type !== filterType) return false;
    if (search && !f.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  if (loading) return (
    <div className="p-6 flex items-center justify-center min-h-[400px]">
      <div className="text-center space-y-3">
        <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm text-slate-500">Chargement de vos formations…</p>
      </div>
    </div>
  );

  return (
    <div className="p-4 lg:p-6 space-y-6 ">
      {selectedId !== null && token && (
        <DetailModal enrollmentId={selectedId} onClose={() => setSelectedId(null)} token={token} />
      )}

      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Mes Formations</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {formations.length} formation{formations.length > 1 ? "s" : ""} inscrite{formations.length > 1 ? "s" : ""}
          </p>
        </div>
        <button onClick={fetchData} className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-400 hover:text-indigo-600 transition-colors">
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: "Total",         value: stats.total,       icon: GraduationCap, color: "text-indigo-600",  bg: "bg-indigo-50 dark:bg-indigo-900/20" },
          { label: "En cours",      value: stats.in_progress, icon: Play,          color: "text-violet-600",  bg: "bg-violet-50 dark:bg-violet-900/20" },
          { label: "Terminées",     value: stats.completed,   icon: CheckCircle2,  color: "text-emerald-600", bg: "bg-emerald-50 dark:bg-emerald-900/20" },
          { label: "Non démarrées", value: stats.not_started, icon: Clock,         color: "text-slate-500",   bg: "bg-slate-100 dark:bg-slate-700" },
          { label: "Progression moy.", value: `${stats.avg_progress}%`, icon: Target, color: "text-amber-600", bg: "bg-amber-50 dark:bg-amber-900/20" },
        ].map((k, i) => (
          <div key={i} className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 flex items-center gap-2.5">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${k.bg}`}>
              <k.icon className={`w-4 h-4 ${k.color}`} />
            </div>
            <div>
              <p className={`text-lg font-bold ${k.color}`}>{k.value}</p>
              <p className="text-[10px] text-slate-400 leading-tight">{k.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher une formation…"
            className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-400 placeholder:text-slate-400" />
        </div>
        <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
          {[
            { id: "all",         label: "Toutes" },
            { id: "in_progress", label: "En cours" },
            { id: "completed",   label: "Terminées" },
            { id: "not_started", label: "À démarrer" },
          ].map(f => (
            <button key={f.id} onClick={() => setFilterStatus(f.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${filterStatus === f.id ? "bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}>
              {f.label}
            </button>
          ))}
        </div>
        <select value={filterType} onChange={e => setFilterType(e.target.value)}
          className="px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-600 dark:text-slate-300 focus:outline-none">
          <option value="all">Tous les types</option>
          {Object.entries(TYPE_CFG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-12 text-center">
          <GraduationCap className="w-14 h-14 text-slate-300 mx-auto mb-4" />
          <p className="text-slate-600 dark:text-slate-300 font-semibold">Aucune formation trouvée</p>
          <p className="text-slate-400 text-sm mt-1">
            {formations.length === 0
              ? "Aucune formation ne vous a encore été assignée. Votre responsable RH vous notifiera lorsqu'une formation sera disponible."
              : "Modifiez les filtres pour voir d'autres formations."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(f => (
            <FormationCard key={f.enrollment_id} formation={f} onClick={() => setSelectedId(f.enrollment_id)} />
          ))}
        </div>
      )}
    </div>
  );
}