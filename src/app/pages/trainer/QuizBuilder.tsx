import { useState } from "react";
import {
  X, Plus, Trash2, GripVertical, CheckCircle2, Circle,
  Brain, Clock, Award, Settings, ChevronDown, ChevronUp,
  AlignLeft, List, ToggleLeft, ArrowLeftRight, Type,
  Shuffle, Eye, Save, AlertCircle
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────
export type QuestionType = "qcm" | "vrai_faux" | "libre" | "association" | "blancs" | "ordre";

export interface QuizOption {
  id: string;
  text: string;
  is_correct: boolean;
  explanation?: string;
}

export interface QuizQuestion {
  id: string;
  type: QuestionType;
  question: string;
  options: QuizOption[];
  correct_answer?: string;
  explanation?: string;
  points: number;
  time_limit?: number;
  order: number;
  pairs?: { left: string; right: string }[];
  blank_text?: string;
}

export interface QuizConfig {
  title: string;
  description?: string;
  time_limit_minutes?: number;
  max_attempts: number;
  min_score_percent: number;
  shuffle_questions: boolean;
  shuffle_options: boolean;
  show_feedback: boolean;
  questions: QuizQuestion[];
}

const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

const QUESTION_TYPES: Record<QuestionType, { label: string; icon: any; color: string; desc: string }> = {
  qcm:         { label: "QCM",             icon: List,          color: "text-violet-600", desc: "Choix unique ou multiple" },
  vrai_faux:   { label: "Vrai / Faux",     icon: ToggleLeft,    color: "text-blue-600",   desc: "Réponse binaire" },
  libre:       { label: "Réponse libre",   icon: AlignLeft,     color: "text-emerald-600",desc: "Texte ouvert" },
  association: { label: "Association",     icon: ArrowLeftRight, color: "text-amber-600",  desc: "Relier les éléments" },
  blancs:      { label: "Compléter",       icon: Type,          color: "text-rose-600",   desc: "Remplir les blancs" },
  ordre:       { label: "Ordonner",        icon: Shuffle,       color: "text-teal-600",   desc: "Remettre en ordre" },
};

const DEFAULT_QUIZ: QuizConfig = {
  title: "",
  description: "",
  time_limit_minutes: undefined,
  max_attempts: 3,
  min_score_percent: 70,
  shuffle_questions: false,
  shuffle_options: true,
  show_feedback: true,
  questions: [],
};

// ─── Option Row ───────────────────────────────────────────────────────────────
function OptionRow({
  option, qIdx, oIdx,
  onUpdate, onDelete, onToggle, multiCorrect
}: {
  option: QuizOption; qIdx: number; oIdx: number;
  onUpdate: (field: string, value: string) => void;
  onDelete: () => void;
  onToggle: () => void;
  multiCorrect: boolean;
}) {
  return (
    <div className={`flex items-center gap-2 p-2.5 rounded-xl border transition-all ${option.is_correct
      ? "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-300 dark:border-emerald-700"
      : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700"
      }`}>
      <GripVertical className="w-3.5 h-3.5 text-slate-300 cursor-grab flex-shrink-0" />
      <button onClick={onToggle} className="flex-shrink-0">
        {option.is_correct
          ? <CheckCircle2 className="w-5 h-5 text-emerald-500" />
          : <Circle className="w-5 h-5 text-slate-300 hover:text-slate-400" />
        }
      </button>
      <input
        type="text"
        value={option.text}
        onChange={e => onUpdate("text", e.target.value)}
        placeholder={`Option ${oIdx + 1}…`}
        className="flex-1 bg-transparent border-none text-sm text-slate-800 dark:text-white focus:outline-none"
      />
      <input
        type="text"
        value={option.explanation ?? ""}
        onChange={e => onUpdate("explanation", e.target.value)}
        placeholder="Explication (optionnel)…"
        className="w-40 text-xs bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 px-2 py-1 rounded-lg text-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-400"
      />
      <button onClick={onDelete} className="p-1 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg flex-shrink-0">
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

// ─── Question Card ────────────────────────────────────────────────────────────
function QuestionCard({
  question, index,
  onUpdate, onDelete, onDuplicate
}: {
  question: QuizQuestion; index: number;
  onUpdate: (field: string, value: any) => void;
  onDelete: () => void;
  onDuplicate: () => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const cfg = QUESTION_TYPES[question.type];
  const Ic = cfg.icon;

  const addOption = () => {
    onUpdate("options", [...question.options, { id: uid(), text: "", is_correct: false }]);
  };

  const updateOption = (oId: string, field: string, value: string) => {
    onUpdate("options", question.options.map(o => o.id === oId ? { ...o, [field]: value } : o));
  };

  const deleteOption = (oId: string) => {
    onUpdate("options", question.options.filter(o => o.id !== oId));
  };

  const toggleCorrect = (oId: string) => {
    if (question.type === "qcm") {
      // toggle (allows multi-correct)
      onUpdate("options", question.options.map(o => o.id === oId ? { ...o, is_correct: !o.is_correct } : o));
    } else {
      // single correct
      onUpdate("options", question.options.map(o => ({ ...o, is_correct: o.id === oId })));
    }
  };

  const addPair = () => {
    onUpdate("pairs", [...(question.pairs ?? []), { left: "", right: "" }]);
  };

  return (
    <div className="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden bg-white dark:bg-slate-800/60">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 bg-slate-50 dark:bg-slate-800 border-b border-slate-100 dark:border-slate-700">
        <GripVertical className="w-4 h-4 text-slate-300 cursor-grab flex-shrink-0" />
        <div className={`flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 ${cfg.color} flex-shrink-0`}>
          <Ic className="w-3.5 h-3.5" /> {cfg.label}
        </div>
        <span className="text-xs text-slate-400 flex-shrink-0">Q{index + 1}</span>
        <p className="flex-1 text-sm font-medium text-slate-700 dark:text-slate-200 truncate min-w-0">
          {question.question || <span className="text-slate-400 italic">Question non renseignée</span>}
        </p>
        <div className="flex items-center gap-1 flex-shrink-0">
          <span className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 px-2 py-0.5 rounded-full">
            <Award className="w-3 h-3" />{question.points} pt{question.points > 1 ? "s" : ""}
          </span>
          {question.time_limit && (
            <span className="flex items-center gap-1 text-xs text-slate-400 bg-slate-100 dark:bg-slate-700 px-2 py-0.5 rounded-full">
              <Clock className="w-3 h-3" />{question.time_limit}s
            </span>
          )}
          <button onClick={onDuplicate} className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg text-slate-400 hover:text-slate-600 transition-colors" title="Dupliquer">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2" strokeWidth="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" strokeWidth="2"/></svg>
          </button>
          <button onClick={() => setExpanded(e => !e)} className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors">
            {expanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
          </button>
          <button onClick={onDelete} className="p-1.5 hover:bg-red-100 dark:hover:bg-red-900/30 text-red-400 hover:text-red-600 rounded-lg transition-colors">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {expanded && (
        <div className="p-4 space-y-4">
          {/* Type selector */}
          <div className="flex flex-wrap gap-1.5">
            {(Object.entries(QUESTION_TYPES) as [QuestionType, any][]).map(([type, c]) => {
              const QIc = c.icon;
              return (
                <button key={type} onClick={() => onUpdate("type", type)}
                  className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg border transition-all ${question.type === type
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "border-slate-200 dark:border-slate-700 text-slate-500 hover:border-slate-300 dark:hover:border-slate-600"
                    }`}>
                  <QIc className="w-3 h-3" />{c.label}
                </button>
              );
            })}
          </div>

          {/* Question text */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Énoncé de la question</label>
            <textarea
              value={question.question}
              onChange={e => onUpdate("question", e.target.value)}
              placeholder="Rédigez votre question…"
              rows={2}
              className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
            />
          </div>

          {/* QCM options */}
          {(question.type === "qcm" || question.type === "vrai_faux") && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Options {question.type === "qcm" ? "(cochez la/les bonne(s) réponse(s))" : ""}
              </label>
              {question.type === "vrai_faux" && question.options.length === 0 && (
                <button onClick={() => onUpdate("options", [
                  { id: uid(), text: "Vrai", is_correct: true },
                  { id: uid(), text: "Faux", is_correct: false }
                ])} className="text-xs text-indigo-600 underline">Initialiser Vrai/Faux</button>
              )}
              {question.options.map((opt, oIdx) => (
                <OptionRow
                  key={opt.id} option={opt} qIdx={index} oIdx={oIdx}
                  onUpdate={(f, v) => updateOption(opt.id, f, v)}
                  onDelete={() => deleteOption(opt.id)}
                  onToggle={() => toggleCorrect(opt.id)}
                  multiCorrect={question.type === "qcm"}
                />
              ))}
              {question.type === "qcm" && (
                <button onClick={addOption}
                  className="flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 px-2 py-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors">
                  <Plus className="w-3.5 h-3.5" /> Ajouter une option
                </button>
              )}
            </div>
          )}

          {/* Free text */}
          {question.type === "libre" && (
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Réponse de référence (correction manuelle)</label>
              <textarea
                value={question.correct_answer ?? ""}
                onChange={e => onUpdate("correct_answer", e.target.value)}
                placeholder="Réponse attendue ou critères de correction…"
                rows={3}
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
              />
            </div>
          )}

          {/* Association */}
          {question.type === "association" && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">Paires à associer</label>
              {(question.pairs ?? []).map((pair, pi) => (
                <div key={pi} className="flex items-center gap-2">
                  <input type="text" value={pair.left}
                    onChange={e => {
                      const p = [...(question.pairs ?? [])];
                      p[pi] = { ...p[pi], left: e.target.value };
                      onUpdate("pairs", p);
                    }}
                    placeholder="Élément gauche…"
                    className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <ArrowLeftRight className="w-4 h-4 text-slate-300 flex-shrink-0" />
                  <input type="text" value={pair.right}
                    onChange={e => {
                      const p = [...(question.pairs ?? [])];
                      p[pi] = { ...p[pi], right: e.target.value };
                      onUpdate("pairs", p);
                    }}
                    placeholder="Élément droit…"
                    className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button onClick={() => onUpdate("pairs", (question.pairs ?? []).filter((_, i) => i !== pi))}
                    className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <button onClick={addPair}
                className="flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 px-2 py-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors">
                <Plus className="w-3.5 h-3.5" /> Ajouter une paire
              </button>
            </div>
          )}

          {/* Fill blanks */}
          {question.type === "blancs" && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                Texte avec blancs — utilisez <code className="bg-slate-100 dark:bg-slate-700 px-1.5 py-0.5 rounded font-mono text-indigo-600">___</code> pour chaque blanc
              </label>
              <textarea
                value={question.blank_text ?? ""}
                onChange={e => onUpdate("blank_text", e.target.value)}
                placeholder="Ex: La cybersécurité protège les ___ contre les ___ informatiques."
                rows={3}
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
              />
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Réponses (dans l'ordre)</label>
                {question.options.map((opt, oIdx) => (
                  <div key={opt.id} className="flex items-center gap-2 mb-1.5">
                    <span className="text-xs text-slate-400 w-8 flex-shrink-0">Blanc {oIdx + 1}</span>
                    <input type="text" value={opt.text}
                      onChange={e => updateOption(opt.id, "text", e.target.value)}
                      placeholder="Réponse attendue…"
                      className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button onClick={() => deleteOption(opt.id)} className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                <button onClick={addOption}
                  className="flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 px-2 py-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors">
                  <Plus className="w-3.5 h-3.5" /> Ajouter un blanc
                </button>
              </div>
            </div>
          )}

          {/* Order */}
          {question.type === "ordre" && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">Éléments à ordonner (ordre correct)</label>
              {question.options.map((opt, oIdx) => (
                <div key={opt.id} className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-center justify-center flex-shrink-0">{oIdx + 1}</span>
                  <input type="text" value={opt.text}
                    onChange={e => updateOption(opt.id, "text", e.target.value)}
                    placeholder={`Étape ${oIdx + 1}…`}
                    className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button onClick={() => deleteOption(opt.id)} className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <button onClick={addOption}
                className="flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 px-2 py-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors">
                <Plus className="w-3.5 h-3.5" /> Ajouter une étape
              </button>
            </div>
          )}

          {/* Explanation + Points + Timer */}
          <div className="grid sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100 dark:border-slate-700">
            <div className="sm:col-span-1">
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Points</label>
              <input type="number" value={question.points} min={1}
                onChange={e => onUpdate("points", Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-center font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Temps limite (sec)</label>
              <input type="number" value={question.time_limit ?? ""} min={10} placeholder="—"
                onChange={e => onUpdate("time_limit", e.target.value ? Number(e.target.value) : undefined)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-center text-slate-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="sm:col-span-1">
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Explication générale</label>
              <input type="text" value={question.explanation ?? ""}
                onChange={e => onUpdate("explanation", e.target.value)}
                placeholder="Explication post-réponse…"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── QUIZ BUILDER MODAL ───────────────────────────────────────────────────────
export default function QuizBuilder({
  moduleId, resourceId, onClose, onSave
}: {
  moduleId: string;
  resourceId: string;
  onClose: () => void;
  onSave: (quiz: QuizConfig) => void;
}) {
  const [quiz, setQuiz] = useState<QuizConfig>(DEFAULT_QUIZ);
  const [tab, setTab] = useState<"questions" | "settings">("questions");

  const updateQuiz = (field: keyof QuizConfig, value: any) => {
    setQuiz(prev => ({ ...prev, [field]: value }));
  };

  const addQuestion = (type: QuestionType) => {
    const q: QuizQuestion = {
      id: uid(), type, question: "", options: [], points: 1,
      order: quiz.questions.length,
    };
    if (type === "vrai_faux") {
      q.options = [
        { id: uid(), text: "Vrai", is_correct: true },
        { id: uid(), text: "Faux", is_correct: false },
      ];
    }
    updateQuiz("questions", [...quiz.questions, q]);
  };

  const updateQuestion = (qId: string, field: string, value: any) => {
    updateQuiz("questions", quiz.questions.map(q => q.id === qId ? { ...q, [field]: value } : q));
  };

  const deleteQuestion = (qId: string) => {
    updateQuiz("questions", quiz.questions.filter(q => q.id !== qId));
  };

  const duplicateQuestion = (qId: string) => {
    const q = quiz.questions.find(q => q.id === qId);
    if (!q) return;
    const copy = { ...q, id: uid(), order: quiz.questions.length };
    updateQuiz("questions", [...quiz.questions, copy]);
  };

  const totalPoints = quiz.questions.reduce((sum, q) => sum + q.points, 0);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white dark:bg-slate-950">
      {/* Header */}
      <div className="flex items-center gap-4 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shadow-sm">
            <Brain className="w-5 h-5 text-white" />
          </div>
          <div>
            <input
              type="text"
              value={quiz.title}
              onChange={e => updateQuiz("title", e.target.value)}
              placeholder="Titre du quiz…"
              className="text-base font-bold text-slate-900 dark:text-white bg-transparent border-none focus:outline-none placeholder:text-slate-300"
            />
            <p className="text-xs text-slate-400">{quiz.questions.length} question{quiz.questions.length > 1 ? "s" : ""} · {totalPoints} pt{totalPoints > 1 ? "s" : ""} au total</p>
          </div>
        </div>

        <div className="flex gap-1 ml-6 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
          {(["questions", "settings"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${tab === t ? "bg-white dark:bg-slate-700 text-slate-800 dark:text-white shadow-sm" : "text-slate-400 hover:text-slate-600"}`}>
              {t === "questions" ? <List className="w-3.5 h-3.5" /> : <Settings className="w-3.5 h-3.5" />}
              {t === "questions" ? "Questions" : "Paramètres"}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 ml-auto">
          <button onClick={onClose} className="flex items-center gap-1.5 px-3 py-2 text-sm text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors">
            <X className="w-4 h-4" /> Annuler
          </button>
          <button onClick={() => onSave(quiz)}
            className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition-colors shadow-sm">
            <Save className="w-4 h-4" /> Enregistrer le quiz
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* ── QUESTIONS TAB ── */}
        {tab === "questions" && (
          <div className="max-w-4xl mx-auto px-4 lg:px-6 py-6 space-y-4">
            {/* Add question bar */}
            <div className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Ajouter une question</p>
              <div className="flex flex-wrap gap-2">
                {(Object.entries(QUESTION_TYPES) as [QuestionType, any][]).map(([type, cfg]) => {
                  const Ic = cfg.icon;
                  return (
                    <button key={type} onClick={() => addQuestion(type)}
                      className={`flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:border-indigo-300 dark:hover:border-indigo-700 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-all text-sm font-medium`}>
                      <Ic className={`w-4 h-4 ${cfg.color}`} />
                      <div className="text-left">
                        <div className="text-slate-800 dark:text-white text-xs font-semibold">{cfg.label}</div>
                        <div className="text-slate-400 text-[10px]">{cfg.desc}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Questions */}
            {quiz.questions.length === 0 ? (
              <div className="py-20 text-center bg-white dark:bg-slate-800 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700">
                <Brain className="w-14 h-14 text-slate-200 mx-auto mb-3" />
                <p className="font-semibold text-slate-500 mb-1">Aucune question</p>
                <p className="text-sm text-slate-400">Choisissez un type de question ci-dessus pour commencer</p>
              </div>
            ) : (
              <div className="space-y-3">
                {quiz.questions.map((q, idx) => (
                  <QuestionCard key={q.id} question={q} index={idx}
                    onUpdate={(field, value) => updateQuestion(q.id, field, value)}
                    onDelete={() => deleteQuestion(q.id)}
                    onDuplicate={() => duplicateQuestion(q.id)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── SETTINGS TAB ── */}
        {tab === "settings" && (
          <div className="max-w-2xl mx-auto px-4 lg:px-6 py-6 space-y-5">
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 space-y-5">
              <h3 className="font-bold text-slate-900 dark:text-white text-sm">Configuration du quiz</h3>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Description</label>
                <textarea value={quiz.description ?? ""} onChange={e => updateQuiz("description", e.target.value)}
                  placeholder="Décrivez les objectifs de ce quiz…" rows={3}
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none" />
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Durée max (min)</label>
                  <input type="number" value={quiz.time_limit_minutes ?? ""} placeholder="Illimitée" min={1}
                    onChange={e => updateQuiz("time_limit_minutes", e.target.value ? Number(e.target.value) : undefined)}
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-center font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Tentatives max</label>
                  <input type="number" value={quiz.max_attempts} min={1} max={10}
                    onChange={e => updateQuiz("max_attempts", Number(e.target.value))}
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-center font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Score minimum (%)</label>
                  <input type="number" value={quiz.min_score_percent} min={0} max={100}
                    onChange={e => updateQuiz("min_score_percent", Number(e.target.value))}
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-center font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                </div>
              </div>

              <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-700">
                {([
                  { key: "shuffle_questions", label: "Mélanger les questions", desc: "Ordre aléatoire à chaque tentative" },
                  { key: "shuffle_options",   label: "Mélanger les options",   desc: "Mélange les choix QCM" },
                  { key: "show_feedback",     label: "Afficher les corrections", desc: "Montre les bonnes réponses après chaque question" },
                ] as const).map(opt => (
                  <div key={opt.key} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl">
                    <div>
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{opt.label}</p>
                      <p className="text-xs text-slate-400 mt-0.5">{opt.desc}</p>
                    </div>
                    <button onClick={() => updateQuiz(opt.key, !quiz[opt.key])}
                      className={`relative flex-shrink-0 transition-colors rounded-full`}
                      style={{ width: 40, height: 22, backgroundColor: quiz[opt.key] ? "#4f46e5" : "#e2e8f0" }}>
                      <span className="absolute top-0.5 left-0.5 w-[18px] h-[18px] rounded-full bg-white shadow transition-transform"
                        style={{ transform: quiz[opt.key] ? "translateX(18px)" : "translateX(0)" }} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Stats */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
              <h3 className="font-bold text-slate-900 dark:text-white text-sm mb-4">Résumé du quiz</h3>
              <div className="grid grid-cols-3 gap-3">
                <div className="text-center p-3 bg-slate-50 dark:bg-slate-700/40 rounded-xl">
                  <p className="text-2xl font-bold text-slate-900 dark:text-white">{quiz.questions.length}</p>
                  <p className="text-xs text-slate-400 mt-0.5">Questions</p>
                </div>
                <div className="text-center p-3 bg-slate-50 dark:bg-slate-700/40 rounded-xl">
                  <p className="text-2xl font-bold text-amber-600">{totalPoints}</p>
                  <p className="text-xs text-slate-400 mt-0.5">Points</p>
                </div>
                <div className="text-center p-3 bg-slate-50 dark:bg-slate-700/40 rounded-xl">
                  <p className="text-2xl font-bold text-indigo-600">{quiz.min_score_percent}%</p>
                  <p className="text-xs text-slate-400 mt-0.5">Score min</p>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-500">
                {(Object.entries(QUESTION_TYPES) as [QuestionType, any][]).map(([type, cfg]) => {
                  const count = quiz.questions.filter(q => q.type === type).length;
                  if (!count) return null;
                  const Ic = cfg.icon;
                  return (
                    <div key={type} className="flex items-center gap-1.5">
                      <Ic className={`w-3.5 h-3.5 ${cfg.color}`} />
                      <span>{cfg.label} : <strong>{count}</strong></span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}