import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../../contexts/AuthContext";
import {
  Search, Filter, ChevronDown, DollarSign, Clock, Target,
  Brain, Eye, Send, TrendingUp, TrendingDown, ArrowUpDown,
  Globe, RefreshCw, CheckCircle2, X, AlertCircle, Bell,
  Users, Star, Award, MessageSquare, FileText, Calendar,
  Zap, ChevronRight, UserCheck, MapPin, Video, BookOpen,
  ThumbsDown, ThumbsUp, BarChart3
} from "lucide-react";

type TrainingType = "mobilite_verticale" | "mobilite_horizontale" | "baisse_performance";
type Priority     = "LOW" | "MEDIUM" | "HIGH" | "VERY_HIGH";

interface TargetSkill { skill_name: string; target_level: number; skill_category: string }
interface EmployeePreview { name: string; avatar_url: string | null; job_title: string }

interface Mission {
  id: number; title: string; description: string;
  training_type: TrainingType; priority: Priority;
  objectives: string; expected_outcomes: string; prerequisites: string;
  format: "presentiel" | "distanciel" | "hybride";
  deadline: string; posted_at: string; budget: number;
  estimated_hours: number; max_participants: number; status: string;
  view_count: number; company_name: string;
  assigned_trainer_id: number | null; trainer_name: string;
  employee_count: number; total_proposals: number;
  my_proposal_id: number | null; my_proposal_status: string | null;
  required_skills: TargetSkill[];
  employee_previews: EmployeePreview[];
}

interface ProposeForm {
  cover_letter: string; approach: string;
  proposed_budget: string; proposed_hours: string;
  proposed_start_date: string; proposed_end_date: string;
}

interface Toast { id: string; type: "success"|"error"|"info"|"warning"; message: string }

const API_BASE = "http://localhost:5000";

const TYPE_CFG: Record<TrainingType, { label: string; icon: React.ReactNode; color: string; bg: string; border: string }> = {
  mobilite_verticale:   { label: "Mobilité Verticale",   icon: <TrendingUp className="w-3.5 h-3.5" />,  color: "text-indigo-700 dark:text-indigo-300", bg: "bg-indigo-50 dark:bg-indigo-900/30",  border: "border-indigo-200 dark:border-indigo-700" },
  mobilite_horizontale: { label: "Mobilité Horizontale", icon: <ArrowUpDown className="w-3.5 h-3.5" />, color: "text-violet-700 dark:text-violet-300", bg: "bg-violet-50 dark:bg-violet-900/30",  border: "border-violet-200 dark:border-violet-700" },
  baisse_performance:   { label: "Baisse de Performance",icon: <TrendingDown className="w-3.5 h-3.5" />,color: "text-amber-700 dark:text-amber-300",   bg: "bg-amber-50 dark:bg-amber-900/30",   border: "border-amber-200 dark:border-amber-700" },
};
const PRIO_CFG: Record<Priority, { label: string; color: string; bg: string }> = {
  LOW:       { label: "Basse",      color: "text-emerald-700 dark:text-emerald-300", bg: "bg-emerald-50 dark:bg-emerald-900/20" },
  MEDIUM:    { label: "Moyenne",    color: "text-amber-700 dark:text-amber-300",     bg: "bg-amber-50 dark:bg-amber-900/20" },
  HIGH:      { label: "Haute",      color: "text-orange-700 dark:text-orange-300",   bg: "bg-orange-50 dark:bg-orange-900/20" },
  VERY_HIGH: { label: "Très haute", color: "text-red-700 dark:text-red-300",         bg: "bg-red-50 dark:bg-red-900/20" },
};
const FORMAT_CFG = {
  presentiel:  { label: "Présentiel",  icon: <MapPin className="w-3.5 h-3.5" />,    color: "text-teal-700", bg: "bg-teal-50" },
  distanciel:  { label: "Distanciel",  icon: <Video className="w-3.5 h-3.5" />,     color: "text-blue-700", bg: "bg-blue-50" },
  hybride:     { label: "Hybride",     icon: <Globe className="w-3.5 h-3.5" />,     color: "text-violet-700", bg: "bg-violet-50" },
};
const LEVEL_LABELS: Record<number, string> = { 1:"Débutant", 2:"Basique", 3:"Intermédiaire", 4:"Avancé", 5:"Expert" };

