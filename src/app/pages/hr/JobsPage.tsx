import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { apiRequest } from "../../lib/api";
import {
  Briefcase, Plus, Search, Eye, Edit, Trash2,
  Save, X, Target, Users2, BookOpen, Brain,
  ChevronRight, ChevronUp, Loader2, AlertCircle, PlusCircle, MinusCircle
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface RequiredSkill {
  skill_id: number;
  skill_name: string;
  required_level: number;
}

interface Job {
  id: number;
  title: string;
  description: string;
  level: string;
  category_id: number;
  category_name: string;
  department: string;
  employees_count: number;
  required_skills: RequiredSkill[];
}

interface JobCategory {
  id: number;
  name: string;
  department: string;
  jobs: Job[];
  expanded: boolean;
}

interface Skill {
  id: number;
  name: string;
  category: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const LEVEL_META = [
  { label: "Basique",     color: "emerald" },
  { label: "Intermédiaire", color: "blue" },
  { label: "Autonome",    color: "violet" },
  { label: "Expert",      color: "amber" },
  { label: "Référent",    color: "rose" },
];

function levelBadgeClass(level: number): string {
  const map: Record<string, string> = {
    emerald: "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800",
    blue:    "bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800",
    violet:  "bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800",
    amber:   "bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800",
    rose:    "bg-rose-50 dark:bg-rose-900/20 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800",
  };
  const color = LEVEL_META[level - 1]?.color ?? "emerald";
  return map[color];
}

// ─── Modal compétences requises (ligne éditable) ──────────────────────────────

interface SkillRow {
  skill_id: number;
  required_level: number;
}

interface JobModalProps {
  job: Job | null;
  categories: JobCategory[];
  availableSkills: Skill[];
  onClose: () => void;
  onSave: (data: JobFormData, id?: number) => Promise<void>;
}

interface JobFormData {
  title: string;
  description: string;
  category_id: number;
  level: string;
  required_skills: SkillRow[];
}

const JOB_LEVELS = ["Stratégique", "Management", "Expert", "Qualifié", "Exécution"];

function JobModal({ job, categories, availableSkills, onClose, onSave }: JobModalProps) {
  const [form, setForm] = useState<JobFormData>({
    title:           job?.title ?? "",
    description:     job?.description ?? "",
    category_id:     job?.category_id ?? (categories[0]?.id ?? 0),
    level:           job?.level ?? JOB_LEVELS[0],
    required_skills: job?.required_skills.map(s => ({ skill_id: s.skill_id, required_level: s.required_level })) ?? [
      { skill_id: 0, required_level: 3 },
      { skill_id: 0, required_level: 3 },
      { skill_id: 0, required_level: 3 },
    ],
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setSkillField = (idx: number, key: keyof SkillRow, value: number) => {
    setForm(prev => {
      const rs = prev.required_skills.map((r, i) => i === idx ? { ...r, [key]: value } : r);
      return { ...prev, required_skills: rs };
    });
  };

  const addSkillRow = () =>
    setForm(prev => ({ ...prev, required_skills: [...prev.required_skills, { skill_id: 0, required_level: 3 }] }));

  const removeSkillRow = (idx: number) =>
    setForm(prev => ({ ...prev, required_skills: prev.required_skills.filter((_, i) => i !== idx) }));

  const handleSubmit = async () => {
    if (!form.title.trim()) { setError("Le titre est obligatoire."); return; }
    if (!form.category_id)  { setError("Sélectionnez une catégorie."); return; }
    const validSkills = form.required_skills.filter(s => s.skill_id > 0);
    setSaving(true);
    setError(null);
    try {
      await onSave({ ...form, required_skills: validSkills }, job?.id);
      onClose();
    } catch (e: any) {
      setError(e?.message ?? "Erreur lors de l'enregistrement.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between sticky top-0 bg-white dark:bg-slate-800 z-10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-lg flex items-center justify-center">
              <Briefcase className="w-4 h-4 text-white" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {job ? "Modifier le poste" : "Ajouter un poste-type"}
            </h3>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 rounded-lg transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}

          {/* Titre + Catégorie */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 uppercase tracking-wide">Titre du poste *</label>
              <input
                type="text"
                value={form.title}
                onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
                placeholder="Ex : Opérateur machine"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 uppercase tracking-wide">Catégorie *</label>
              <select
                value={form.category_id}
                onChange={e => setForm(p => ({ ...p, category_id: Number(e.target.value) }))}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value={0}>— Sélectionner —</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>

          {/* Description + Niveau */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 uppercase tracking-wide">Description</label>
              <input
                type="text"
                value={form.description}
                onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
                placeholder="Mission principale du poste"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 uppercase tracking-wide">Niveau</label>
              <select
                value={form.level}
                onChange={e => setForm(p => ({ ...p, level: e.target.value }))}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {JOB_LEVELS.map(l => <option key={l}>{l}</option>)}
              </select>
            </div>
          </div>

          {/* Compétences requises */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide">
                Compétences requises
              </label>
              <button
                onClick={addSkillRow}
                className="inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                Ajouter
              </button>
            </div>

            <div className="space-y-2">
              {form.required_skills.map((row, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  {/* Select compétence */}
                  <select
                    value={row.skill_id}
                    onChange={e => setSkillField(idx, "skill_id", Number(e.target.value))}
                    className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value={0}>— Sélectionner une compétence —</option>
                    {/* Grouper par catégorie */}
                    {Array.from(new Set(availableSkills.map(s => s.category))).map(cat => (
                      <optgroup key={cat} label={cat}>
                        {availableSkills.filter(s => s.category === cat).map(s => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </optgroup>
                    ))}
                  </select>

                  {/* Select niveau */}
                  <select
                    value={row.required_level}
                    onChange={e => setSkillField(idx, "required_level", Number(e.target.value))}
                    className={`w-32 px-2 py-2 border rounded-lg text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 ${levelBadgeClass(row.required_level)}`}
                  >
                    {LEVEL_META.map((m, i) => (
                      <option key={i + 1} value={i + 1}>Niv. {i + 1} — {m.label}</option>
                    ))}
                  </select>

                  {/* Supprimer la ligne */}
                  <button
                    onClick={() => removeSkillRow(idx)}
                    className="p-1.5 text-slate-400 hover:text-red-500 transition-colors"
                    title="Retirer"
                  >
                    <MinusCircle className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {form.required_skills.length === 0 && (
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

// ─── Page principale ──────────────────────────────────────────────────────────

export default function JobsPage() {
  const { token } = useAuth();

  // Data
  const [categories, setCategories]       = useState<JobCategory[]>([]);
  const [availableSkills, setAvailableSkills] = useState<Skill[]>([]);
  const [loading, setLoading]             = useState(true);
  const [searchTerm, setSearchTerm]       = useState("");

  // Modal state
  const [modalJob, setModalJob] = useState<Job | "new" | null>(null);

  // Deletion spinner
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // ── Load ─────────────────────────────────────────────────────────────────────

  /** Groupe les postes retournés par l'API en catégories */
  function groupByCategory(jobs: Job[]): JobCategory[] {
    const map = new Map<number, JobCategory>();
    jobs.forEach(j => {
      if (!map.has(j.category_id)) {
        map.set(j.category_id, {
          id:         j.category_id,
          name:       j.category_name,
          department: j.department,
          jobs:       [],
          expanded:   false,
        });
      }
      map.get(j.category_id)!.jobs.push(j);
    });
    return Array.from(map.values());
  }

  const loadJobs = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiRequest<{ jobs: Job[] }>("/hr/jobs", token);
      setCategories(groupByCategory(data.jobs ?? []));
    } catch (e) {
      console.error("loadJobs error", e);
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
    loadJobs();
    loadSkills();
  }, [loadJobs, loadSkills]);

  // ── CRUD ──────────────────────────────────────────────────────────────────────

  const handleSave = async (data: JobFormData, id?: number) => {
    const body = JSON.stringify(data);
    if (id) {
      await apiRequest(`/hr/jobs/${id}`, token!, { method: "PUT", body });
    } else {
      await apiRequest("/hr/jobs", token!, { method: "POST", body });
    }
    await loadJobs();
  };

  const handleDelete = async (job: Job) => {
    if (!window.confirm(`Supprimer « ${job.title} » ? Cette action est irréversible.`)) return;
    setDeletingId(job.id);
    try {
      await apiRequest(`/hr/jobs/${job.id}`, token!, { method: "DELETE" });
      await loadJobs();
    } finally {
      setDeletingId(null);
    }
  };

  // ── UI Helpers ────────────────────────────────────────────────────────────────

  const toggleCategory = (id: number) =>
    setCategories(prev => prev.map(c => c.id === id ? { ...c, expanded: !c.expanded } : c));

  const allJobs      = categories.flatMap(c => c.jobs);
  const totalEmp     = allJobs.reduce((s, j) => s + (j.employees_count ?? 0), 0);
  const totalSkills  = allJobs.reduce((s, j) => s + (j.required_skills?.length ?? 0), 0);

  const filteredCategories = categories
    .map(cat => ({
      ...cat,
      jobs: cat.jobs.filter(j =>
        j.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        j.description?.toLowerCase().includes(searchTerm.toLowerCase())
      ),
    }))
    .filter(cat =>
      cat.name.toLowerCase().includes(searchTerm.toLowerCase()) || cat.jobs.length > 0
    );

  // ── Render ────────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mx-auto mb-4" />
          <p className="text-slate-500">Chargement des postes…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-6 space-y-6">
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl lg:text-2xl font-bold text-slate-900 dark:text-white">Référentiel des emplois et des métiers

</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {categories.length} catégories · {allJobs.length} postes-types · niveaux de compétences requis
          </p>
        </div>
        <button
          onClick={() => setModalJob("new")}
          className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-lg hover:from-indigo-700 hover:to-violet-700 transition-all text-sm shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Nouveau poste-type
        </button>
      </div>

      {/* ── Search ── */}
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Rechercher une catégorie ou un poste…"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* ── Stats ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { icon: Briefcase, color: "bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400",  label: "Catégories",         value: categories.length },
          { icon: Target,    color: "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400", label: "Postes-types",      value: allJobs.length },
          { icon: Users2,    color: "bg-violet-50 dark:bg-violet-900/20 text-violet-600 dark:text-violet-400",  label: "Total effectifs",    value: totalEmp },
          { icon: Brain,     color: "bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400",      label: "Compétences liées",  value: '90' },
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

      {/* ── Table ── */}
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-700/30">
                <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Catégorie / Poste</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Niveau</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Compétences requises</th>
                <th className="px-6 py-4 text-center text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Effectifs</th>
                <th className="px-6 py-4 text-right text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {filteredCategories.map(cat => (
                <>
                  {/* ── Category header row ── */}
                  <tr
                    key={`cat-${cat.id}`}
                    className="bg-slate-50 dark:bg-slate-700/20 hover:bg-slate-100 dark:hover:bg-slate-700/40 transition-colors cursor-pointer"
                    onClick={() => toggleCategory(cat.id)}
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-lg flex items-center justify-center flex-shrink-0">
                          <Briefcase className="w-4 h-4 text-white" />
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5 text-sm">
                            {cat.name}
                            {cat.expanded
                              ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                              : <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{cat.department}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-xs text-slate-500 dark:text-slate-400">{cat.jobs.length} poste{cat.jobs.length > 1 ? "s" : ""}</span>
                    </td>
                    <td className="px-6 py-4" />
                    <td className="px-6 py-4 text-center">
                      <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                        {cat.jobs.reduce((s, j) => s + (j.employees_count ?? 0), 0)}
                      </span>
                    </td>
                    <td className="px-6 py-4" />
                  </tr>

                  {/* ── Job rows when expanded ── */}
                  {cat.expanded && cat.jobs.map(job => (
                    <tr
                      key={`job-${job.id}`}
                      className="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors"
                    >
                      {/* Poste */}
                      <td className="px-6 py-4 pl-16">
                        <p className="font-medium text-slate-900 dark:text-white text-sm">{job.title}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 max-w-xs">{job.description}</p>
                      </td>

                      {/* Niveau */}
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center px-2.5 py-0.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 text-xs rounded-full font-medium">
                          {job.level}
                        </span>
                      </td>

                      {/* Compétences requises */}
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap gap-1.5">
                          {(job.required_skills ?? []).map((s, i) => (
                            <div key={i} className="flex items-center gap-1">
                              <span className="text-xs text-slate-700 dark:text-slate-300 font-medium">{s.skill_name}</span>
                              <span className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-xs font-bold ${levelBadgeClass(s.required_level)}`}>
                                {s.required_level}
                              </span>
                            </div>
                          ))}
                          {(!job.required_skills || job.required_skills.length === 0) && (
                            <span className="text-xs text-slate-400 italic">Aucune compétence définie</span>
                          )}
                        </div>
                      </td>

                      {/* Effectifs */}
                      <td className="px-6 py-4 text-center">
                        <span className="inline-flex items-center gap-1 text-sm font-semibold text-slate-700 dark:text-slate-300">
                          <Users2 className="w-3.5 h-3.5 text-slate-400" />
                          {job.employees_count ?? 0}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => setModalJob(job)}
                            className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-lg transition-colors"
                            title="Modifier"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(job)}
                            disabled={deletingId === job.id}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors disabled:opacity-50"
                            title="Supprimer"
                          >
                            {deletingId === job.id
                              ? <Loader2 className="w-4 h-4 animate-spin" />
                              : <Trash2 className="w-4 h-4" />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </>
              ))}
            </tbody>
          </table>
        </div>

        {filteredCategories.length === 0 && (
          <div className="p-12 text-center">
            <Briefcase className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-4" />
            <p className="text-slate-500 dark:text-slate-400">
              {allJobs.length === 0
                ? "Aucun poste dans la base. Créez-en un !"
                : "Aucun résultat pour cette recherche."}
            </p>
          </div>
        )}
      </div>

      {/* ── Legend ── */}
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-4">
        <h3 className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide mb-3">Niveaux de maîtrise requis</h3>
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

      {/* ── Modal ── */}
      {modalJob !== null && (
        <JobModal
          job={modalJob === "new" ? null : modalJob}
          categories={categories}
          availableSkills={availableSkills}
          onClose={() => setModalJob(null)}
          onSave={(data, id) => handleSave(data, id)}
        />
      )}
    </div>
  );
}