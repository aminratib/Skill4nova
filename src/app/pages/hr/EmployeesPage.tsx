import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { apiRequest } from "../../lib/api";

import {
  Users2, Plus, Search, Edit, Trash2,
  Save, X, Brain, Award,
  Loader2, AlertCircle, PlusCircle, MinusCircle,
  UserCircle2, Mail, Briefcase, CalendarDays, ShieldCheck,
} from "lucide-react";



// ─── Types ────────────────────────────────────────────────────────────────────

interface EmployeeSkill {
  skill_id: number;
  skill_name: string;
  skill_category: string;
  current_level: number;
}

interface Employee {
  id: number;
  name: string;
  email: string;
  /** users.status */
  status?: string;
  /** jobs.title via jointure */
  job_title?: string;
  job_id?: number;
  hire_date?: string;
  /** LEFT JOIN orgchart_nodes o ON o.employee_id = e.id → o.avatar_url */
  avatar_url?: string;
  /** LEFT JOIN employee_skills + skills dans GET /hr/employees */
  skills: EmployeeSkill[];
}

interface Skill {
  id: number;
  name: string;
  category: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const LEVEL_META = [
  { label: "Basique",        color: "emerald" },
  { label: "Intermédiaire",  color: "blue"    },
  { label: "Autonome",       color: "violet"  },
  { label: "Expert",         color: "amber"   },
  { label: "Référent",       color: "rose"    },
];

function levelBadgeClass(level: number): string {
  const map: Record<string, string> = {
    emerald: "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800",
    blue:    "bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800",
    violet:  "bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800",
    amber:   "bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800",
    rose:    "bg-rose-50 dark:bg-rose-900/20 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800",
  };
  const color = LEVEL_META[(level ?? 1) - 1]?.color ?? "emerald";
  return map[color];
}

function statusBadge(status?: string) {
  if (!status) return null;
  const key = status.toLowerCase();
  const map: Record<string, string> = {
    actif:             "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700",
    active:            "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700",
    inactif:           "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-700",
    inactive:          "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-700",
    "congé":           "bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-700",
    "période d'essai": "bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-700",
  };
  const cls = map[key] ?? "bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-600";
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${cls}`}>
      {status}
    </span>
  );
}

// ─── Avatar ───────────────────────────────────────────────────────────────────

function EmployeeAvatar({
  name,
  avatarUrl,
  size = "md",
}: {
  name: string;
  avatarUrl?: string;
  size?: "sm" | "md" | "lg";
}) {
  const sizeMap = { sm: "w-8 h-8 text-xs", md: "w-10 h-10 text-sm", lg: "w-14 h-14 text-base" };
  const cls = sizeMap[size];

  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        className={`${cls} rounded-full object-cover flex-shrink-0 ring-2 ring-white dark:ring-slate-800`}
      />
    );
  }

  const initials = name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className={`${cls} rounded-full flex-shrink-0 ring-2 ring-white dark:ring-slate-800 bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center font-bold text-white`}>
      {initials || <UserCircle2 className="w-4 h-4" />}
    </div>
  );
}

// ─── Types formulaire ─────────────────────────────────────────────────────────

interface SkillRow {
  skill_id: number;
  current_level: number;
}

interface EmployeeFormData {
  name: string;
  email: string;
  password?: string;
  job_title: string;
  status: string;
  skills: SkillRow[];
}

const STATUSES = ["Actif", "Inactif", "Congé", "Période d'essai"];

// ─── Modal Employé ────────────────────────────────────────────────────────────

interface EmployeeModalProps {
  employee: Employee | null;
  availableSkills: Skill[];
  onClose: () => void;
  onSave: (data: EmployeeFormData, id?: number) => Promise<void>;
}

function EmployeeModal({ employee, availableSkills, onClose, onSave }: EmployeeModalProps) {
  const [form, setForm] = useState<EmployeeFormData>({
    name:      employee?.name      ?? "",
    email:     employee?.email     ?? "",
    password:  "",
    job_title: employee?.job_title ?? "",
    status:    employee?.status    ?? "Actif",
    skills:    (employee?.skills ?? []).map((s) => ({
      skill_id:      s.skill_id,
      current_level: s.current_level,
    })),
  });
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState<string | null>(null);

  const setSkillField = (idx: number, key: keyof SkillRow, value: number) =>
    setForm((prev) => ({
      ...prev,
      skills: prev.skills.map((r, i) => (i === idx ? { ...r, [key]: value } : r)),
    }));

  const addSkillRow = () =>
    setForm((prev) => ({ ...prev, skills: [...prev.skills, { skill_id: availableSkills[0]?.id ?? 0, current_level: 3 }] }));

  const removeSkillRow = (idx: number) =>
    setForm((prev) => ({ ...prev, skills: prev.skills.filter((_, i) => i !== idx) }));

  const handleSubmit = async () => {
    if (!form.name.trim())  { setError("Le nom est obligatoire.");   return; }
    if (!form.email.trim()) { setError("L'email est obligatoire."); return; }
    setSaving(true);
    setError(null);
    try {
      await onSave({ ...form, skills: form.skills.filter((s) => s.skill_id > 0) }, employee?.id);
      onClose();
    } catch (e: any) {
      setError(e?.message ?? "Erreur lors de l'enregistrement.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-2xl w-full overflow-y-auto [scrollbar-width:none] [overflow-y-auto scrollbar-none::-webkit-scrollbar]:hidden">

        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between sticky top-0 bg-white dark:bg-slate-800 z-10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-lg flex items-center justify-center">
              <Users2 className="w-4 h-4 text-white" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {employee ? "Modifier l'employé" : "Ajouter un employé"}
            </h3>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 rounded-lg transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 flex-shrink-0" /> {error}
            </div>
          )}

          {/* Avatar en lecture seule — source : orgchart_nodes.avatar_url */}
          {employee && (
            <div className="flex items-center gap-4 p-3 bg-slate-50 dark:bg-slate-700/30 rounded-xl border border-slate-200 dark:border-slate-700">
              <EmployeeAvatar name={employee.name} avatarUrl={employee.avatar_url} size="lg" />
              <div>
                <p className="text-sm font-semibold text-slate-800 dark:text-white">{employee.name}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Photo synchronisée depuis l'organigramme
                </p>
              </div>
            </div>
          )}

          {/* Nom + Email */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 uppercase tracking-wide">Nom complet *</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="Ex : Fatima Zahra El Amrani"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 uppercase tracking-wide">Email *</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="prenom.nom@entreprise.ma"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Poste + Statut */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 uppercase tracking-wide">Intitulé du poste</label>
              <input
                type="text"
                value={form.job_title}
                onChange={(e) => setForm((p) => ({ ...p, job_title: e.target.value }))}
                placeholder="Ex : Responsable production"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 uppercase tracking-wide">Statut</label>
              <select
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          {/* Mot de passe — création uniquement */}
          {!employee && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 uppercase tracking-wide">Mot de passe temporaire</label>
              <input
                type="password"
                value={form.password}
                onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                placeholder="Min. 8 caractères"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          )}

          {/* Compétences */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide">
                Compétences de l'employé
              </label>
              <button
                onClick={addSkillRow}
                className="inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                <PlusCircle className="w-3.5 h-3.5" /> Ajouter
              </button>
            </div>
            <div className="space-y-2">
              {form.skills.map((row, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <select
                    value={row.skill_id}
                    onChange={(e) => setSkillField(idx, "skill_id", Number(e.target.value))}
                    className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value={0}>— Sélectionner une compétence —</option>
                    {Array.from(new Set(availableSkills.map((s) => s.category))).map((cat) => (
                      <optgroup key={cat} label={cat}>
                        {availableSkills.filter((s) => s.category === cat).map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <select
                    value={row.current_level}
                    onChange={(e) => setSkillField(idx, "current_level", Number(e.target.value))}
                    className={`w-36 px-2 py-2 border rounded-lg text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 ${levelBadgeClass(row.current_level)}`}
                  >
                    {LEVEL_META.map((m, i) => (
                      <option key={i + 1} value={i + 1}>Niv. {i + 1} — {m.label}</option>
                    ))}
                  </select>
                  <button
                    onClick={() => removeSkillRow(idx)}
                    className="p-1.5 text-slate-400 hover:text-red-500 transition-colors"
                    title="Retirer"
                  >
                    <MinusCircle className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {form.skills.length === 0 && (
                <p className="text-xs text-slate-400 italic">Aucune compétence ajoutée. Cliquez sur « Ajouter ».</p>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-3 sticky bottom-0 bg-white dark:bg-slate-800">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 text-sm transition-colors"
          >
            Annuler
          </button>
          <button
            onClick={handleSubmit}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-lg hover:from-indigo-700 hover:to-violet-700 text-sm transition-all disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Enregistrer
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Modal Compétences rapides (bouton 🧠 par ligne) ─────────────────────────

interface SkillModalProps {
  employee: Employee;
  availableSkills: Skill[];
  onClose: () => void;
  onSave: (employeeId: number, skills: SkillRow[]) => Promise<void>;
}

function SkillModal({ employee, availableSkills, onClose, onSave }: SkillModalProps) {
  const [skills, setSkills] = useState<SkillRow[]>(
    employee.skills.map((s) => ({ skill_id: s.skill_id, current_level: s.current_level }))
  );
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState<string | null>(null);

  const setSkillField = (idx: number, key: keyof SkillRow, value: number) =>
    setSkills((prev) => prev.map((r, i) => (i === idx ? { ...r, [key]: value } : r)));

  const addRow    = () => setSkills((prev) => [...prev, { skill_id: availableSkills[0]?.id ?? 0, current_level: 3 }]);
  const removeRow = (idx: number) => setSkills((prev) => prev.filter((_, i) => i !== idx));

  const handleSubmit = async () => {
    setSaving(true);
    setError(null);
    try {
      // PUT /hr/employees/<id>/skills → { skills: [{skill_id, current_level}] }
      await onSave(employee.id, skills.filter((s) => s.skill_id > 0));
      onClose();
    } catch (e: any) {
      setError(e?.message ?? "Erreur lors de l'enregistrement.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-xl w-full overflow-y-auto [scrollbar-width:none] [overflow-y-auto scrollbar-none::-webkit-scrollbar]:hidden">

        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between sticky top-0 bg-white dark:bg-slate-800 z-10">
          <div className="flex items-center gap-3">
            <EmployeeAvatar name={employee.name} avatarUrl={employee.avatar_url} size="sm" />
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Compétences — {employee.name}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {employee.job_title || "Poste non défini"}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 rounded-lg transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 flex-shrink-0" /> {error}
            </div>
          )}
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide">
              Compétences actuelles ({skills.filter((s) => s.skill_id > 0).length})
            </p>
            <button onClick={addRow} className="inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:underline">
              <PlusCircle className="w-3.5 h-3.5" /> Ajouter
            </button>
          </div>
          <div className="space-y-2">
            {skills.map((row, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <select
                  value={row.skill_id}
                  onChange={(e) => setSkillField(idx, "skill_id", Number(e.target.value))}
                  className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value={0}>— Compétence —</option>
                  {Array.from(new Set(availableSkills.map((s) => s.category))).map((cat) => (
                    <optgroup key={cat} label={cat}>
                      {availableSkills.filter((s) => s.category === cat).map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <select
                  value={row.current_level}
                  onChange={(e) => setSkillField(idx, "current_level", Number(e.target.value))}
                  className={`w-36 px-2 py-2 border rounded-lg text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 ${levelBadgeClass(row.current_level)}`}
                >
                  {LEVEL_META.map((m, i) => (
                    <option key={i + 1} value={i + 1}>Niv. {i + 1} — {m.label}</option>
                  ))}
                </select>
                <button onClick={() => removeRow(idx)} className="p-1.5 text-slate-400 hover:text-red-500 transition-colors">
                  <MinusCircle className="w-4 h-4" />
                </button>
              </div>
            ))}
            {skills.length === 0 && (
              <p className="text-xs text-slate-400 italic">Aucune compétence. Cliquez sur « Ajouter ».</p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-3 sticky bottom-0 bg-white dark:bg-slate-800">
          <button onClick={onClose} className="px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 text-sm transition-colors">
            Annuler
          </button>
          <button
            onClick={handleSubmit}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-lg hover:from-indigo-700 hover:to-violet-700 text-sm transition-all disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Enregistrer
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Carte profil employé ─────────────────────────────────────────────────────

function EmployeeProfileCard({ employee, onClose }: { employee: Employee; onClose: () => void }) {
  const grouped = (employee.skills ?? []).reduce<Record<string, EmployeeSkill[]>>((acc, s) => {
    const cat = s.skill_category || "Autres";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(s);
    return acc;
  }, {});

  const avgLevel =
    employee.skills.length > 0
      ? (employee.skills.reduce((s, sk) => s + sk.current_level, 0) / employee.skills.length).toFixed(1)
      : "—";

  const levelColors: Record<number, { bar: string; bg: string; text: string }> = {
    1: { bar: "bg-emerald-400", bg: "bg-emerald-50 dark:bg-emerald-900/20", text: "text-emerald-700 dark:text-emerald-300" },
    2: { bar: "bg-blue-400",    bg: "bg-blue-50 dark:bg-blue-900/20",       text: "text-blue-700 dark:text-blue-300"    },
    3: { bar: "bg-violet-400",  bg: "bg-violet-50 dark:bg-violet-900/20",   text: "text-violet-700 dark:text-violet-300"},
    4: { bar: "bg-amber-400",   bg: "bg-amber-50 dark:bg-amber-900/20",     text: "text-amber-700 dark:text-amber-300"  },
    5: { bar: "bg-rose-400",    bg: "bg-rose-50 dark:bg-rose-900/20",       text: "text-rose-700 dark:text-rose-300"    },
  };

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Header dégradé ── */}
        <div className="relative bg-gradient-to-br from-indigo-600 via-violet-600 to-purple-700 rounded-t-3xl px-8 pt-10 pb-16">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-xl transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="absolute top-0 right-0 w-48 h-48 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/2" />
          <div className="absolute bottom-0 left-8 w-24 h-24 bg-white/5 rounded-full translate-y-1/2" />
          <div className="relative flex items-end gap-5">
            <div className="relative flex-shrink-0">
              {employee.avatar_url ? (
                <img src={employee.avatar_url} alt={employee.name}
                  className="w-20 h-20 rounded-2xl object-cover ring-4 ring-white/30 shadow-xl" />
              ) : (
                <div className="w-20 h-20 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center ring-4 ring-white/30 shadow-xl">
                  <span className="text-white text-2xl font-bold">
                    {employee.name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()}
                  </span>
                </div>
              )}
              <span className={`absolute -bottom-2 -right-2 px-2 py-0.5 rounded-full text-xs font-semibold ring-2 ring-white dark:ring-slate-900
                ${["actif","active"].includes(employee.status?.toLowerCase() ?? "")
                  ? "bg-emerald-400 text-white" : "bg-slate-400 text-white"}`}>
                {employee.status ?? "—"}
              </span>
            </div>
            <div className="pb-1">
              <h2 className="text-xl font-bold text-white">{employee.name}</h2>
              <p className="text-indigo-200 text-sm font-medium mt-0.5">{employee.job_title || "Poste non défini"}</p>
              <div className="flex items-center gap-1 mt-1 text-indigo-300 text-xs">
                <Mail className="w-3 h-3" /> {employee.email}
              </div>
            </div>
          </div>
        </div>

        {/* ── Stats rapides ── */}
        <div className="mx-6 -mt-6 grid grid-cols-3 gap-3 relative z-10">
          {[
            { icon: Brain,        label: "Compétences", value: employee.skills.length },
            { icon: Award,        label: "Niveau moyen", value: avgLevel },
            { icon: CalendarDays, label: "Embauche",
              value: employee.hire_date
                ? new Date(employee.hire_date).toLocaleDateString("fr-FR", { month: "short", year: "numeric" })
                : "—" },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg border border-slate-100 dark:border-slate-700 p-3 text-center">
              <div className="w-8 h-8 bg-indigo-50 dark:bg-indigo-900/30 rounded-xl flex items-center justify-center mx-auto mb-1.5">
                <Icon className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              </div>
              <p className="text-lg font-bold text-slate-900 dark:text-white leading-none">{value}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{label}</p>
            </div>
          ))}
        </div>

        {/* ── Compétences par catégorie ── */}
        <div className="px-6 pt-5 pb-6 space-y-5">
          {employee.skills.length === 0 ? (
            <div className="text-center py-8">
              <Brain className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-sm text-slate-400 italic">Aucune compétence enregistrée</p>
            </div>
          ) : (
            Object.entries(grouped).map(([category, skills]) => (
              <div key={category}>
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                  <span className="w-4 h-px bg-slate-300 dark:bg-slate-600 inline-block" />
                  {category}
                  <span className="w-full h-px bg-slate-100 dark:bg-slate-700 inline-block" />
                </h3>
                <div className="space-y-2.5">
                  {skills.map((sk) => {
                    const meta  = LEVEL_META[(sk.current_level ?? 1) - 1] ?? LEVEL_META[0];
                    const color = levelColors[sk.current_level] ?? levelColors[1];
                    return (
                      <div key={sk.skill_id} className="flex items-center gap-3">
                        <span className="text-sm text-slate-700 dark:text-slate-300 w-48 flex-shrink-0 truncate">
                          {sk.skill_name}
                        </span>
                        <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full transition-all ${color.bar}`}
                            style={{ width: `${(sk.current_level / 5) * 100}%` }} />
                        </div>
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0 ${color.bg} ${color.text}`}>
                          Niv.{sk.current_level} — {meta.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
          {employee.skills.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-700">
              {LEVEL_META.map((m, i) => {
                const c = levelColors[i + 1];
                return (
                  <div key={i} className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${c.bar}`} />
                    <span className="text-xs text-slate-500 dark:text-slate-400">{m.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Page principale ──────────────────────────────────────────────────────────

export default function EmployeesPage() {
  const { token } = useAuth();

  const [employees,       setEmployees]       = useState<Employee[]>([]);
  const [availableSkills, setAvailableSkills] = useState<Skill[]>([]);
  const [loading,         setLoading]         = useState(true);
  const [searchTerm,      setSearchTerm]      = useState("");
  const [deletingId,      setDeletingId]      = useState<number | null>(null);

  const [modalEmp,    setModalEmp]    = useState<Employee | "new" | null>(null);
  const [skillModal,  setSkillModal]  = useState<Employee | null>(null);
  const [profileCard, setProfileCard] = useState<Employee | null>(null);

  // ── Chargement ───────────────────────────────────────────────────────────────
  //
  // GET /hr/employees doit retourner pour chaque employé :
  //   avatar_url  → LEFT JOIN orgchart_nodes o ON o.employee_id = e.id
  //   skills[]    → LEFT JOIN employee_skills es + skills s (agrégé en JSON ou route séparée)

  const loadEmployees = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiRequest<{ employees: Employee[] }>("/hr/employees", token);
      setEmployees(
        (data.employees ?? []).map((e) => ({ ...e, skills: e.skills ?? [] }))
      );
    } catch (e) {
      console.error("loadEmployees error", e);
    } finally {
      setLoading(false);
    }
  }, [token]);

  const loadSkills = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiRequest<{ skills: Skill[] }>("/hr/skills", token);
      setAvailableSkills(data.skills ?? []);
    } catch (e) {
      console.error("loadSkills error", e);
    }
  }, [token]);

  useEffect(() => {
    loadEmployees();
    loadSkills();
  }, [loadEmployees, loadSkills]);

  // ── CRUD ──────────────────────────────────────────────────────────────────────
  //
  // Création  → POST /hr/employees  { name, email, password, job_title, status }
  //             puis PUT /hr/employees/<new_id>/skills  { skills }
  //
  // Édition   → PUT  /hr/employees/<id>  { name, email, status, job_title }
  //             puis PUT /hr/employees/<id>/skills      { skills }
  //
  // Suppression → DELETE /hr/employees/<id>
  //               (la route existante supprime déjà employee_skills en cascade)

  const handleSave = async (data: EmployeeFormData, id?: number) => {
    const { skills, ...rest } = data;

    if (id) {
      await apiRequest(`/hr/employees/${id}`, token!, {
        method: "PUT",
        body: JSON.stringify(rest),   // { name, email, status, job_title }
      });
      await apiRequest(`/hr/employees/${id}/skills`, token!, {
        method: "PUT",
        body: JSON.stringify({ skills }),
      });
    } else {
      const created = await apiRequest<{ id: number }>("/hr/employees", token!, {
        method: "POST",
        body: JSON.stringify(rest),
      });
      if (skills.length > 0 && created?.id) {
        await apiRequest(`/hr/employees/${created.id}/skills`, token!, {
          method: "PUT",
          body: JSON.stringify({ skills }),
        });
      }
    }
    await loadEmployees();
  };

  const handleDelete = async (emp: Employee) => {
    if (!window.confirm(`Supprimer « ${emp.name} » ? Cette action est irréversible.`)) return;
    setDeletingId(emp.id);
    try {
      await apiRequest(`/hr/employees/${emp.id}`, token!, { method: "DELETE" });
      await loadEmployees();
    } finally {
      setDeletingId(null);
    }
  };

  // Appelé par SkillModal (icône 🧠 sur chaque ligne)
  const handleSaveSkills = async (employeeId: number, skills: SkillRow[]) => {
    await apiRequest(`/hr/employees/${employeeId}/skills`, token!, {
      method: "PUT",
      body: JSON.stringify({ skills }),
    });
    await loadEmployees();
  };

  // ── Filtrage & stats ──────────────────────────────────────────────────────────

  const filtered = employees.filter(
    (e) =>
      e.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (e.job_title ?? "").toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalSkills = employees.reduce((s, e) => s + (e.skills?.length ?? 0), 0);
  const activeCount = employees.filter(
    (e) => ["actif", "active"].includes(e.status?.toLowerCase() ?? "")
  ).length;
  const avgSkills = employees.length > 0 ? (totalSkills / employees.length).toFixed(1) : "0";

  // ── Render ────────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mx-auto mb-4" />
          <p className="text-slate-500">Chargement des employés…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-6 space-y-6">

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl lg:text-2xl font-bold text-slate-900 dark:text-white">
            Gestion des employés
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {employees.length} employé{employees.length > 1 ? "s" : ""} · profils &amp; compétences individuelles
          </p>
        </div>
        <button
          onClick={() => setModalEmp("new")}
          className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-lg hover:from-indigo-700 hover:to-violet-700 transition-all text-sm shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Nouvel employé
        </button>
      </div>

      {/* ── Recherche ── */}
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Rechercher un employé, un email, un poste…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* ── Stats ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {[
          { icon: Users2,     color: "bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400",    label: "Total employés",      value: employees.length },
          { icon: ShieldCheck, color: "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400", label: "Employés actifs",    value: activeCount },
          { icon: Brain,       color: "bg-violet-50 dark:bg-violet-900/20 text-violet-600 dark:text-violet-400",   label: "Compétences totales", value: '90' },
           ].map(({ icon: Icon, color, label, value }) => (
          <div key={label} className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-4">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 ${color} rounded-lg flex items-center justify-center`}>
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
                <p className="text-xl font-bold text-slate-900 dark:text-white">{value}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ── Tableau ── */}
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="overflow-x-auto [scrollbar-width:none] [overflow-x-auto scrollbar-none::-webkit-scrollbar]:hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-700/30">
                <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Employé</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Poste</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Statut</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Compétences</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Embauche</th>
                <th className="px-6 py-4 text-right text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {filtered.map((emp) => (
                <tr key={emp.id} onClick={() => setProfileCard(emp)} className="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors cursor-pointer">

                  {/* Employé + avatar */}
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <EmployeeAvatar name={emp.name} avatarUrl={emp.avatar_url} size="md" />
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white text-sm">{emp.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                          <Mail className="w-3 h-3" /> {emp.email}
                        </p>
                      </div>
                    </div>
                  </td>

                  {/* Poste */}
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-1.5 text-sm text-slate-700 dark:text-slate-300">
                      <Briefcase className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                      {emp.job_title || <span className="text-slate-400 italic text-xs">—</span>}
                    </div>
                  </td>

                  {/* Statut */}
                  <td className="px-6 py-4">
                    {statusBadge(emp.status) ?? <span className="text-xs text-slate-400 italic">—</span>}
                  </td>

                  {/* Compétences (4 max + "N autres") */}
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap gap-1.5 max-w-xs">
                      {(emp.skills ?? []).slice(0, 4).map((s, i) => (
                        <div key={i} className="flex items-center gap-1">
                          <span className="text-xs text-slate-700 dark:text-slate-300 font-medium">{s.skill_name}</span>
                          <span className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-xs font-bold ${levelBadgeClass(s.current_level)}`}>
                            {s.current_level}
                          </span>
                        </div>
                      ))}
                      {(emp.skills ?? []).length > 4 && (
                        <span className="text-xs text-slate-400 italic">+{emp.skills.length - 4} autres</span>
                      )}
                      {(emp.skills ?? []).length === 0 && (
                        <span className="text-xs text-slate-400 italic">Aucune compétence</span>
                      )}
                    </div>
                  </td>

                  {/* Date d'embauche */}
                  <td className="px-6 py-4">
                    {emp.hire_date ? (
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <CalendarDays className="w-3.5 h-3.5" />
                        {new Date(emp.hire_date).toLocaleDateString("fr-FR", {
                          day: "2-digit", month: "short", year: "numeric",
                        })}
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400 italic">—</span>
                    )}
                  </td>

                  {/* Actions */}
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-1">
                      {/* 🧠 Gérer les compétences */}
                      <button
                        onClick={(e) => { e.stopPropagation(); setSkillModal(emp); }}
                        className="p-1.5 text-slate-400 hover:text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-900/20 rounded-lg transition-colors"
                        title="Gérer les compétences"
                      >
                        <Brain className="w-4 h-4" />
                      </button>
                      {/* ✏️ Modifier */}
                      <button
                        onClick={(e) => { e.stopPropagation(); setModalEmp(emp); }}
                        className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-lg transition-colors"
                        title="Modifier"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      {/* 🗑️ Supprimer */}
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDelete(emp); }}
                        disabled={deletingId === emp.id}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors disabled:opacity-50"
                        title="Supprimer"
                      >
                        {deletingId === emp.id
                          ? <Loader2 className="w-4 h-4 animate-spin" />
                          : <Trash2 className="w-4 h-4" />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filtered.length === 0 && (
          <div className="p-12 text-center">
            <Users2 className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-4" />
            <p className="text-slate-500 dark:text-slate-400">
              {employees.length === 0
                ? "Aucun employé dans la base. Ajoutez-en un !"
                : "Aucun résultat pour cette recherche."}
            </p>
          </div>
        )}
      </div>

      {/* ── Légende niveaux ── */}
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-4">
        <h3 className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide mb-3">
          Niveaux de maîtrise
        </h3>
        <div className="flex flex-wrap gap-3">
          {LEVEL_META.map((m, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${levelBadgeClass(i + 1)}`}>
                {i + 1}
              </span>
              <span className="text-xs text-slate-600 dark:text-slate-400">{m.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Modals ── */}
      {profileCard !== null && (
        <EmployeeProfileCard employee={profileCard} onClose={() => setProfileCard(null)} />
      )}

      {modalEmp !== null && (
        <EmployeeModal
          employee={modalEmp === "new" ? null : modalEmp}
          availableSkills={availableSkills}
          onClose={() => setModalEmp(null)}
          onSave={handleSave}
        />
      )}

      {skillModal !== null && (
        <SkillModal
          employee={skillModal}
          availableSkills={availableSkills}
          onClose={() => setSkillModal(null)}
          onSave={handleSaveSkills}
        />
      )}
    </div>
  );
}