function uid() { return Math.random().toString(36).slice(2, 9); }

function Avatar({ name, url, size = "sm" }: { name: string; url?: string | null; size?: "xs"|"sm"|"md" }) {
  const sz = { xs: "w-6 h-6 text-[9px]", sm: "w-8 h-8 text-xs", md: "w-10 h-10 text-sm" }[size];
  return (
    <div className={`${sz} rounded-full bg-gradient-to-br from-indigo-400 to-violet-500 flex items-center justify-center text-white font-bold overflow-hidden flex-shrink-0 ring-2 ring-white dark:ring-slate-800`}>
      {url ? <img src={url} alt={name} className="w-full h-full object-cover" /> : name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase()}
    </div>
  );
}

// ─── ProposeModal ─────────────────────────────────────────────────────────────
function ProposeModal({ mission, token, onClose, onSuccess }: {
  mission: Mission; token: string;
  onClose: () => void; onSuccess: () => void;
}) {
  const [form, setForm] = useState<ProposeForm>({
    cover_letter: "", approach: "",
    proposed_budget: mission.budget ? String(mission.budget) : "",
    proposed_hours: mission.estimated_hours ? String(mission.estimated_hours) : "",
    proposed_start_date: mission.deadline ? "" : "",
    proposed_end_date: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [activeTab, setActiveTab]   = useState<"info"|"form">("info");

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/marketplace/missions/${mission.id}/propose`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          proposed_budget: form.proposed_budget ? +form.proposed_budget : null,
          proposed_hours:  form.proposed_hours  ? +form.proposed_hours  : null,
        }),
      });
      if (res.ok) { onSuccess(); }
      else {
        const d = await res.json();
        alert(d.error ?? "Erreur lors de la soumission");
      }
    } finally { setSubmitting(false); }
  };

  const typeCfg = TYPE_CFG[mission.training_type];
  const prioCfg = PRIO_CFG[mission.priority];

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="p-5 border-b border-slate-200 dark:border-slate-700 flex-shrink-0">
          <div className="flex items-start justify-between mb-3">
            <div className="flex-1 min-w-0 pr-3">
              <h3 className="font-bold text-slate-900 dark:text-white leading-tight">{mission.title}</h3>
              <p className="text-sm text-slate-500 mt-0.5">{mission.company_name}</p>
            </div>
            <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700 flex-shrink-0">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-medium ${typeCfg.bg} ${typeCfg.color}`}>{typeCfg.icon}{typeCfg.label}</span>
            <span className={`text-xs px-2.5 py-1 rounded-full font-semibold ${prioCfg.bg} ${prioCfg.color}`}>{prioCfg.label}</span>
            {mission.format && FORMAT_CFG[mission.format] && (
              <span className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-medium ${FORMAT_CFG[mission.format].bg} ${FORMAT_CFG[mission.format].color} dark:bg-opacity-20`}>
                {FORMAT_CFG[mission.format].icon}{FORMAT_CFG[mission.format].label}
              </span>
            )}
          </div>
          {/* Tabs */}
          <div className="flex gap-1 bg-slate-100 dark:bg-slate-700 p-1 rounded-xl mt-3 w-fit">
            {(["info","form"] as const).map(t => (
              <button key={t} onClick={() => setActiveTab(t)}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${activeTab === t ? "bg-white dark:bg-slate-600 text-indigo-600 shadow-sm" : "text-slate-500"}`}>
                {t === "info" ? "Détails mission" : "Soumettre offre"}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {activeTab === "info" ? (
            <>
              {/* Grid méta */}
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: "Budget",          value: `${mission.budget.toLocaleString()} €`,         icon: <DollarSign className="w-4 h-4 text-emerald-500" /> },
                  { label: "Heures estimées", value: mission.estimated_hours ? `${mission.estimated_hours}h` : "—", icon: <Clock className="w-4 h-4 text-indigo-500" /> },
                  { label: "Participants",    value: `${mission.employee_count} employé(s)`,          icon: <Users className="w-4 h-4 text-violet-500" /> },
                  { label: "Deadline",        value: mission.deadline || "—",                         icon: <Calendar className="w-4 h-4 text-amber-500" /> },
                  { label: "Propositions",    value: `${mission.total_proposals ?? 0} reçues`,        icon: <MessageSquare className="w-4 h-4 text-slate-500" /> },
                  { label: "Vues",            value: `${mission.view_count ?? 0} formateurs`,         icon: <Eye className="w-4 h-4 text-slate-400" /> },
                ].map(({ label, value, icon }) => (
                  <div key={label} className="bg-slate-50 dark:bg-slate-700/50 rounded-xl p-3 flex items-center gap-2.5">
                    {icon}
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase tracking-wide">{label}</p>
                      <p className="text-sm font-semibold text-slate-800 dark:text-white">{value}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Description */}
              {mission.description && (
                <div>
                  <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Description</h4>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{mission.description}</p>
                </div>
              )}

              {/* Objectifs */}
              {mission.objectives && (
                <div>
                  <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Objectifs pédagogiques</h4>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed bg-indigo-50 dark:bg-indigo-900/20 rounded-xl p-3">{mission.objectives}</p>
                </div>
              )}

              {/* Résultats attendus */}
              {mission.expected_outcomes && (
                <div>
                  <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Résultats attendus</h4>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed bg-emerald-50 dark:bg-emerald-900/20 rounded-xl p-3">{mission.expected_outcomes}</p>
                </div>
              )}

              {/* Prérequis */}
              {mission.prerequisites && (
                <div>
                  <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Prérequis</h4>
                  <p className="text-sm text-slate-600 dark:text-slate-300 bg-amber-50 dark:bg-amber-900/20 rounded-xl p-3">{mission.prerequisites}</p>
                </div>
              )}

              {/* Compétences ciblées */}
              {mission.required_skills.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Compétences à développer</h4>
                  <div className="flex flex-wrap gap-2">
                    {mission.required_skills.map((s, i) => (
                      <div key={i} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300 text-xs rounded-full border border-violet-200 dark:border-violet-700">
                        <Brain className="w-3 h-3" />
                        <span>{s.skill_name}</span>
                        <span className="text-violet-400">· {LEVEL_LABELS[s.target_level] ?? s.target_level}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Employés (anonymisés si confidentiel) */}
              {mission.employee_previews.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Participants</h4>
                  <div className="flex flex-wrap gap-2">
                    {mission.employee_previews.map((e, i) => (
                      <div key={i} className="flex items-center gap-2 bg-slate-50 dark:bg-slate-700/40 rounded-xl px-3 py-1.5">
                        <Avatar name={e.name} url={e.avatar_url} size="xs" />
                        <div>
                          <p className="text-xs font-medium text-slate-700 dark:text-slate-300">{e.name}</p>
                          <p className="text-[10px] text-slate-400">{e.job_title}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button onClick={() => setActiveTab("form")}
                className="w-full py-3 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl text-sm font-semibold hover:from-indigo-700 hover:to-violet-700 flex items-center justify-center gap-2">
                <Send className="w-4 h-4" /> Soumettre une offre pour cette mission
              </button>
            </>
          ) : (
            /* Form d'offre */
            <div className="space-y-4">
              <div className="p-4 bg-indigo-50 dark:bg-indigo-900/20 rounded-xl border border-indigo-100 dark:border-indigo-800 text-sm text-indigo-700 dark:text-indigo-300 flex items-start gap-2">
                <Zap className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <p>Votre offre sera transmise au RH. Il choisira parmi les propositions reçues.</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Budget proposé (€)</label>
                  <input type="number" value={form.proposed_budget} onChange={e => setForm(f => ({ ...f, proposed_budget: e.target.value }))}
                    placeholder={String(mission.budget)}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-xl text-sm bg-white dark:bg-slate-700 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-400" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Heures proposées</label>
                  <input type="number" value={form.proposed_hours} onChange={e => setForm(f => ({ ...f, proposed_hours: e.target.value }))}
                    placeholder={String(mission.estimated_hours)}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-xl text-sm bg-white dark:bg-slate-700 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-400" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Date de début proposée</label>
                  <input type="date" value={form.proposed_start_date} onChange={e => setForm(f => ({ ...f, proposed_start_date: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-xl text-sm bg-white dark:bg-slate-700 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-400" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Date de fin proposée</label>
                  <input type="date" value={form.proposed_end_date} onChange={e => setForm(f => ({ ...f, proposed_end_date: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-xl text-sm bg-white dark:bg-slate-700 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-400" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Lettre de motivation / Présentation</label>
                <textarea value={form.cover_letter} onChange={e => setForm(f => ({ ...f, cover_letter: e.target.value }))} rows={4}
                  placeholder="Présentez votre expérience, pourquoi vous êtes le bon formateur pour cette mission…"
                  className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-xl text-sm bg-white dark:bg-slate-700 text-slate-800 dark:text-white resize-none focus:outline-none focus:ring-2 focus:ring-indigo-400" />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Approche pédagogique</label>
                <textarea value={form.approach} onChange={e => setForm(f => ({ ...f, approach: e.target.value }))} rows={3}
                  placeholder="Décrivez votre méthode : présentations, ateliers, mises en situation, évaluations…"
                  className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-xl text-sm bg-white dark:bg-slate-700 text-slate-800 dark:text-white resize-none focus:outline-none focus:ring-2 focus:ring-indigo-400" />
              </div>

              <button onClick={handleSubmit} disabled={submitting}
                className="w-full py-3 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl text-sm font-bold hover:from-indigo-700 hover:to-violet-700 disabled:opacity-50 flex items-center justify-center gap-2">
                {submitting ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Send className="w-4 h-4" />}
                {submitting ? "Envoi en cours…" : "Envoyer l'offre"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── RefuseModal ──────────────────────────────────────────────────────────────
function RefuseModal({ missionId, token, onClose, onSuccess }: {
  missionId: number; token: string; onClose: () => void; onSuccess: () => void;
}) {
  const [reason, setReason]       = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    setSubmitting(true);
    await fetch(`${API_BASE}/marketplace/missions/${missionId}/refuse`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    });
    setSubmitting(false);
    onSuccess();
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-sm p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center flex-shrink-0">
            <ThumbsDown className="w-5 h-5 text-red-500" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 dark:text-white">Refuser la mission</h3>
            <p className="text-xs text-slate-400">Précisez un motif (optionnel)</p>
          </div>
        </div>
        <textarea value={reason} onChange={e => setReason(e.target.value)} rows={3}
          placeholder="Ex: Pas dans mon domaine de compétence, indisponible à ces dates…"
          className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-xl text-sm bg-white dark:bg-slate-700 text-slate-800 dark:text-white resize-none focus:outline-none focus:ring-2 focus:ring-red-300" />
        <div className="flex gap-2">
          <button onClick={onClose} className="flex-1 py-2 bg-slate-100 dark:bg-slate-700 text-slate-600 rounded-xl text-sm font-medium">Annuler</button>
          <button onClick={handleSubmit} disabled={submitting}
            className="flex-1 py-2 bg-red-500 text-white rounded-xl text-sm font-semibold hover:bg-red-600 disabled:opacity-50 flex items-center justify-center gap-1">
            {submitting ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <ThumbsDown className="w-4 h-4" />}
            Refuser
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function MarketplacePage() {
  const { token } = useAuth();

  const [missions, setMissions]       = useState<Mission[]>([]);
  const [loading, setLoading]         = useState(true);
  const [refreshing, setRefreshing]   = useState(false);
  const [toasts, setToasts]           = useState<Toast[]>([]);
  const [searchTerm, setSearchTerm]   = useState("");
  const [typeFilter, setTypeFilter]   = useState("all");
  const [prioFilter, setPrioFilter]   = useState("all");
  const [minBudget, setMinBudget]     = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [selectedMission, setSelectedMission] = useState<Mission | null>(null);
  const [refuseTarget, setRefuseTarget]       = useState<number | null>(null);

  const toast = useCallback((type: Toast["type"], msg: string) => {
    const id = uid();
    setToasts(p => [...p, { id, type, message: msg }]);
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 4500);
  }, []);

  const fetchMissions = useCallback(async (refresh = false) => {
    if (!token) return;
    refresh ? setRefreshing(true) : setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchTerm)   params.set("search",        searchTerm);
      if (typeFilter !== "all") params.set("training_type", typeFilter);
      if (prioFilter !== "all") params.set("priority",      prioFilter);
      if (minBudget)    params.set("min_budget",    minBudget);

      const res = await fetch(`${API_BASE}/marketplace/missions?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setMissions(data.missions ?? []);
    } catch { toast("error", "Impossible de charger le marketplace"); }
    finally { setLoading(false); setRefreshing(false); }
  }, [token, searchTerm, typeFilter, prioFilter, minBudget, toast]);

  useEffect(() => { fetchMissions(); }, [token]);

  const handleAcceptDirect = async (mid: number) => {
    await fetch(`${API_BASE}/marketplace/missions/${mid}/accept`, {
      method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ message: "J'accepte cette mission." }),
    });
    toast("success", "Mission acceptée — les employés ont été notifiés !");
    fetchMissions(true);
  };

  const stats = {
    total:      missions.length,
    available:  missions.filter(m => !m.my_proposal_id && m.status === "pending").length,
    proposed:   missions.filter(m => m.my_proposal_id && m.my_proposal_status === "pending").length,
    accepted:   missions.filter(m => m.my_proposal_status === "accepted").length,
  };

  if (loading) return (
    <div className="p-6 flex items-center justify-center min-h-[400px]">
      <div className="text-center space-y-3">
        <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm text-slate-500">Chargement du marketplace…</p>
      </div>
    </div>
  );

  return (
    <div className="p-4 lg:p-6 space-y-6">
      {/* Toasts */}
      <div className="fixed top-4 right-4 z-50 space-y-2 pointer-events-none">
        {toasts.map(t => (
          <div key={t.id} className={`pointer-events-auto px-4 py-3 rounded-xl shadow-xl flex items-center gap-2 text-white text-sm font-medium max-w-sm ${
            t.type === "success" ? "bg-emerald-500" : t.type === "error" ? "bg-red-500" : t.type === "warning" ? "bg-amber-500" : "bg-indigo-500"
          }`}>
            {t.type === "success" ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            {t.message}
          </div>
        ))}
      </div>

      {/* Modals */}
      {selectedMission && token && (
        <ProposeModal mission={selectedMission} token={token}
          onClose={() => setSelectedMission(null)}
          onSuccess={() => { setSelectedMission(null); fetchMissions(true); toast("success", "Offre soumise avec succès !"); }}
        />
      )}
      {refuseTarget && token && (
        <RefuseModal missionId={refuseTarget} token={token}
          onClose={() => setRefuseTarget(null)}
          onSuccess={() => { setRefuseTarget(null); fetchMissions(true); toast("info", "Mission refusée"); }}
        />
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Marketplace des missions</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-0.5">Formations publiées par les RH — postulez ou acceptez directement</p>
        </div>
        <button onClick={() => fetchMissions(true)} disabled={refreshing}
          className="self-start sm:self-auto p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-indigo-600">
          <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Missions disponibles", value: stats.available, color: "text-indigo-600", bg: "bg-indigo-50 dark:bg-indigo-900/20", icon: Globe },
          { label: "Mes offres soumises",  value: stats.proposed,  color: "text-amber-600",  bg: "bg-amber-50 dark:bg-amber-900/20",   icon: Send },
          { label: "Missions acceptées",   value: stats.accepted,  color: "text-emerald-600",bg: "bg-emerald-50 dark:bg-emerald-900/20",icon: CheckCircle2 },
          { label: "Total marketplace",    value: stats.total,     color: "text-slate-600",  bg: "bg-slate-50 dark:bg-slate-700",       icon: BarChart3 },
        ].map(({ label, value, color, bg, icon: Icon }) => (
          <div key={label} className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 flex items-center gap-3">
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${bg}`}><Icon className={`w-4 h-4 ${color}`} /></div>
            <div><p className={`text-xl font-bold ${color}`}>{value}</p><p className="text-xs text-slate-500">{label}</p></div>
          </div>
        ))}
      </div>

      {/* Search + Filters */}
      <div className="space-y-3">
        <div className="flex gap-2 flex-wrap items-center">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="Titre, compétence, entreprise…"
              onKeyDown={e => e.key === "Enter" && fetchMissions()}
              className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-400 placeholder:text-slate-400" />
          </div>
          <button onClick={() => setShowFilters(f => !f)}
            className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-sm font-medium transition-all ${showFilters ? "bg-indigo-600 text-white border-indigo-600" : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"}`}>
            <Filter className="w-4 h-4" /> Filtres {showFilters ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
          </button>
          <button onClick={() => fetchMissions()}
            className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700">Rechercher</button>
        </div>

        {showFilters && (
          <div className="flex flex-wrap gap-3 p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Type de formation</label>
              <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)}
                className="px-3 py-1.5 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-700 dark:text-slate-300">
                <option value="all">Tous les types</option>
                {Object.entries(TYPE_CFG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Priorité</label>
              <select value={prioFilter} onChange={e => setPrioFilter(e.target.value)}
                className="px-3 py-1.5 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-700 dark:text-slate-300">
                <option value="all">Toutes</option>
                {Object.entries(PRIO_CFG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Budget minimum (€)</label>
              <input type="number" value={minBudget} onChange={e => setMinBudget(e.target.value)} placeholder="Ex: 2000"
                className="w-28 px-3 py-1.5 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-700 dark:text-slate-300" />
            </div>
          </div>
        )}
      </div>

      {/* Mission cards */}
      {missions.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-12 text-center">
          <Globe className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500 font-medium">Aucune mission disponible</p>
          <p className="text-sm text-slate-400 mt-1">Les RH n'ont pas encore publié de formations ou votre recherche ne correspond à aucun résultat.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {missions.map(m => {
            const typeCfg = TYPE_CFG[m.training_type];
            const prioCfg = PRIO_CFG[m.priority];
            const hasProposed = !!m.my_proposal_id;
            const isAccepted  = m.my_proposal_status === "accepted";
            const isAssigned  = m.assigned_trainer_id !== null;

            return (
              <div key={m.id} className={`bg-white dark:bg-slate-800 rounded-2xl border-2 p-5 transition-all hover:shadow-lg ${
                isAccepted ? "border-emerald-300 dark:border-emerald-700" :
                hasProposed ? "border-amber-200 dark:border-amber-700" :
                "border-slate-200 dark:border-slate-700 hover:border-indigo-200 dark:hover:border-indigo-700"
              }`}>
                <div className="flex flex-col lg:flex-row gap-4">
                  <div className="flex-1 min-w-0 space-y-3">
                    {/* Top row */}
                    <div className="flex flex-wrap items-start gap-2">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-slate-900 dark:text-white">{m.title}</h3>
                        <p className="text-sm text-slate-500 mt-0.5">{m.company_name}</p>
                      </div>
                      {isAccepted && (
                        <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 font-semibold flex items-center gap-1 flex-shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Mission acceptée
                        </span>
                      )}
                      {hasProposed && !isAccepted && (
                        <span className="text-xs px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300 font-semibold flex items-center gap-1 flex-shrink-0">
                          <Bell className="w-3 h-3 animate-pulse" /> Offre soumise
                        </span>
                      )}
                    </div>

                    {/* Badges */}
                    <div className="flex flex-wrap gap-2">
                      <span className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-medium ${typeCfg.bg} ${typeCfg.color}`}>{typeCfg.icon}{typeCfg.label}</span>
                      <span className={`text-xs px-2.5 py-1 rounded-full font-semibold ${prioCfg.bg} ${prioCfg.color}`}>{prioCfg.label}</span>
                      {m.format && FORMAT_CFG[m.format] && (
                        <span className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-medium ${FORMAT_CFG[m.format].bg} ${FORMAT_CFG[m.format].color}`}>
                          {FORMAT_CFG[m.format].icon}{FORMAT_CFG[m.format].label}
                        </span>
                      )}
                    </div>

                    {/* Description */}
                    {m.description && <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{m.description}</p>}

                    {/* Skills */}
                    {m.required_skills.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {m.required_skills.slice(0, 5).map((s, i) => (
                          <span key={i} className="inline-flex items-center gap-1 px-2 py-0.5 bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300 text-[11px] rounded-full">
                            <Brain className="w-2.5 h-2.5" />{s.skill_name}
                          </span>
                        ))}
                        {m.required_skills.length > 5 && <span className="text-[11px] text-slate-400">+{m.required_skills.length - 5}</span>}
                      </div>
                    )}

                    {/* Meta */}
                    <div className="flex flex-wrap gap-4 text-xs text-slate-500">
                      <span className="flex items-center gap-1"><DollarSign className="w-3.5 h-3.5 text-emerald-500" />{m.budget.toLocaleString()} €</span>
                      {m.estimated_hours > 0 && <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-indigo-500" />{m.estimated_hours}h</span>}
                      {m.deadline && <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-amber-500" />Deadline : {m.deadline}</span>}
                      <span className="flex items-center gap-1.5">
                        <div className="flex -space-x-1">
                          {m.employee_previews.slice(0, 3).map((e, i) => <Avatar key={i} name={e.name} url={e.avatar_url} size="xs" />)}
                        </div>
                        {m.employee_count} employé{m.employee_count > 1 ? "s" : ""}
                      </span>
                      {m.total_proposals > 0 && <span className="flex items-center gap-1"><MessageSquare className="w-3.5 h-3.5" />{m.total_proposals} proposition{m.total_proposals > 1 ? "s" : ""}</span>}
                      <span className="flex items-center gap-1"><Eye className="w-3.5 h-3.5" />{m.view_count ?? 0} vues</span>
                    </div>

                    {/* Assigned trainer notice */}
                    {isAssigned && m.trainer_name && !isAccepted && (
                      <div className="inline-flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-900/20 px-3 py-1.5 rounded-full">
                        <UserCheck className="w-3.5 h-3.5" /> Formateur désigné : {m.trainer_name}
                      </div>
                    )}
                  </div>

                  {/* Action buttons */}
                  <div className="flex lg:flex-col gap-2 flex-shrink-0">
                    <button onClick={() => setSelectedMission(m)}
                      className="flex items-center gap-1.5 px-4 py-2 bg-slate-50 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl text-sm font-medium hover:bg-indigo-50 hover:text-indigo-600 transition-colors border border-slate-200 dark:border-slate-600">
                      <Eye className="w-4 h-4" /> Détails
                    </button>

                    {!hasProposed && !isAssigned && m.status === "pending" && (
                      <>
                        <button onClick={() => setSelectedMission(m)}
                          className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl text-sm font-semibold hover:from-indigo-700 hover:to-violet-700">
                          <Send className="w-4 h-4" /> Proposer
                        </button>
                        <button onClick={() => setRefuseTarget(m.id)}
                          className="flex items-center gap-1.5 px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-500 rounded-xl text-sm font-medium hover:bg-red-50 hover:text-red-500 transition-colors">
                          <ThumbsDown className="w-4 h-4" /> Refuser
                        </button>
                      </>
                    )}

                    {isAssigned && m.trainer_name && !isAccepted && m.assigned_trainer_id && (
                      <>
                        <button onClick={() => handleAcceptDirect(m.id)}
                          className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white rounded-xl text-sm font-semibold hover:bg-emerald-700">
                          <ThumbsUp className="w-4 h-4" /> Accepter
                        </button>
                        <button onClick={() => setRefuseTarget(m.id)}
                          className="flex items-center gap-1.5 px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-500 rounded-xl text-sm font-medium hover:bg-red-50 hover:text-red-500">
                          <ThumbsDown className="w-4 h-4" /> Refuser
                        </button>
                      </>
                    )}

                    {hasProposed && (
                      <span className="text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 px-3 py-1.5 rounded-xl text-center font-medium">
                        Offre en cours d'examen
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}