// SkillsViewer.tsx
// Le formateur ajoute les compétences désirées depuis le catalogue (GET).
// Les tâches sont importées automatiquement à l'ajout.

import { useState, useEffect } from "react";
import {
  Target, Search, Check, ChevronDown, ChevronUp,
  Loader2, AlertCircle, Plus, X, Database,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Task {
  id: number;
  level: number;
  description: string;
  sort_order: number;
}

interface Skill {
  id: number;
  name: string;
  category: string | null;
  type: "savoir-faire" | "savoir-etre";
  description: string | null;
  tasks: Task[][];
}

// ─── Config ───────────────────────────────────────────────────────────────────

const API = "http://localhost:5000/trainer";

function getAuthHeaders(): HeadersInit {
  const token = localStorage.getItem("skill4nova_token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

// ─── Hook : catalogue chargé seulement à l'ouverture du modal ─────────────────

function useCatalog(enabled: boolean) {
  const [catalog, setCatalog] = useState<Skill[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || catalog.length > 0) return;
    setLoading(true);
    fetch(`${API}/skills`, {
      credentials: "include",
      headers: getAuthHeaders(),
    })
      .then(async (r) => {
        if (!r.ok) throw new Error(`Erreur ${r.status}`);
        return r.json();
      })
      .then((d) => setCatalog(d.skills ?? []))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [enabled]);

  return { catalog, loading, error };
}

// ─── SkillPickerModal ─────────────────────────────────────────────────────────

function SkillPickerModal({
  assignedIds,
  onAdd,
  onClose,
}: {
  assignedIds: Set<number>;
  onAdd: (skill: Skill) => void;
  onClose: () => void;
}) {
  const { catalog, loading, error } = useCatalog(true);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<number | null>(null);

  const filtered = catalog.filter((s) => {
    if (assignedIds.has(s.id)) return false;
    if (!query) return true;
    const q = query.toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      (s.category ?? "").toLowerCase().includes(q)
    );
  });

  const handleConfirm = () => {
    const skill = catalog.find((s) => s.id === selected);
    if (skill) { onAdd(skill); onClose(); }
  };

  return (
    <div
      className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[75vh] border border-slate-200 dark:border-slate-700">

        {/* Header */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-700">
          <Database className="w-5 h-5 text-indigo-500" />
          <h2 className="flex-1 text-sm font-semibold text-slate-800 dark:text-slate-100">
            Catalogue des compétences
          </h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search */}
        <div className="px-5 pt-4 pb-2">
          <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2">
            <Search className="w-4 h-4 text-slate-400 flex-shrink-0" />
            <input
              autoFocus
              type="text"
              placeholder="Rechercher par nom ou catégorie…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="flex-1 bg-transparent text-sm text-slate-700 dark:text-slate-200 outline-none placeholder:text-slate-400"
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-2 px-1">
            Les tâches associées seront importées automatiquement.
          </p>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto px-5 py-2 space-y-1">
          {loading && (
            <div className="flex items-center justify-center py-10 gap-2 text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="text-xs">Chargement…</span>
            </div>
          )}
          {error && (
            <div className="flex items-center gap-2 py-4 px-3 bg-red-50 dark:bg-red-900/20 rounded-xl text-red-500 text-xs">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}
          {!loading && !error && filtered.length === 0 && (
            <div className="py-10 text-center">
              <Target className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-xs text-slate-400">Aucune compétence disponible</p>
            </div>
          )}
          {filtered.map((sk) => {
            const taskCount = sk.tasks.flat().length;
            return (
              <button
                key={sk.id}
                type="button"
                onClick={() => setSelected(sk.id === selected ? null : sk.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all ${
                  selected === sk.id
                    ? "bg-indigo-50 dark:bg-indigo-900/30 border border-indigo-200 dark:border-indigo-700"
                    : "hover:bg-slate-50 dark:hover:bg-slate-800 border border-transparent"
                }`}
              >
                <Target className="w-4 h-4 text-indigo-400 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">
                    {sk.name}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {sk.category ?? "—"} · {sk.type === "savoir-faire" ? "Savoir-faire" : "Savoir-être"}
                    {taskCount > 0 && ` · ${taskCount} tâche${taskCount > 1 ? "s" : ""}`}
                  </p>
                </div>
                {selected === sk.id && (
                  <Check className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                )}
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 px-5 py-4 border-t border-slate-200 dark:border-slate-700">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            Annuler
          </button>
          <button
            disabled={selected === null}
            onClick={handleConfirm}
            className="px-4 py-2 rounded-xl text-sm font-medium bg-indigo-500 text-white hover:bg-indigo-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            Ajouter
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── SkillCard ────────────────────────────────────────────────────────────────

function SkillCard({ skill, onRemove }: { skill: Skill; onRemove: () => void }) {
  const [open, setOpen] = useState(false);
  const allTasks = skill.tasks.flat();

  return (
    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
      <div className="flex items-center gap-3 p-3">
        <Target className="w-4 h-4 text-indigo-500 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">
            {skill.name}
          </p>
          {skill.category && (
            <p className="text-[11px] text-slate-400 mt-0.5">{skill.category}</p>
          )}
        </div>
        <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full flex-shrink-0 ${
          skill.type === "savoir-etre"
            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
            : "bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400"
        }`}>
          {skill.type === "savoir-faire" ? "Savoir-faire" : "Savoir-être"}
        </span>
        <button
          onClick={onRemove}
          className="text-slate-300 hover:text-red-500 dark:hover:text-red-400 p-1 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-all"
          aria-label="Retirer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {allTasks.length > 0 && (
        <div className="border-t border-slate-100 dark:border-slate-700">
          <button
            onClick={() => setOpen((v) => !v)}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
          >
            {open ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            <span>{allTasks.length} tâche{allTasks.length > 1 ? "s" : ""} à aborder</span>
            <span className="ml-auto bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 text-[10px] font-medium px-1.5 py-0.5 rounded-full">
              {allTasks.length}
            </span>
          </button>

          {open && (
            <div className="px-3 pb-3 space-y-3">
              {skill.tasks.map((tasks, li) => {
                if (!tasks.length) return null;
                return (
                  <div key={li}>
                    <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide mb-1.5">
                      Niveau {li + 1}
                    </p>
                    <ul className="space-y-1.5">
                      {tasks.map((task) => (
                        <li key={task.id} className="flex items-start gap-2">
                          <Check className="w-3 h-3 text-indigo-400 mt-0.5 flex-shrink-0" />
                          <span className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                            {task.description}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Composant principal ──────────────────────────────────────────────────────

export default function SkillsViewer() {
  const [assigned, setAssigned] = useState<Skill[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [query, setQuery] = useState("");

  const assignedIds = new Set(assigned.map((s) => s.id));

  const filtered = assigned.filter((s) => {
    if (!query) return true;
    const q = query.toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      (s.category ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <section className="max-w-xl mx-auto p-6">

      {/* Header */}
      <div className="flex items-center gap-2 mb-1">
        <Target className="w-4 h-4 text-indigo-500" />
        <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">
          Compétences de la formation
        </h3>
        {assigned.length > 0 && (
          <span className="ml-auto text-[11px] text-slate-400">
            {assigned.length} compétence{assigned.length > 1 ? "s" : ""}
          </span>
        )}
      </div>
      <p className="text-xs text-slate-400 mb-4">
        Ajoutez les compétences que vous souhaitez aborder. Les tâches associées
        sont importées automatiquement.
      </p>

      {/* Filtre — visible seulement si des compétences sont ajoutées */}
      {assigned.length > 0 && (
        <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2 mb-4">
          <Search className="w-4 h-4 text-slate-400 flex-shrink-0" />
          <input
            type="text"
            placeholder="Filtrer les compétences ajoutées…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1 bg-transparent text-sm text-slate-700 dark:text-slate-200 outline-none placeholder:text-slate-400"
          />
          {query && (
            <button onClick={() => setQuery("")} className="text-slate-400 hover:text-slate-600">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Liste */}
      <div className="space-y-2.5 mb-3">
        {assigned.length === 0 ? (
          <div className="py-10 text-center border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
            <Target className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-xs text-slate-400">Aucune compétence ajoutée</p>
            <p className="text-[11px] text-slate-300 mt-1">
              Cliquez sur le bouton ci-dessous pour parcourir le catalogue
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-6 text-center">
            <p className="text-xs text-slate-400">Aucun résultat pour « {query} »</p>
          </div>
        ) : (
          filtered.map((skill) => (
            <SkillCard
              key={skill.id}
              skill={skill}
              onRemove={() => setAssigned((prev) => prev.filter((s) => s.id !== skill.id))}
            />
          ))
        )}
      </div>

      {/* Bouton d'ajout */}
      <button
        onClick={() => setShowModal(true)}
        className="w-full flex items-center justify-center gap-2 py-2.5 border border-dashed border-indigo-300 dark:border-indigo-800 rounded-xl text-sm text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors"
      >
        <Plus className="w-4 h-4" />
        Ajouter une compétence
      </button>

      {/* Modal catalogue */}
      {showModal && (
        <SkillPickerModal
          assignedIds={assignedIds}
          onAdd={(skill) => setAssigned((prev) => [...prev, skill])}
          onClose={() => setShowModal(false)}
        />
      )}
    </section>
  );
}


