

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { apiRequest } from "../../lib/api";
import {
  Brain, Plus, Search, Eye, Edit, Trash2,
  Save, X, Target, BarChart3, Star,
  ChevronRight, ChevronUp, AlertCircle, Loader2
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface SkillTask {
  id?: number;
  level: number;
  description: string;
  sort_order?: number;
}

interface Skill {
  id: number;
  name: string;
  category: string;
  type: "savoir-faire" | "savoir-etre";
  description: string;
  /** tasks[levelIndex] = tableau des tâches pour ce niveau (index 0 = niveau 1) */
  tasks: SkillTask[][];
  created_at: string;
  expanded?: boolean;
}

type SkillFormData = Omit<Skill, "id" | "created_at" | "expanded">;

const EMPTY_FORM: SkillFormData = {
  name: "",
  category: "Compétences techniques de production",
  type: "savoir-faire",
  description: "",
  tasks: Array.from({ length: 5 }, (_, i) =>
    Array.from({ length: 4 }, (_, j) => ({ level: i + 1, description: "", sort_order: j }))
  ),
};

const CATEGORIES = [
  "Compétences techniques de production",
  "Qualité / Hygiène / Sécurité",
  "Logistique / Stock",
  "Commercial / Marketing",
  "Finance / Administration / RH",
  "Informatique / Digital",
  "Management / Pilotage",
  "Soft skills transversales",
];

const LEVEL_META = [
  { label: "Novice",    color: "emerald" },
  { label: "Intermédiaire", color: "blue" },
  { label: "Autonome", color: "violet" },
  { label: "Expert",   color: "amber" },
  { label: "Référent", color: "rose" },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function levelClasses(level: number, variant: "badge" | "header" | "dot" = "badge") {
  const map: Record<string, Record<string, string>> = {
    emerald: {
      badge:  "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800",
      header: "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-200",
      dot:    "bg-emerald-500",
    },
    blue: {
      badge:  "bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800",
      header: "bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200",
      dot:    "bg-blue-500",
    },
    violet: {
      badge:  "bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800",
      header: "bg-violet-100 dark:bg-violet-900/30 text-violet-800 dark:text-violet-200",
      dot:    "bg-violet-500",
    },
    amber: {
      badge:  "bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800",
      header: "bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-200",
      dot:    "bg-amber-500",
    },
    rose: {
      badge:  "bg-rose-50 dark:bg-rose-900/20 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800",
      header: "bg-rose-100 dark:bg-rose-900/30 text-rose-800 dark:text-rose-200",
      dot:    "bg-rose-500",
    },
  };
  const color = LEVEL_META[level - 1]?.color ?? "emerald";
  return map[color][variant];
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatCard({ icon: Icon, color, label, value }: { icon: React.ElementType; color: string; label: string; value: React.ReactNode }) {
  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-4">
      <div className="flex items-center gap-3">
        <div className={`w-10 h-10 ${color} rounded-lg flex items-center justify-center`}>
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <p className="text-sm text-slate-500 dark:text-slate-400">{label}</p>
          <p className="text-xl font-bold text-slate-900 dark:text-white">{value}</p>
        </div>
      </div>
    </div>
  );
}

function SkillModal({
  skill,
  onClose,
  onSave,
}: {
  skill: Skill | null;
  onClose: () => void;
  onSave: (data: SkillFormData) => Promise<void>;
}) {
  const [form, setForm] = useState<SkillFormData>(
    skill
      ? { name: skill.name, category: skill.category, type: skill.type, description: skill.description, tasks: skill.tasks }
      : EMPTY_FORM
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setTaskDesc = (levelIdx: number, taskIdx: number, value: string) => {
    setForm(prev => {
      const tasks = prev.tasks.map(lvl => [...lvl]);
      tasks[levelIdx] = tasks[levelIdx].map((t, i) => i === taskIdx ? { ...t, description: value } : t);
      return { ...prev, tasks };
    });
  };

  const handleSubmit = async () => {
    if (!form.name.trim()) { setError("Le nom est obligatoire."); return; }
    setSaving(true);
    setError(null);
    try {
      await onSave(form);
      onClose();
    } catch (e: any) {
      setError(e?.message ?? "Erreur lors de l'enregistrement.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="p-6 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between sticky top-0 bg-white dark:bg-slate-800 z-10">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            {skill ? "Modifier la compétence" : "Ajouter une compétence"}
          </h3>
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Nom de la compétence *</label>
              <input
                type="text"
                value={form.name}
                onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                placeholder="Ex: Gestion de projet Agile"
                className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Type</label>
              <select
                value={form.type}
                onChange={e => setForm(p => ({ ...p, type: e.target.value as any }))}
                className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="savoir-faire">Savoir-faire technique</option>
                <option value="savoir-etre">Savoir-être comportemental</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Catégorie</label>
              <select
                value={form.category}
                onChange={e => setForm(p => ({ ...p, category: e.target.value }))}
                className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {CATEGORIES.map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Description</label>
              <input
                type="text"
                value={form.description}
                onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
                placeholder="Résumé en une ligne..."
                className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Level tasks */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">Critères observables par niveau</label>
            <div className="space-y-3">
              {LEVEL_META.map((meta, levelIdx) => (
                <div key={levelIdx} className={`p-4 rounded-xl ${levelClasses(levelIdx + 1, "header")}`}>
                  <div className="flex items-center gap-2 mb-3">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white ${levelClasses(levelIdx + 1, "dot")}`}>
                      {levelIdx + 1}
                    </span>
                    <span className="font-semibold text-sm">{meta.label}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {form.tasks[levelIdx].map((task, taskIdx) => (
                      <input
                        key={taskIdx}
                        type="text"
                        value={task.description}
                        onChange={e => setTaskDesc(levelIdx, taskIdx, e.target.value)}
                        placeholder={`Critère ${taskIdx + 1}…`}
                        className="w-full px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="p-6 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-3 sticky bottom-0 bg-white dark:bg-slate-800">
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

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function SkillsPage() {
  const { token } = useAuth();
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [modalSkill, setModalSkill] = useState<Skill | "new" | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // ── API calls ────────────────────────────────────────────────────────────────

  const loadSkills = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiRequest<{ skills: Skill[] }>("/hr/skills", token);
      setSkills(
        (data.skills ?? []).map(s => ({
          ...s,
          // Normalise tasks: the API returns a flat array or nested array
          tasks: normalizeTasks(s.tasks as any),
          expanded: false,
        }))
      );
    } catch (e) {
      console.error("Failed to load skills", e);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { loadSkills(); }, [loadSkills]);

  /**
   * The API may return tasks as a flat SkillTask[] or already as SkillTask[][].
   * This function always returns SkillTask[][] (5 levels, each with N tasks).
   */
  function normalizeTasks(raw: SkillTask[] | SkillTask[][]): SkillTask[][] {
    if (!Array.isArray(raw) || raw.length === 0) {
      return Array.from({ length: 5 }, (_, i) =>
        Array.from({ length: 4 }, (_, j) => ({ level: i + 1, description: "", sort_order: j }))
      );
    }
    // Already nested
    if (Array.isArray(raw[0])) return raw as SkillTask[][];
    // Flat — group by level
    const grouped: SkillTask[][] = Array.from({ length: 5 }, () => []);
    (raw as SkillTask[]).forEach(t => {
      const idx = Math.max(0, Math.min(4, (t.level ?? 1) - 1));
      grouped[idx].push(t);
    });
    return grouped;
  }

  const handleSave = async (data: SkillFormData, existingId?: number) => {
    const flatTasks = data.tasks.flatMap(levelTasks => levelTasks);
    const body = JSON.stringify({ ...data, tasks: flatTasks });

    if (existingId) {
      await apiRequest(`/hr/skills/${existingId}`, token!, { method: "PUT", body });
    } else {
      await apiRequest("/hr/skills", token!, { method: "POST", body });
    }
    await loadSkills();
  };

  const handleDelete = async (skill: Skill) => {
    if (!window.confirm(`Supprimer « ${skill.name} » ? Cette action est irréversible.`)) return;
    setDeletingId(skill.id);
    try {
      await apiRequest(`/hr/skills/${skill.id}`, token!, { method: "DELETE" });
      await loadSkills();
    } finally {
      setDeletingId(null);
    }
  };

  // ── UI Helpers ───────────────────────────────────────────────────────────────

  const toggleExpand = (id: number) =>
    setSkills(prev => prev.map(s => s.id === id ? { ...s, expanded: !s.expanded } : s));

  const categories = [...new Set(skills.map(s => s.category).filter(Boolean))];

  const filteredSkills = skills.filter(s => {
    const q = searchTerm.toLowerCase();
    return (
      (s.name.toLowerCase().includes(q) || s.description?.toLowerCase().includes(q)) &&
      (categoryFilter === "all" || s.category === categoryFilter)
    );
  });

  // ── Render ───────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mx-auto mb-4" />
          <p className="text-slate-500">Chargement du référentiel compétences…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-6 space-y-6">
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl lg:text-2xl font-bold text-slate-900 dark:text-white">Référentiel des compétences</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Catalogue métier avec 5 niveaux de maîtrise et critères observables
          </p>
        </div>
        <button
          onClick={() => setModalSkill("new")}
          className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-lg hover:from-indigo-700 hover:to-violet-700 transition-all text-sm shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Nouvelle compétence
        </button>
      </div>

      {/* ── Filters ── */}
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-4">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Rechercher une compétence…"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">Toutes catégories</option>
            {categories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>

      {/* ── Stats ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard icon={Brain}   color="bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400"  label="Total compétences"    value={skills.length} />
        <StatCard icon={Target}  color="bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400" label="Catégories"       value={categories.length} />
        <StatCard icon={BarChart3} color="bg-violet-50 dark:bg-violet-900/20 text-violet-600 dark:text-violet-400"  label="Résultats filtrés" value={filteredSkills.length} />
        <StatCard icon={Star}    color="bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400"        label="Niveaux de maîtrise" value={5} />
      </div>

      {/* ── Table ── */}
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-700/30">
                <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Compétence</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Type</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Catégorie</th>
                {LEVEL_META.map((m, i) => (
                  <th key={i} className="px-4 py-4 text-center text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Niv. {i + 1}
                  </th>
                ))}
                <th className="px-6 py-4 text-right text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {filteredSkills.map(skill => (
                <>
                  {/* ── Row ── */}
                  <tr
                    key={skill.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-colors cursor-pointer"
                    onClick={() => toggleExpand(skill.id)}
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-lg flex items-center justify-center flex-shrink-0">
                          <Brain className="w-4 h-4 text-white" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 dark:text-white flex items-center gap-1.5 text-sm">
                            {skill.name}
                            {skill.expanded
                              ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                              : <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[220px]">{skill.description}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center px-2.5 py-0.5 text-xs rounded-full ${
                        skill.type === "savoir-faire"
                          ? "bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300"
                          : "bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300"
                      }`}>
                        {skill.type === "savoir-faire" ? "Savoir-faire" : "Savoir-être"}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center px-2.5 py-0.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 text-xs rounded-full">
                        {skill.category}
                      </span>
                    </td>
                    {LEVEL_META.map((_, i) => (
                      <td key={i} className="px-4 py-4 text-center">
                        <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full font-semibold text-xs ${levelClasses(i + 1, "badge")}`}>
                          {i + 1}
                        </span>
                      </td>
                    ))}
                    <td className="px-6 py-4 text-right" onClick={e => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => setModalSkill(skill)}
                          className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-lg transition-colors"
                          title="Modifier"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(skill)}
                          disabled={deletingId === skill.id}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors disabled:opacity-50"
                          title="Supprimer"
                        >
                          {deletingId === skill.id
                            ? <Loader2 className="w-4 h-4 animate-spin" />
                            : <Trash2 className="w-4 h-4" />}
                        </button>
                      </div>
                    </td>
                  </tr>

                  {/* ── Expanded tasks ── */}
                  {skill.expanded && (
                    <tr key={`${skill.id}-expanded`} className="bg-slate-50 dark:bg-slate-700/20">
                      <td colSpan={9} className="px-6 py-5">
                        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                          {skill.tasks.map((tasks, levelIdx) => (
                            <div key={levelIdx} className="space-y-2">
                              <div className={`text-center text-xs font-semibold py-1.5 rounded-lg ${levelClasses(levelIdx + 1, "header")}`}>
                                Niveau {levelIdx + 1} — {LEVEL_META[levelIdx].label}
                              </div>
                              <ul className="space-y-1.5">
                                {tasks.filter(t => t.description).map((task, ti) => (
                                  <li
                                    key={ti}
                                    className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 p-2 rounded-lg border border-slate-100 dark:border-slate-600"
                                  >
                                    <div className={`w-1.5 h-1.5 rounded-full mt-1 flex-shrink-0 ${levelClasses(levelIdx + 1, "dot")}`} />
                                    {task.description}
                                  </li>
                                ))}
                                {tasks.filter(t => t.description).length === 0 && (
                                  <li className="text-xs text-slate-400 italic p-2">Aucun critère défini</li>
                                )}
                              </ul>
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        </div>

        {filteredSkills.length === 0 && (
          <div className="p-12 text-center">
            <Brain className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-4" />
            <p className="text-slate-500 dark:text-slate-400">
              {skills.length === 0
                ? "Aucune compétence dans la base de données. Commencez par en créer une."
                : "Aucune compétence ne correspond à votre recherche."}
            </p>
          </div>
        )}
      </div>

      {/* ── Legend ── */}
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">Niveaux de maîtrise</h3>
        <div className="flex flex-wrap gap-3">
          {LEVEL_META.map((m, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold ${levelClasses(i + 1, "badge")}`}>
                {i + 1}
              </span>
              <span className="text-xs text-slate-600 dark:text-slate-400">{m.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Modal ── */}
      {modalSkill !== null && (
        <SkillModal
          skill={modalSkill === "new" ? null : modalSkill}
          onClose={() => setModalSkill(null)}
          onSave={(data) =>
            handleSave(data, modalSkill !== "new" ? (modalSkill as Skill).id : undefined)
          }
        />
      )}
    </div>
  );
}