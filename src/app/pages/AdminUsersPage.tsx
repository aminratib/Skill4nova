import { useState, useEffect, useCallback } from "react";
import {
  Users, Search, Filter, MoreVertical, Shield, UserCheck,
  GraduationCap, Briefcase, RefreshCw, X,
  CheckCircle2, XCircle, Clock, Mail, Building2,
  ChevronLeft, ChevronRight, Trash2, Eye, Edit3,
  AlertTriangle, BookOpen, Award,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";

const API_BASE = (import.meta as any).env?.VITE_API_BASE_URL ?? "http://localhost:5000";

interface User {
  id: number;
  name: string;
  email: string;
  role: string;
  status: string;
  company_name: string;
  company_id?: number;
  created_at: string;
  avatar_url?: string;
  job_title?: string;
  department?: string;
}

interface UserDetail extends User {
  employee?: any;
  trainer?: any;
  skills?: any[];
  score?: number;
  trainings?: any[];
  certifications?: any[];
}

const ROLE_CONFIG: Record<string, { label: string; color: string; icon: any; gradient: string }> = {
  ADMIN:      { label: "Admin",      icon: Shield,       gradient: "from-rose-500 to-pink-600",    color: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/20 dark:text-rose-300 dark:border-rose-800" },
  HR_MANAGER: { label: "Resp. RH",  icon: UserCheck,    gradient: "from-indigo-500 to-blue-600",  color: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-900/20 dark:text-indigo-300 dark:border-indigo-800" },
  TRAINER:    { label: "Formateur", icon: GraduationCap, gradient: "from-violet-500 to-purple-600",color: "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-900/20 dark:text-violet-300 dark:border-violet-800" },
  EMPLOYEE:   { label: "Employé",   icon: Briefcase,    gradient: "from-emerald-500 to-teal-600", color: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-300 dark:border-emerald-800" },
};

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any; dot: string }> = {
  active:   { label: "Actif",      icon: CheckCircle2, dot: "bg-emerald-400", color: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-300 dark:border-emerald-800" },
  pending:  { label: "En attente", icon: Clock,        dot: "bg-amber-400",   color: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-300 dark:border-amber-800" },
  inactive: { label: "Inactif",    icon: XCircle,      dot: "bg-slate-400",   color: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-700 dark:text-slate-400 dark:border-slate-600" },
};

const AVATAR_GRADIENTS = [
  "from-indigo-400 to-violet-500","from-emerald-400 to-teal-500",
  "from-rose-400 to-pink-500",    "from-amber-400 to-orange-500",
  "from-sky-400 to-blue-500",     "from-fuchsia-400 to-pink-500",
];

function Avatar({ user, size = "md" }: { user: { id: number; name: string; avatar_url?: string }; size?: "sm" | "md" | "lg" }) {
  const sizes = { sm: "w-7 h-7 text-[10px]", md: "w-9 h-9 text-xs", lg: "w-14 h-14 text-base" };
  const grad = AVATAR_GRADIENTS[user.id % AVATAR_GRADIENTS.length];
  const initials = user.name?.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase() || "?";
  if (user.avatar_url) {
    return <img src={user.avatar_url} alt={user.name} className={`${sizes[size]} rounded-full object-cover ring-2 ring-white dark:ring-slate-800 flex-shrink-0`} />;
  }
  return (
    <div className={`${sizes[size]} rounded-full bg-gradient-to-br ${grad} flex items-center justify-center text-white font-bold flex-shrink-0 ring-2 ring-white dark:ring-slate-800`}>
      {initials}
    </div>
  );
}

function ScoreRing({ score, size = 44 }: { score: number; size?: number }) {
  const r = 17; const circ = 2 * Math.PI * r;
  const col = score >= 80 ? "#10b981" : score >= 60 ? "#f59e0b" : "#ef4444";
  return (
    <svg width={size} height={size} viewBox="0 0 40 40">
      <circle cx="20" cy="20" r={r} fill="none" stroke="currentColor" strokeWidth="4" className="text-slate-100 dark:text-slate-700" />
      <circle cx="20" cy="20" r={r} fill="none" stroke={col} strokeWidth="4"
        strokeDasharray={`${(score / 100) * circ} ${circ}`} strokeLinecap="round"
        transform="rotate(-90 20 20)" style={{ transition: "stroke-dasharray .5s ease" }} />
      <text x="20" y="24" textAnchor="middle" fontSize="8" fontWeight="700" fill={col}>{score}%</text>
    </svg>
  );
}

// ── Toast ─────────────────────────────────────────────────────────────────────
function Toast({ message, type, onClose }: { message: string; type: "success" | "error"; onClose: () => void }) {
  useEffect(() => { const t = setTimeout(onClose, 3500); return () => clearTimeout(t); }, [onClose]);
  return (
    <div className={`fixed bottom-5 right-5 z-[60] flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium
      ${type === "success" ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-700"
        : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-700"}`}>
      {type === "success" ? <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> : <AlertTriangle className="w-4 h-4 flex-shrink-0" />}
      {message}
      <button onClick={onClose} className="ml-1 opacity-60 hover:opacity-100"><X className="w-3.5 h-3.5" /></button>
    </div>
  );
}

// ── User Detail Drawer ──────────────────────────────────────────────────────
function UserDrawer({ userId, onClose, token, onUpdate, onToast }: {
  userId: number; onClose: () => void; token: string; onUpdate: () => void;
  onToast: (msg: string, type: "success" | "error") => void;
}) {
  const [detail, setDetail] = useState<UserDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState<Partial<User>>({});
  const [saving, setSaving] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res  = await fetch(`${API_BASE}/admin/users/${userId}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error("not found");
      const data = await res.json();
      const merged = { ...data.user, employee: data.employee, trainer: data.trainer, skills: data.skills, score: data.score, trainings: data.trainings, certifications: data.certifications };
      setDetail(merged);
      setEditForm({ name: data.user.name, email: data.user.email, role: data.user.role, status: data.user.status });
    } catch {
      onToast("Erreur lors du chargement du profil", "error");
    } finally { setLoading(false); }
  }, [userId, token, onToast]);

  useEffect(() => { loadDetail(); }, [loadDetail]);

  const saveEdit = async () => {
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/admin/users/${userId}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        onToast(err.error ?? "Erreur lors de la sauvegarde", "error");
        return;
      }
      setDetail(prev => prev ? { ...prev, ...editForm } : prev);
      setEditing(false);
      onToast("Utilisateur mis à jour avec succès", "success");
      onUpdate();
    } catch {
      onToast("Erreur réseau", "error");
    } finally { setSaving(false); }
  };

  if (loading) return (
    <div className="fixed inset-0 z-50 flex">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative ml-auto w-full max-w-md bg-white dark:bg-slate-900 h-full flex items-center justify-center">
        <RefreshCw className="w-6 h-6 text-indigo-500 animate-spin" />
      </div>
    </div>
  );

  if (!detail) return null;
  const roleCfg   = ROLE_CONFIG[detail.role]   ?? ROLE_CONFIG.EMPLOYEE;
  const statusCfg = STATUS_CONFIG[detail.status] ?? STATUS_CONFIG.inactive;

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative ml-auto w-full max-w-md bg-white dark:bg-slate-900 h-full overflow-y-auto shadow-2xl flex flex-col">
        <div className={`bg-gradient-to-br ${roleCfg.gradient} p-6 text-white flex-shrink-0`}>
          <div className="flex items-start justify-between mb-4">
            <button onClick={onClose} className="p-1.5 rounded-lg bg-white/20 hover:bg-white/30 transition-colors">
              <X className="w-4 h-4" />
            </button>
            <button onClick={() => setEditing(!editing)} className="p-1.5 rounded-lg bg-white/20 hover:bg-white/30 transition-colors">
              <Edit3 className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-4">
            <Avatar user={detail} size="lg" />
            <div>
              <h2 className="text-lg font-bold">{detail.name}</h2>
              <p className="text-white/80 text-sm">{detail.email}</p>
              <div className="flex items-center gap-2 mt-1.5">
                <span className="px-2 py-0.5 text-[10px] font-bold bg-white/20 rounded-full">{roleCfg.label}</span>
                <span className={`w-2 h-2 rounded-full ${statusCfg.dot}`} />
                <span className="text-xs text-white/80">{statusCfg.label}</span>
              </div>
            </div>
          </div>
          {detail.score !== undefined && detail.score !== null && (
            <div className="mt-4 bg-white/10 rounded-xl p-3 flex items-center gap-3">
              <ScoreRing score={detail.score} />
              <div>
                <p className="text-xs text-white/70">Score de conformité</p>
                <p className="font-bold text-lg">{detail.score}%</p>
              </div>
            </div>
          )}
        </div>

        {editing && (
          <div className="p-4 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 space-y-3 flex-shrink-0">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Modifier l'utilisateur</h3>
            {(["name","email"] as const).map(field => (
              <div key={field}>
                <label className="text-xs text-slate-500 mb-1 block capitalize">{field === "name" ? "Nom" : "Email"}</label>
                <input value={editForm[field] ?? ""} onChange={e => setEditForm(p => ({ ...p, [field]: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
            ))}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-500 mb-1 block">Rôle</label>
                <select value={editForm.role ?? ""} onChange={e => setEditForm(p => ({ ...p, role: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500">
                  {Object.entries(ROLE_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-500 mb-1 block">Statut</label>
                <select value={editForm.status ?? ""} onChange={e => setEditForm(p => ({ ...p, status: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500">
                  {Object.entries(STATUS_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={saveEdit} disabled={saving}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors disabled:opacity-70">
                {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                Sauvegarder
              </button>
              <button onClick={() => setEditing(false)}
                className="px-3 py-2 text-sm text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-600 transition-colors">
                Annuler
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 p-4 space-y-4 overflow-y-auto">
          <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 space-y-2.5">
            {[
              { icon: Building2, label: "Entreprise",   value: detail.company_name },
              { icon: Briefcase, label: "Poste",        value: detail.employee?.job_title ?? "—" },
              { icon: Users,     label: "Département",  value: detail.employee?.department ?? "—" },
              { icon: Clock,     label: "Membre depuis", value: detail.created_at ? new Date(detail.created_at).toLocaleDateString("fr-FR", { year:"numeric", month:"long", day:"numeric" }) : "—" },
            ].map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-center gap-3">
                <Icon className="w-4 h-4 text-slate-400 flex-shrink-0" />
                <span className="text-xs text-slate-500 w-24 flex-shrink-0">{label}</span>
                <span className="text-sm text-slate-800 dark:text-white font-medium truncate">{value}</span>
              </div>
            ))}
          </div>

          {detail.trainer && (
            <div className="bg-violet-50 dark:bg-violet-900/10 border border-violet-200 dark:border-violet-800 rounded-xl p-4">
              <h3 className="text-xs font-semibold text-violet-700 dark:text-violet-300 mb-2 flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5" /> Profil Formateur
              </h3>
              <p className="text-sm text-violet-800 dark:text-violet-200">{detail.trainer.speciality ?? "—"}</p>
              {detail.trainer.experience_years && (
                <p className="text-xs text-violet-600 dark:text-violet-400 mt-1">{detail.trainer.experience_years} ans d'expérience</p>
              )}
            </div>
          )}

          {(detail.skills?.length ?? 0) > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Compétences ({detail.skills!.length})</h3>
              <div className="space-y-2">
                {detail.skills!.slice(0, 6).map((s, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">{s.name}</span>
                        <span className="text-[10px] text-slate-400 ml-2">{s.current_level}/{s.required_level ?? "?"}</span>
                      </div>
                      <div className="h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full transition-all ${s.met ? "bg-emerald-500" : "bg-rose-400"}`}
                          style={{ width: `${s.required_level ? Math.min((s.current_level / s.required_level) * 100, 100) : 60}%` }} />
                      </div>
                    </div>
                    {s.met ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" /> : <AlertTriangle className="w-3.5 h-3.5 text-rose-400 flex-shrink-0" />}
                  </div>
                ))}
                {(detail.skills?.length ?? 0) > 6 && (
                  <p className="text-xs text-slate-400 text-center pt-1">+{detail.skills!.length - 6} compétences</p>
                )}
              </div>
            </div>
          )}

          {(detail.trainings?.length ?? 0) > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Formations récentes</h3>
              <div className="space-y-2">
                {detail.trainings!.map((t, i) => (
                  <div key={i} className="flex items-center gap-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg p-2.5">
                    <BookOpen className="w-3.5 h-3.5 text-indigo-500 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">{t.title}</p>
                      <div className="h-1 bg-slate-200 dark:bg-slate-600 rounded-full mt-1 overflow-hidden">
                        <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${t.progress ?? 0}%` }} />
                      </div>
                    </div>
                    <span className="text-[10px] font-semibold text-slate-400">{t.progress ?? 0}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(detail.certifications?.length ?? 0) > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Certifications</h3>
              <div className="space-y-2">
                {detail.certifications!.map((c, i) => (
                  <div key={i} className="flex items-center gap-3 bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800 rounded-lg p-2.5">
                    <Award className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-amber-800 dark:text-amber-200 truncate">{c.name}</p>
                      <p className="text-[10px] text-amber-600 dark:text-amber-400">{c.provider}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Delete Confirmation Modal ────────────────────────────────────────────────
function DeleteModal({ user, onConfirm, onCancel, loading }: {
  user: User; onConfirm: () => void; onCancel: () => void; loading: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative bg-white dark:bg-slate-900 rounded-2xl shadow-2xl p-6 w-full max-w-sm border border-slate-200 dark:border-slate-700">
        <div className="w-12 h-12 rounded-full bg-rose-100 dark:bg-rose-900/30 flex items-center justify-center mx-auto mb-4">
          <AlertTriangle className="w-6 h-6 text-rose-600 dark:text-rose-400" />
        </div>
        <h3 className="text-base font-bold text-slate-900 dark:text-white text-center">Supprimer l'utilisateur</h3>
        <p className="text-sm text-slate-500 dark:text-slate-400 text-center mt-2">
          Êtes-vous sûr de vouloir supprimer <strong className="text-slate-800 dark:text-white">{user.name}</strong> ?
          Cette action est irréversible et supprimera toutes ses données liées.
        </p>
        <div className="flex gap-3 mt-5">
          <button onClick={onCancel}
            className="flex-1 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors">
            Annuler
          </button>
          <button onClick={onConfirm} disabled={loading}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors disabled:opacity-70">
            {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
            Supprimer
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Quick Action Menu – Modal centré avec backdrop blur ───────────────────────
function ActionMenu({ user, onRole, onStatus, onDelete, onView, onClose }: {
  user: User;
  onRole: (role: string) => void;
  onStatus: (status: string) => void;
  onDelete: () => void;
  onView: () => void;
  onClose: () => void;
}) {
  const roleCfg = ROLE_CONFIG[user.role] ?? ROLE_CONFIG.EMPLOYEE;

  return (
    <div className="fixed inset-0 z-[999] flex items-center justify-center p-4" onClick={onClose}>
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-md" />

      {/* Panel */}
      <div
        className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200/80 dark:border-slate-700/80 overflow-hidden"
        style={{ animation: "actionMenuIn 0.22s cubic-bezier(0.34,1.56,0.64,1) both" }}
        onClick={e => e.stopPropagation()}
      >
        <style>{`
          @keyframes actionMenuIn {
            from { opacity: 0; transform: scale(0.92) translateY(12px); }
            to   { opacity: 1; transform: scale(1)    translateY(0); }
          }
        `}</style>

        {/* Header utilisateur */}
        <div className={`bg-gradient-to-br ${roleCfg.gradient} px-5 py-4`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Avatar user={user} size="md" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">{user.name}</p>
                <p className="text-xs text-white/70 truncate">{user.email}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="flex-shrink-0 p-1.5 rounded-xl bg-white/20 hover:bg-white/35 transition-colors"
            >
              <X className="w-4 h-4 text-white" />
            </button>
          </div>
        </div>

        <div className="px-3 py-3 space-y-1">
          {/* Voir le profil */}
          <button
            onClick={onView}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 hover:text-indigo-700 dark:hover:text-indigo-300 transition-all group"
          >
            <span className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 flex items-center justify-center group-hover:bg-indigo-200 dark:group-hover:bg-indigo-800/50 transition-colors flex-shrink-0">
              <Eye className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            </span>
            Voir le profil complet
          </button>

          {/* Séparateur + section Rôle */}
          <div className="pt-1 pb-0.5">
            <p className="px-3.5 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Changer le rôle</p>
          </div>
          <div className="grid grid-cols-2 gap-1.5 px-1">
            {Object.entries(ROLE_CONFIG).map(([k, v]) => {
              const Icon = v.icon;
              const isActive = user.role === k;
              return (
                <button
                  key={k}
                  onClick={() => onRole(k)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                    isActive
                      ? `bg-gradient-to-br ${v.gradient} text-white border-transparent shadow-sm`
                      : "text-slate-600 dark:text-slate-300 border-slate-100 dark:border-slate-700 hover:border-slate-200 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                  <span className="truncate">{v.label}</span>
                  {isActive && <CheckCircle2 className="w-3 h-3 ml-auto flex-shrink-0 opacity-80" />}
                </button>
              );
            })}
          </div>

          {/* Séparateur + section Statut */}
          <div className="pt-1 pb-0.5">
            <p className="px-3.5 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Changer le statut</p>
          </div>
          <div className="flex gap-1.5 px-1">
            {Object.entries(STATUS_CONFIG).map(([k, v]) => {
              const isActive = user.status === k;
              return (
                <button
                  key={k}
                  onClick={() => onStatus(k)}
                  className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl text-xs font-semibold border transition-all ${
                    isActive
                      ? `${v.color} shadow-sm`
                      : "text-slate-500 dark:text-slate-400 border-slate-100 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${v.dot}`} />
                  {v.label}
                </button>
              );
            })}
          </div>

          {/* Supprimer */}
          <div className="pt-1 px-1 pb-1">
            <button
              onClick={onDelete}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/20 border border-transparent hover:border-rose-100 dark:hover:border-rose-900/40 transition-all group"
            >
              <span className="w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-900/30 flex items-center justify-center group-hover:bg-rose-200 dark:group-hover:bg-rose-800/40 transition-colors flex-shrink-0">
                <Trash2 className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              </span>
              Supprimer l'utilisateur
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const PER_PAGE = 10;

export default function AdminUsersPage() {
  const { token } = useAuth();
  const [users, setUsers]           = useState<User[]>([]);
  const [loading, setLoading]       = useState(true);
  const [search, setSearch]         = useState("");
  const [roleFilter, setRoleFilter]     = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage]             = useState(1);
  const [actionMenu, setActionMenu] = useState<number | null>(null);
  const [updating, setUpdating]     = useState<number | null>(null);
  const [drawerUser, setDrawerUser] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [deleting, setDeleting]     = useState(false);
  const [toast, setToast]           = useState<{ message: string; type: "success" | "error" } | null>(null);

  const showToast = (message: string, type: "success" | "error") => setToast({ message, type });

  const fetchUsers = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res  = await fetch(`${API_BASE}/admin/users`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error("fetch failed");
      const data = await res.json();
      setUsers(data.users ?? []);
    } catch {
      showToast("Erreur lors du chargement des utilisateurs", "error");
    } finally { setLoading(false); }
  }, [token]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const updateRole = async (userId: number, role: string) => {
    setUpdating(userId); setActionMenu(null);
    try {
      const res = await fetch(`${API_BASE}/admin/users/${userId}/role`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error ?? "Erreur lors de la mise à jour du rôle", "error");
        return;
      }
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, role } : u));
      showToast(`Rôle mis à jour : ${ROLE_CONFIG[role]?.label ?? role}`, "success");
    } catch {
      showToast("Erreur réseau", "error");
    } finally { setUpdating(null); }
  };

  const updateStatus = async (userId: number, status: string) => {
    setUpdating(userId); setActionMenu(null);
    try {
      const res = await fetch(`${API_BASE}/admin/users/${userId}/status`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error ?? "Erreur lors de la mise à jour du statut", "error");
        return;
      }
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, status } : u));
      showToast(`Statut mis à jour : ${STATUS_CONFIG[status]?.label ?? status}`, "success");
    } catch {
      showToast("Erreur réseau", "error");
    } finally { setUpdating(null); }
  };

  const deleteUser = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`${API_BASE}/admin/users/${deleteTarget.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error ?? "Erreur lors de la suppression", "error");
        return;
      }
      setUsers(prev => prev.filter(u => u.id !== deleteTarget.id));
      setDeleteTarget(null);
      showToast(`${deleteTarget.name} supprimé avec succès`, "success");
    } catch {
      showToast("Erreur réseau lors de la suppression", "error");
    } finally { setDeleting(false); }
  };

  const filtered = users.filter(u => {
    const matchSearch = !search || u.name?.toLowerCase().includes(search.toLowerCase()) || u.email?.toLowerCase().includes(search.toLowerCase()) || u.company_name?.toLowerCase().includes(search.toLowerCase());
    const matchRole   = roleFilter === "ALL"   || u.role === roleFilter;
    const matchStatus = statusFilter === "ALL" || u.status === statusFilter;
    return matchSearch && matchRole && matchStatus;
  });

  const totalPages = Math.ceil(filtered.length / PER_PAGE);
  const paginated  = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const counts = {
    total:    users.length,
    active:   users.filter(u => u.status === "active").length,
    pending:  users.filter(u => u.status === "pending").length,
    inactive: users.filter(u => u.status === "inactive").length,
  };

  return (
    <div className="p-4 lg:p-6 space-y-5">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-500" />
            Gestion des utilisateurs
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {counts.total} utilisateurs · {counts.active} actifs · {counts.pending} en attente
          </p>
        </div>
        <button onClick={fetchUsers}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Actualiser
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: "Total",      value: counts.total,    bg: "bg-white dark:bg-slate-800",                color: "text-slate-900 dark:text-white",            border: "border-slate-200 dark:border-slate-700",  filter: "ALL_STATUS" },
          { label: "Actifs",     value: counts.active,   bg: "bg-emerald-50 dark:bg-emerald-900/20",      color: "text-emerald-700 dark:text-emerald-300",    border: "border-emerald-200 dark:border-emerald-800", filter: "active" },
          { label: "En attente", value: counts.pending,  bg: "bg-amber-50 dark:bg-amber-900/20",          color: "text-amber-700 dark:text-amber-300",         border: "border-amber-200 dark:border-amber-800",    filter: "pending" },
          { label: "Inactifs",   value: counts.inactive, bg: "bg-slate-50 dark:bg-slate-800",             color: "text-slate-600 dark:text-slate-400",         border: "border-slate-200 dark:border-slate-700",    filter: "inactive" },
        ].map(s => (
          <button key={s.label} onClick={() => { setStatusFilter(s.filter === "ALL_STATUS" ? "ALL" : s.filter); setPage(1); }}
            className={`${s.bg} border ${s.border} rounded-xl p-3.5 text-center hover:shadow-md transition-all hover:-translate-y-0.5 ${statusFilter === (s.filter === "ALL_STATUS" ? "ALL" : s.filter) ? "ring-2 ring-indigo-400" : ""}`}>
            <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{s.label}</p>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-3 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="Rechercher par nom, email, entreprise..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-slate-800 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
          {search && <button onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2"><X className="w-3.5 h-3.5 text-slate-400 hover:text-slate-600" /></button>}
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-400" />
          <select value={roleFilter} onChange={e => { setRoleFilter(e.target.value); setPage(1); }}
            className="text-sm bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg px-3 py-2 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500">
            <option value="ALL">Tous les rôles</option>
            {Object.entries(ROLE_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
            className="text-sm bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg px-3 py-2 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500">
            <option value="ALL">Tous les statuts</option>
            {Object.entries(STATUS_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </div>
      </div>

      {/* Table */}
      {/* ✅ FIX ligne 347 : supprimé overflow-hidden */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
        {loading ? (
          <div className="p-12 text-center">
            <RefreshCw className="w-6 h-6 text-indigo-400 animate-spin mx-auto mb-2" />
            <p className="text-sm text-slate-400">Chargement des utilisateurs...</p>
          </div>
        ) : paginated.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <p className="text-sm text-slate-400">Aucun utilisateur trouvé</p>
          </div>
        ) : (
          <>
            {/* ✅ FIX ligne 349 : ajouté overflow-y-visible */}
            <div className="overflow-x-auto overflow-y-visible">
              <table className="w-full">
                <thead className="bg-slate-50 dark:bg-slate-700/30 border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    {["Utilisateur","Rôle","Statut","Entreprise","Poste","Inscrit le","Actions"].map((h, i) => (
                      <th key={h} className={`px-4 py-3 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide ${i < 6 ? "text-left" : "text-center"}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                  {paginated.map(user => {
                    const role   = ROLE_CONFIG[user.role]     ?? ROLE_CONFIG.EMPLOYEE;
                    const status = STATUS_CONFIG[user.status] ?? STATUS_CONFIG.inactive;
                    const RoleIcon = role.icon;
                    return (
                      <tr key={user.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/20 transition-colors group">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <Avatar user={user} size="md" />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-800 dark:text-white truncate">{user.name}</p>
                              <p className="text-xs text-slate-400 flex items-center gap-1 truncate"><Mail className="w-3 h-3 flex-shrink-0" />{user.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-semibold rounded-full border ${role.color}`}>
                            <RoleIcon className="w-3 h-3" />{role.label}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-semibold rounded-full border ${status.color}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />{status.label}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-sm text-slate-600 dark:text-slate-300 flex items-center gap-1.5 truncate">
                            <Building2 className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />{user.company_name ?? "N/A"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-xs text-slate-500 dark:text-slate-400 truncate">{user.job_title ?? "—"}</span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-400">
                          {user.created_at ? new Date(user.created_at).toLocaleDateString("fr-FR") : "—"}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <button
                            onClick={e => { e.stopPropagation(); setActionMenu(actionMenu === user.id ? null : user.id); }}
                            disabled={updating === user.id}
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors disabled:opacity-50">
                            {updating === user.id
                              ? <RefreshCw className="w-4 h-4 animate-spin" />
                              : <MoreVertical className="w-4 h-4" />}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              
              <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 dark:border-slate-700">
                <p className="text-xs text-slate-400">
                  {(page - 1) * PER_PAGE + 1}–{Math.min(page * PER_PAGE, filtered.length)} sur {filtered.length}
                </p>
                <div className="flex items-center gap-1">
                  <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 transition-colors">
                    <ChevronLeft className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter(p => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
                    .map((p, i, arr) => (
                      <span key={p}>
                        {i > 0 && arr[i - 1] !== p - 1 && <span className="px-1 text-slate-300 text-xs">…</span>}
                        <button onClick={() => setPage(p)}
                          className={`w-7 h-7 text-xs rounded-lg font-medium transition-colors ${p === page ? "bg-indigo-600 text-white" : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"}`}>
                          {p}
                        </button>
                      </span>
                    ))}
                  <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 transition-colors">
                    <ChevronRight className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {drawerUser && (
        <UserDrawer
          userId={drawerUser}
          token={token!}
          onClose={() => setDrawerUser(null)}
          onUpdate={fetchUsers}
          onToast={showToast}
        />
      )}
      {deleteTarget && (
        <DeleteModal
          user={deleteTarget}
          onConfirm={deleteUser}
          onCancel={() => setDeleteTarget(null)}
          loading={deleting}
        />
      )}
      {actionMenu !== null && (() => {
        const menuUser = paginated.find(u => u.id === actionMenu);
        return menuUser ? (
          <ActionMenu
            user={menuUser}
            onRole={role => updateRole(menuUser.id, role)}
            onStatus={status => updateStatus(menuUser.id, status)}
            onDelete={() => { setDeleteTarget(menuUser); setActionMenu(null); }}
            onView={() => { setDrawerUser(menuUser.id); setActionMenu(null); }}
            onClose={() => setActionMenu(null)}
          />
        ) : null;
      })()}
    </div>
  );
}