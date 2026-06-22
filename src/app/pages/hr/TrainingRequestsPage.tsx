import { useState, useEffect, useMemo, useCallback } from "react";
import { useAuth } from "../../contexts/AuthContext";
import {
  Plus, Search, RefreshCw, X, ChevronRight, ChevronLeft,
  Users, Brain, Target, Clock, DollarSign, FileText, CheckCircle2,
  AlertCircle, Bell, TrendingUp, TrendingDown, ArrowUpDown, Globe,
  ZapOff, Calendar, User, MessageSquare, Sparkles, Download,
  Layers, BarChart3, Cpu, BookOpen, Award, ChevronDown, ChevronUp,
  Send, Trash2, Eye, Filter, Star, Zap, AlertTriangle,
  Building2, Mail, Phone, MapPin, Hash, ClipboardList, Lightbulb,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────
type TrainingType = "mobilite_verticale" | "mobilite_horizontale" | "baisse_performance";
type Priority = "LOW" | "MEDIUM" | "HIGH" | "VERY_HIGH";
type Status = "pending" | "approved" | "in_progress" | "completed" | "rejected";

interface Employee {
  id: number; name: string; email: string;
  job_title: string; job_id: number | null;
  department: string; avatar_url: string | null;
  skills: { skill_id: number; skill_name: string; skill_category: string; current_level: number }[];
}

interface Job {
  id: number; title: string; level: string;
  category_name: string; department: string;
  required_skills: { skill_id: number; skill_name: string; required_level: number }[];
}

interface GroupedGap {
  skill_id: number; skill_name: string; skill_category: string;
  required_level: number; avg_gap: number; affected_employees: number;
  employees: { id: number; name: string; avatar_url: string | null; current_level: number; target_level: number }[];
}

interface EmployeeCluster {
  cluster_id: string;
  skill_ids: number[];
  skill_names: string[];
  employees: { id: number; name: string; avatar_url: string | null; job_title: string; department: string; avg_gap: number }[];
  avg_gap: number;
  priority: Priority;
  reason: string;
}

interface TrainingPlan {
  title: string;
  executive_summary: string;
  objectives: string[];
  modules: {
    title: string;
    duration_hours: number;
    description: string;
    methods: string[];
    outcomes: string[];
  }[];
  prerequisites: string;
  evaluation_methods: string[];
  expected_outcomes: string;
  recommended_format: string;
  estimated_total_hours: number;
  pedagogical_approach: string;
}

interface TrainingRequest {
  id: number; title: string; description: string;
  training_type: TrainingType; priority: Priority; status: Status;
  published_to_marketplace: boolean; deadline: string;
  start_date: string; end_date: string; budget: number;
  estimated_hours: number; format: string; is_confidential: boolean;
  objectives: string; expected_outcomes: string;
  trainer_name: string; trainer_avatar: string | null;
  created_at: string; view_count: number;
  employee_count: number; pending_proposals: number;
  target_skills: { skill_name: string; target_level: number }[];
  employee_avatars: { name: string; avatar_url: string | null }[];
}

interface Toast { id: string; type: "success" | "error" | "info" | "warning"; message: string }

// ─── Constants ────────────────────────────────────────────────────────────────
const API_BASE = "http://localhost:5000";
const NVIDIA_API_BASE = "https://integrate.api.nvidia.com/v1";
const NVIDIA_API_KEY = "nvapi-YOUR_NVIDIA_KEY_HERE"; // Remplacer par votre clé

const TRAINING_TYPE_CONFIG: Record<TrainingType, { label: string; icon: React.ReactNode; color: string; bg: string; border: string }> = {
  mobilite_verticale:   { label: "Mobilité Verticale",    icon: <TrendingUp className="w-4 h-4" />,  color: "text-indigo-600 dark:text-indigo-400",  bg: "bg-indigo-50 dark:bg-indigo-900/20",  border: "border-indigo-200 dark:border-indigo-700" },
  mobilite_horizontale: { label: "Mobilité Horizontale",  icon: <ArrowUpDown className="w-4 h-4" />, color: "text-violet-600 dark:text-violet-400",  bg: "bg-violet-50 dark:bg-violet-900/20",  border: "border-violet-200 dark:border-violet-700" },
  baisse_performance:   { label: "Baisse de Performance", icon: <TrendingDown className="w-4 h-4" />,color: "text-amber-600 dark:text-amber-400",   bg: "bg-amber-50 dark:bg-amber-900/20",   border: "border-amber-200 dark:border-amber-700" },
};
const PRIORITY_CFG: Record<Priority, { label: string; color: string; bg: string; dot: string }> = {
  LOW:       { label: "Basse",      color: "text-emerald-700 dark:text-emerald-300", bg: "bg-emerald-50 dark:bg-emerald-900/20", dot: "bg-emerald-400" },
  MEDIUM:    { label: "Moyenne",    color: "text-amber-700 dark:text-amber-300",     bg: "bg-amber-50 dark:bg-amber-900/20",     dot: "bg-amber-400"   },
  HIGH:      { label: "Haute",      color: "text-orange-700 dark:text-orange-300",   bg: "bg-orange-50 dark:bg-orange-900/20",   dot: "bg-orange-500"  },
  VERY_HIGH: { label: "Très haute", color: "text-red-700 dark:text-red-300",         bg: "bg-red-50 dark:bg-red-900/20",         dot: "bg-red-500"     },
};
const STATUS_CFG: Record<Status, { label: string; color: string; bg: string }> = {
  pending:     { label: "En attente",   color: "text-slate-600 dark:text-slate-400",    bg: "bg-slate-100 dark:bg-slate-700"          },
  approved:    { label: "Approuvée",    color: "text-emerald-700 dark:text-emerald-300",bg: "bg-emerald-50 dark:bg-emerald-900/20"    },
  in_progress: { label: "En cours",     color: "text-indigo-700 dark:text-indigo-300",  bg: "bg-indigo-50 dark:bg-indigo-900/20"      },
  completed:   { label: "Terminée",     color: "text-teal-700 dark:text-teal-300",      bg: "bg-teal-50 dark:bg-teal-900/20"          },
  rejected:    { label: "Refusée",      color: "text-red-700 dark:text-red-300",        bg: "bg-red-50 dark:bg-red-900/20"            },
};

function uid() { return Math.random().toString(36).slice(2, 9); }

// ─── Avatar ───────────────────────────────────────────────────────────────────
function Avatar({ name, url, size = "md" }: { name: string; url?: string | null; size?: "xs" | "sm" | "md" | "lg" }) {
  const sz = { xs: "w-6 h-6 text-[9px]", sm: "w-8 h-8 text-xs", md: "w-10 h-10 text-sm", lg: "w-12 h-12 text-base" }[size];
  const initials = name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div className={`${sz} rounded-full bg-gradient-to-br from-indigo-400 to-violet-500 flex items-center justify-center text-white font-bold overflow-hidden flex-shrink-0 ring-2 ring-white dark:ring-slate-800`}>
      {url ? <img src={url} alt={name} className="w-full h-full object-cover" /> : initials}
    </div>
  );
}

function AvatarStack({ items, max = 4 }: { items: { name: string; avatar_url?: string | null }[]; max?: number }) {
  const shown = items.slice(0, max);
  const extra = items.length - max;
  return (
    <div className="flex -space-x-2">
      {shown.map((e, i) => <Avatar key={i} name={e.name} url={e.avatar_url} size="xs" />)}
      {extra > 0 && (
        <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-600 flex items-center justify-center text-[9px] font-bold text-slate-600 dark:text-slate-300 ring-2 ring-white dark:ring-slate-800">
          +{extra}
        </div>
      )}
    </div>
  );
}

// ─── Toast ────────────────────────────────────────────────────────────────────
function ToastContainer({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: string) => void }) {
  return (
    <div className="fixed top-4 right-4 z-50 space-y-2 pointer-events-none">
      {toasts.map(t => (
        <div key={t.id} className={`pointer-events-auto px-4 py-3 rounded-xl shadow-xl flex items-center gap-3 text-white max-w-sm animate-in slide-in-from-right ${t.type === "success" ? "bg-emerald-500" : t.type === "error" ? "bg-red-500" : t.type === "warning" ? "bg-amber-500" : "bg-indigo-500"}`}>
          {t.type === "success" && <CheckCircle2 className="w-4 h-4 flex-shrink-0" />}
          {t.type === "error" && <AlertCircle className="w-4 h-4 flex-shrink-0" />}
          {t.type === "warning" && <AlertTriangle className="w-4 h-4 flex-shrink-0" />}
          {t.type === "info" && <Bell className="w-4 h-4 flex-shrink-0" />}
          <span className="text-sm font-medium flex-1">{t.message}</span>
          <button onClick={() => onDismiss(t.id)} className="hover:opacity-70"><X className="w-4 h-4" /></button>
        </div>
      ))}
    </div>
  );
}

// ─── Skill Level Badge ─────────────────────────────────────────────────────────
function LevelDots({ current, required }: { current: number; required: number }) {
  return (
    <div className="flex gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className={`w-2 h-2 rounded-full ${i < current ? "bg-indigo-500" : i < required ? "bg-red-300 dark:bg-red-700" : "bg-slate-200 dark:bg-slate-600"}`} />
      ))}
    </div>
  );
}

// ─── Gap Bar ──────────────────────────────────────────────────────────────────
function GapBar({ gap, max = 4 }: { gap: number; max?: number }) {
  const pct = Math.min(100, (gap / max) * 100);
  const color = gap >= 3 ? "bg-red-500" : gap >= 2 ? "bg-amber-500" : "bg-emerald-500";
  return (
    <div className="flex items-center gap-2 flex-1">
      <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 w-8 text-right">{Number(gap).toFixed(1)}</span>
    </div>
  );
}

// ─── AI Cluster Engine (client-side) ─────────────────────────────────────────
function computeClusters(gapGroups: GroupedGap[], employees: Employee[]): EmployeeCluster[] {
  const clusters: EmployeeCluster[] = [];
  const processed = new Set<string>();

  // Sort gaps by severity
  const sorted = [...gapGroups].sort((a, b) => b.avg_gap - a.avg_gap);

  for (const gap of sorted) {
    const empIds = new Set(gap.employees.map(e => e.id));
    const clusterKey = [...empIds].sort().join(",");
    if (processed.has(clusterKey) || gap.employees.length < 1) continue;

    // Find overlapping skills (employees sharing multiple gaps)
    const relatedGaps = [gap];
    for (const other of sorted) {
      if (other.skill_id === gap.skill_id) continue;
      const otherIds = new Set(other.employees.map(e => e.id));
      const overlap = [...empIds].filter(id => otherIds.has(id));
      if (overlap.length >= Math.min(2, gap.employees.length * 0.5)) {
        relatedGaps.push(other);
      }
    }

    const allSkillIds = relatedGaps.map(g => g.skill_id);
    const allSkillNames = relatedGaps.map(g => g.skill_name);
    const avgGap = relatedGaps.reduce((s, g) => s + g.avg_gap, 0) / relatedGaps.length;

    // Build employee details
    const empMap = new Map<number, typeof gap.employees[0]>();
    for (const g of relatedGaps) {
      for (const e of g.employees) {
        if (!empMap.has(e.id)) empMap.set(e.id, e);
      }
    }

    const empDetails = [...empMap.values()].map(e => {
      const fullEmp = employees.find(em => em.id === e.id);
      return {
        id: e.id,
        name: e.name,
        avatar_url: e.avatar_url,
        job_title: fullEmp?.job_title || "N/A",
        department: fullEmp?.department || "N/A",
        avg_gap: e.target_level - e.current_level,
      };
    });

    const priority: Priority = avgGap >= 3 ? "VERY_HIGH" : avgGap >= 2 ? "HIGH" : avgGap >= 1 ? "MEDIUM" : "LOW";
    const reason = avgGap >= 3
      ? `Lacune critique nécessitant une intervention immédiate`
      : avgGap >= 2
        ? `Écart significatif impactant la performance opérationnelle`
        : `Amélioration progressive recommandée`;

    const key = empDetails.map(e => e.id).sort().join(",") + "_" + allSkillIds.join(",");
    if (!processed.has(key)) {
      processed.add(key);
      clusters.push({
        cluster_id: uid(),
        skill_ids: allSkillIds,
        skill_names: allSkillNames,
        employees: empDetails,
        avg_gap: avgGap,
        priority,
        reason,
      });
    }
  }

  return clusters.slice(0, 8).sort((a, b) => b.avg_gap - a.avg_gap);
}

// ─── NVIDIA AI Plan Generator ─────────────────────────────────────────────────
async function generateTrainingPlanWithNVIDIA(
  cluster: EmployeeCluster,
  formInfo: { title: string; training_type: string; format: string; budget: number; estimated_hours: number; start_date: string; end_date: string },
  employees: Employee[]
): Promise<TrainingPlan> {
  const empDetails = cluster.employees.map(e => {
    const full = employees.find(em => em.id === e.id);
    const skillsDesc = full?.skills.map(s => `${s.skill_name} (niveau ${s.current_level}/5)`).join(", ") || "";
    return `- ${e.name} | ${e.job_title} | ${e.department} | Compétences actuelles: ${skillsDesc}`;
  }).join("\n");

  const prompt = `Tu es un expert en ingénierie pédagogique et développement des compétences en entreprise. Génère un plan de formation professionnel détaillé en JSON.

CONTEXTE DU GROUPE :
- Compétences ciblées : ${cluster.skill_names.join(", ")}
- Écart moyen : ${cluster.avg_gap.toFixed(1)}/5
- Priorité : ${cluster.priority}
- Raison : ${cluster.reason}
- Nombre d'apprenants : ${cluster.employees.length}

PROFILS DES APPRENANTS :
${empDetails}

PARAMÈTRES DE LA FORMATION :
- Titre : ${formInfo.title}
- Type : ${formInfo.training_type}
- Format : ${formInfo.format}
- Budget : ${formInfo.budget}€
- Durée estimée : ${formInfo.estimated_hours}h
- Période : du ${formInfo.start_date} au ${formInfo.end_date}

Génère UNIQUEMENT un objet JSON valide (sans markdown, sans backtick) avec cette structure exacte :
{
  "title": "titre officiel de la formation",
  "executive_summary": "résumé exécutif de 3-4 phrases pour le cabinet de formation",
  "objectives": ["objectif pédagogique 1", "objectif 2", "objectif 3", "objectif 4"],
  "modules": [
    {
      "title": "titre du module",
      "duration_hours": 4,
      "description": "description détaillée du contenu",
      "methods": ["méthode pédagogique 1", "méthode 2"],
      "outcomes": ["résultat attendu 1", "résultat 2"]
    }
  ],
  "prerequisites": "prérequis nécessaires",
  "evaluation_methods": ["méthode d'évaluation 1", "méthode 2"],
  "expected_outcomes": "résultats globaux attendus post-formation",
  "recommended_format": "format recommandé avec justification",
  "estimated_total_hours": 24,
  "pedagogical_approach": "approche pédagogique détaillée"
}`;

  try {
    const response = await fetch(`${NVIDIA_API_BASE}/chat/completions`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${NVIDIA_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "meta/llama-3.1-70b-instruct",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.3,
        max_tokens: 2000,
      }),
    });

    if (!response.ok) throw new Error("NVIDIA API error");
    const data = await response.json();
    const text = data.choices?.[0]?.message?.content || "";
    const cleaned = text.replace(/```json|```/g, "").trim();
    return JSON.parse(cleaned) as TrainingPlan;
  } catch {
    // Fallback plan if API fails
    return generateFallbackPlan(cluster, formInfo);
  }
}

function generateFallbackPlan(cluster: EmployeeCluster, formInfo: any): TrainingPlan {
  const skills = cluster.skill_names.join(", ");
  return {
    title: formInfo.title || `Formation : ${skills}`,
    executive_summary: `Ce programme de formation vise à combler les lacunes identifiées en ${skills} pour un groupe de ${cluster.employees.length} collaborateur(s). Le niveau d'écart moyen de ${cluster.avg_gap.toFixed(1)}/5 justifie une intervention structurée et ciblée afin de renforcer la performance opérationnelle de l'équipe.`,
    objectives: [
      `Maîtriser les fondamentaux de ${cluster.skill_names[0]}`,
      `Appliquer les meilleures pratiques en contexte professionnel`,
      `Développer une autonomie opérationnelle sur les compétences ciblées`,
      `Évaluer et améliorer continuellement les acquis post-formation`,
    ],
    modules: [
      {
        title: `Diagnostic et fondamentaux — ${skills}`,
        duration_hours: Math.round(formInfo.estimated_hours * 0.3),
        description: `Évaluation du niveau initial des participants et introduction aux concepts fondamentaux nécessaires pour atteindre le niveau cible.`,
        methods: ["Atelier diagnostic", "Exposé interactif", "Quiz d'évaluation"],
        outcomes: ["Identification précise des lacunes individuelles", "Maîtrise des bases théoriques"],
      },
      {
        title: `Mise en pratique et cas concrets`,
        duration_hours: Math.round(formInfo.estimated_hours * 0.5),
        description: `Application des concepts à travers des exercices pratiques, études de cas tirés du contexte métier des participants.`,
        methods: ["Ateliers pratiques", "Études de cas", "Jeux de rôle", "Travaux en binôme"],
        outcomes: ["Application opérationnelle des compétences", "Résolution autonome de problèmes courants"],
      },
      {
        title: `Consolidation et évaluation finale`,
        duration_hours: Math.round(formInfo.estimated_hours * 0.2),
        description: `Synthèse des apprentissages, évaluation des acquis et définition d'un plan d'action individuel post-formation.`,
        methods: ["Projet intégrateur", "Évaluation formative", "Debriefing collectif"],
        outcomes: ["Validation des compétences acquises", "Plan d'action personnalisé"],
      },
    ],
    prerequisites: `Connaissance de base du poste et des outils métier. Aucun prérequis technique spécifique requis.`,
    evaluation_methods: ["QCM de validation des acquis", "Mise en situation pratique", "Grille d'observation formateur", "Enquête de satisfaction post-formation"],
    expected_outcomes: `À l'issue de cette formation, les participants auront réduit leur écart de compétences de ${cluster.avg_gap.toFixed(1)} à moins de 0.5 point en moyenne, leur permettant d'opérer avec pleine autonomie sur les compétences ciblées.`,
    recommended_format: `${formInfo.format === "hybride" ? "Format hybride recommandé : 60% présentiel pour les ateliers pratiques, 40% distanciel pour les apports théoriques" : formInfo.format === "presentiel" ? "Format présentiel exclusif pour maximiser les interactions et ateliers pratiques" : "Format distanciel structuré avec sessions synchrones hebdomadaires"}`,
    estimated_total_hours: formInfo.estimated_hours,
    pedagogical_approach: `Approche par compétences (APC) centrée sur l'apprenant. Le parcours alterne phases théoriques courtes et longues périodes d'application pratique dans le contexte professionnel réel des participants. Un suivi individuel est prévu à J+30 et J+90 pour mesurer le transfert des acquis.`,
  };
}

// ─── PDF Generator ────────────────────────────────────────────────────────────
function generatePDFReport(
  plan: TrainingPlan,
  cluster: EmployeeCluster,
  formInfo: any,
  employees: Employee[]
): void {
  const today = new Date().toLocaleDateString("fr-FR", { year: "numeric", month: "long", day: "numeric" });

  // ── Tableau des participants ──────────────────────────────────────────────
  const empRows = cluster.employees.map((e, idx) => `
    <tr class="${idx % 2 === 1 ? "row-alt" : ""}">
      <td class="td-name">
        <div class="emp-avatar">${e.name.split(" ").map((n: string) => n[0]).slice(0, 2).join("").toUpperCase()}</div>
        <span>${e.name}</span>
      </td>
      <td>${e.job_title}</td>
      <td>${e.department}</td>
      <td>
        <div class="skills-cell">
          ${cluster.skill_names.map((s: string) => `<span class="skill-tag">${s}</span>`).join("")}
        </div>
      </td>
      <td class="td-gap">
        <div class="gap-bar-wrap">
          <div class="gap-bar-track">
            <div class="gap-bar-fill" style="width:${Math.min(100, (e.avg_gap / 4) * 100).toFixed(0)}%; background:${e.avg_gap >= 3 ? "#ef4444" : e.avg_gap >= 2 ? "#f59e0b" : "#10b981"}"></div>
          </div>
          <span class="gap-label">${e.avg_gap.toFixed(1)}/5</span>
        </div>
      </td>
      <td><span class="badge badge-${cluster.priority.toLowerCase()}">${PRIORITY_CFG[cluster.priority].label}</span></td>
    </tr>`).join("");

  // ── Modules ───────────────────────────────────────────────────────────────
  const modulesHTML = plan.modules.map((m, i) => `
    <div class="module">
      <div class="module-header">
        <div class="module-num-badge">M${i + 1}</div>
        <div class="module-header-body">
          <span class="module-title">${m.title}</span>
        </div>
        <span class="module-hours">${m.duration_hours}h</span>
      </div>
      <div class="module-desc">${m.description}</div>
      <div class="module-cols">
        <div class="module-col">
          <div class="module-col-label">Méthodes pédagogiques</div>
          <ul class="module-list">
            ${m.methods.map((met: string) => `<li><span class="list-arrow">→</span>${met}</li>`).join("")}
          </ul>
        </div>
        <div class="module-col">
          <div class="module-col-label">Résultats attendus</div>
          <ul class="module-list">
            ${m.outcomes.map((o: string) => `<li><span class="list-arrow check">✓</span>${o}</li>`).join("")}
          </ul>
        </div>
      </div>
    </div>`).join("");

  // ── Objectifs ─────────────────────────────────────────────────────────────
  const objectivesHTML = plan.objectives.map((obj, i) => `
    <div class="objective-item">
      <div class="objective-num">${i + 1}</div>
      <div class="objective-text">${obj}</div>
    </div>`).join("");

  // ── Méthodes d'évaluation ─────────────────────────────────────────────────
  const evalHTML = plan.evaluation_methods.map((m: string) => `
    <li>
      <span class="eval-icon">✓</span>
      <span>${m}</span>
    </li>`).join("");

  // ── Format display ────────────────────────────────────────────────────────
  const formatLabel = formInfo.format === "presentiel" ? "Présentiel" : formInfo.format === "distanciel" ? "Distanciel" : "Hybride";
  const typeLabel = formInfo.training_type === "mobilite_verticale" ? "Mobilité Verticale" : formInfo.training_type === "mobilite_horizontale" ? "Mobilité Horizontale" : "Amélioration Performance";

  const html = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${plan.title}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&family=Playfair+Display:wght@700;800&display=swap');

    /* ── Reset & Base ───────────────────────────────────── */
    *, *::before, *::after { margin: 0; padding: 0; box-sizing: border-box; }
    html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body {
      font-family: 'Inter', 'Segoe UI', Arial, sans-serif;
      font-size: 10.5pt;
      line-height: 1.65;
      color: #1e293b;
      background: #ffffff;
    }

    /* ── Page layout ────────────────────────────────────── */
    @page { size: A4; margin: 0; }
    @media print {
      body { background: #fff; }
      .no-print { display: none !important; }
      .page-break { page-break-before: always; }
      .page { page-break-inside: avoid; }
    }

    /* ── COVER PAGE ─────────────────────────────────────── */
    .cover {
      width: 100%;
      min-height: 100vh;
      background: linear-gradient(150deg, #0f0c29 0%, #1e1b4b 35%, #312e81 70%, #4c1d95 100%);
      color: #ffffff;
      display: flex;
      flex-direction: column;
      padding: 56px 64px;
      position: relative;
      overflow: hidden;
    }
    .cover::before {
      content: "";
      position: absolute;
      top: -120px; right: -120px;
      width: 480px; height: 480px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(139,92,246,0.25) 0%, transparent 70%);
      pointer-events: none;
    }
    .cover::after {
      content: "";
      position: absolute;
      bottom: -80px; left: -80px;
      width: 320px; height: 320px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(99,102,241,0.2) 0%, transparent 70%);
      pointer-events: none;
    }

    .cover-header { display: flex; align-items: center; gap: 14px; margin-bottom: 72px; }
    .cover-logo-box {
      width: 52px; height: 52px;
      background: rgba(255,255,255,0.12);
      border: 1px solid rgba(255,255,255,0.2);
      border-radius: 14px;
      display: flex; align-items: center; justify-content: center;
      font-size: 26px;
    }
    .cover-logo-label { font-size: 13px; font-weight: 700; letter-spacing: 0.08em; opacity: 0.85; text-transform: uppercase; }

    .cover-body { flex: 1; display: flex; flex-direction: column; justify-content: center; padding-bottom: 24px; }
    .cover-confidential {
      display: inline-flex; align-items: center; gap: 6px;
      background: rgba(139,92,246,0.3);
      border: 1px solid rgba(139,92,246,0.5);
      color: #c4b5fd;
      font-size: 9px; font-weight: 700;
      letter-spacing: 0.18em; text-transform: uppercase;
      padding: 5px 14px; border-radius: 100px;
      margin-bottom: 28px;
      width: fit-content;
    }
    .cover-title {
      font-family: 'Playfair Display', Georgia, serif;
      font-size: 34px; font-weight: 800;
      line-height: 1.18;
      margin-bottom: 18px;
      max-width: 580px;
      letter-spacing: -0.01em;
    }
    .cover-subtitle { font-size: 13px; opacity: 0.65; margin-bottom: 36px; font-weight: 400; }
    .cover-priority-badge {
      display: inline-flex; align-items: center; gap: 8px;
      padding: 8px 22px; border-radius: 100px;
      font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase;
      margin-bottom: 48px;
    }
    .priority-very_high { background: #fef2f2; color: #991b1b; }
    .priority-high      { background: #fff7ed; color: #9a3412; }
    .priority-medium    { background: #fffbeb; color: #92400e; }
    .priority-low       { background: #f0fdf4; color: #14532d; }

    .cover-kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; max-width: 680px; }
    .cover-kpi {
      background: rgba(255,255,255,0.07);
      border: 1px solid rgba(255,255,255,0.13);
      border-radius: 14px;
      padding: 18px 20px;
    }
    .cover-kpi-label { font-size: 9px; text-transform: uppercase; letter-spacing: 0.12em; opacity: 0.55; margin-bottom: 8px; }
    .cover-kpi-value { font-size: 17px; font-weight: 700; letter-spacing: -0.01em; }

    .cover-footer {
      display: flex; justify-content: space-between; align-items: center;
      border-top: 1px solid rgba(255,255,255,0.12);
      padding-top: 20px; margin-top: 40px;
      font-size: 9.5px; opacity: 0.5;
    }

    /* ── CONTENT PAGES ──────────────────────────────────── */
    .content-page {
      padding: 52px 60px;
      min-height: 100vh;
      position: relative;
    }
    .content-page + .content-page { border-top: none; }

    /* Page header stripe */
    .page-stripe {
      display: flex; align-items: center; justify-content: space-between;
      margin-bottom: 40px;
      padding-bottom: 16px;
      border-bottom: 2px solid #e2e8f0;
    }
    .page-stripe-left { display: flex; align-items: center; gap: 10px; }
    .page-stripe-dot { width: 10px; height: 10px; border-radius: 50%; background: #6366f1; }
    .page-stripe-title { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.14em; color: #94a3b8; }
    .page-stripe-right { font-size: 9px; color: #cbd5e1; }

    /* Sections */
    .section { margin-bottom: 40px; }
    .section-header {
      display: flex; align-items: center; gap: 14px;
      margin-bottom: 20px;
      padding-bottom: 13px;
      border-bottom: 1.5px solid #f1f5f9;
    }
    .section-icon {
      width: 38px; height: 38px;
      border-radius: 10px;
      display: flex; align-items: center; justify-content: center;
      font-size: 17px; flex-shrink: 0;
    }
    .si-purple { background: #ede9fe; }
    .si-blue   { background: #dbeafe; }
    .si-green  { background: #dcfce7; }
    .si-amber  { background: #fef3c7; }
    .si-red    { background: #fee2e2; }
    .section-header-text { display: flex; flex-direction: column; gap: 2px; }
    .section-num { font-size: 9px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.12em; }
    .section-title { font-size: 15px; font-weight: 700; color: #0f172a; letter-spacing: -0.01em; }

    /* Summary box */
    .summary-box {
      background: linear-gradient(135deg, #f8faff 0%, #eef2ff 100%);
      border: 1px solid #c7d2fe;
      border-left: 4px solid #6366f1;
      border-radius: 12px;
      padding: 22px 26px;
      font-size: 11pt;
      line-height: 1.75;
      color: #334155;
    }

    /* Info grid */
    .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .info-item {
      background: #f8fafc;
      border: 1px solid #e8ecf0;
      border-radius: 10px;
      padding: 14px 16px;
    }
    .info-label { font-size: 8.5px; text-transform: uppercase; letter-spacing: 0.1em; color: #94a3b8; font-weight: 600; margin-bottom: 6px; }
    .info-value { font-size: 11pt; font-weight: 600; color: #1e293b; }

    /* Skills tags */
    .skills-row { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 4px; }
    .skill-tag-lg {
      background: #ede9fe;
      color: #5b21b6;
      border: 1px solid #c4b5fd;
      padding: 6px 16px;
      border-radius: 100px;
      font-size: 10pt; font-weight: 500;
      white-space: nowrap;
    }

    /* Objectives grid */
    .objectives-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .objective-item {
      display: flex; gap: 12px; align-items: flex-start;
      padding: 14px 16px;
      background: #f8fafc;
      border: 1px solid #e8ecf0;
      border-radius: 10px;
    }
    .objective-num {
      width: 26px; height: 26px; flex-shrink: 0;
      background: #6366f1;
      color: #ffffff;
      border-radius: 7px;
      display: flex; align-items: center; justify-content: center;
      font-size: 11px; font-weight: 700;
      margin-top: 1px;
    }
    .objective-text { font-size: 10pt; color: #374151; line-height: 1.55; flex: 1; }

    /* Participants table */
    .table-wrap {
      border-radius: 12px;
      overflow: hidden;
      border: 1px solid #e2e8f0;
      width: 100%;
    }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    thead tr { background: #1e1b4b; }
    th {
      color: #ffffff;
      padding: 11px 13px;
      text-align: left;
      font-size: 8.5px;
      text-transform: uppercase;
      letter-spacing: 0.09em;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
    }
    /* Column widths */
    th:nth-child(1) { width: 18%; }
    th:nth-child(2) { width: 17%; }
    th:nth-child(3) { width: 14%; }
    th:nth-child(4) { width: 27%; }
    th:nth-child(5) { width: 14%; }
    th:nth-child(6) { width: 10%; }
    td {
      padding: 10px 13px;
      font-size: 9.5pt;
      color: #374151;
      border-bottom: 1px solid #f1f5f9;
      vertical-align: middle;
      word-wrap: break-word;
      overflow-wrap: break-word;
    }
    tr.row-alt td { background: #f8fafc; }
    tr:last-child td { border-bottom: none; }

    /* Employee name cell */
    .td-name { display: flex; align-items: center; gap: 9px; }
    .emp-avatar {
      width: 30px; height: 30px; flex-shrink: 0;
      border-radius: 50%;
      background: linear-gradient(135deg, #6366f1, #8b5cf6);
      color: #fff;
      font-size: 9px; font-weight: 700;
      display: flex; align-items: center; justify-content: center;
    }

    /* Skills cell */
    .skills-cell { display: flex; flex-wrap: wrap; gap: 4px; }
    .skill-tag {
      background: #ede9fe; color: #5b21b6;
      border: 1px solid #ddd6fe;
      padding: 2px 8px; border-radius: 100px;
      font-size: 8px; font-weight: 500;
      white-space: nowrap;
    }

    /* Gap bar in table */
    .td-gap { min-width: 100px; }
    .gap-bar-wrap { display: flex; align-items: center; gap: 7px; }
    .gap-bar-track { flex: 1; height: 5px; background: #e2e8f0; border-radius: 10px; overflow: hidden; }
    .gap-bar-fill { height: 100%; border-radius: 10px; }
    .gap-label { font-size: 9px; font-weight: 600; color: #64748b; white-space: nowrap; min-width: 28px; }

    /* Badge */
    .badge {
      display: inline-block;
      padding: 3px 10px; border-radius: 100px;
      font-size: 8px; font-weight: 700;
      text-transform: uppercase; letter-spacing: 0.05em;
      white-space: nowrap;
    }
    .badge-very_high { background: #fee2e2; color: #991b1b; }
    .badge-high      { background: #fed7aa; color: #9a3412; }
    .badge-medium    { background: #fef3c7; color: #92400e; }
    .badge-low       { background: #dcfce7; color: #14532d; }

    /* Prerequisites */
    .prereq-box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 18px 20px;
      font-size: 10.5pt;
      line-height: 1.7;
      color: #374151;
    }

    /* Module cards */
    .module {
      border: 1px solid #e2e8f0;
      border-radius: 13px;
      overflow: hidden;
      margin-bottom: 18px;
      page-break-inside: avoid;
    }
    .module-header {
      background: linear-gradient(90deg, #1e1b4b 0%, #312e81 100%);
      color: #ffffff;
      padding: 13px 20px;
      display: flex; align-items: center; gap: 14px;
    }
    .module-num-badge {
      width: 30px; height: 30px; flex-shrink: 0;
      background: rgba(255,255,255,0.15);
      border: 1px solid rgba(255,255,255,0.25);
      border-radius: 8px;
      display: flex; align-items: center; justify-content: center;
      font-size: 11px; font-weight: 800;
    }
    .module-header-body { flex: 1; min-width: 0; }
    .module-title { font-size: 11.5pt; font-weight: 600; white-space: normal; word-wrap: break-word; }
    .module-hours {
      background: rgba(255,255,255,0.15);
      border: 1px solid rgba(255,255,255,0.25);
      padding: 4px 13px; border-radius: 100px;
      font-size: 10px; font-weight: 700;
      white-space: nowrap; flex-shrink: 0;
    }
    .module-desc {
      padding: 15px 20px;
      font-size: 10.5pt; color: #475569; line-height: 1.65;
      background: #fafbff;
      border-bottom: 1px solid #e8ecf0;
    }
    .module-cols {
      display: grid; grid-template-columns: 1fr 1fr;
      padding: 16px 20px; gap: 24px;
      background: #ffffff;
    }
    .module-col-label {
      font-size: 8.5px; text-transform: uppercase; letter-spacing: 0.1em;
      color: #64748b; font-weight: 700;
      margin-bottom: 10px;
    }
    .module-list { list-style: none; }
    .module-list li {
      display: flex; align-items: flex-start; gap: 8px;
      font-size: 10pt; color: #374151;
      padding: 4px 0;
      line-height: 1.5;
    }
    .list-arrow { color: #6366f1; font-weight: 700; flex-shrink: 0; margin-top: 1px; }
    .list-arrow.check { color: #10b981; }

    /* Eval list */
    .eval-list { list-style: none; }
    .eval-list li {
      display: flex; align-items: flex-start; gap: 12px;
      padding: 11px 0;
      border-bottom: 1px solid #f1f5f9;
      font-size: 10.5pt; color: #374151; line-height: 1.5;
    }
    .eval-list li:last-child { border-bottom: none; }
    .eval-icon { color: #10b981; font-weight: 700; flex-shrink: 0; font-size: 13px; margin-top: 1px; }

    /* Outcomes box */
    .outcomes-box {
      background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%);
      border: 1px solid #86efac;
      border-left: 4px solid #22c55e;
      border-radius: 12px;
      padding: 20px 24px;
      font-size: 11pt; line-height: 1.75; color: #14532d;
    }

    /* Approach box */
    .approach-box {
      background: #f8faff;
      border: 1px solid #c7d2fe;
      border-radius: 12px;
      padding: 20px 24px;
      font-size: 10.5pt; line-height: 1.75; color: #374151;
    }

    /* Format box */
    .format-box {
      background: #fffbeb;
      border: 1px solid #fde68a;
      border-left: 4px solid #f59e0b;
      border-radius: 12px;
      padding: 18px 24px;
      font-size: 10.5pt; line-height: 1.7; color: #451a03;
    }

    /* Colophon */
    .colophon {
      margin-top: 48px;
      padding: 22px 28px;
      background: #1e1b4b;
      border-radius: 12px;
      color: #ffffff;
      text-align: center;
    }
    .colophon-tag { font-size: 8.5px; opacity: 0.5; letter-spacing: 0.12em; text-transform: uppercase; margin-bottom: 8px; }
    .colophon-name { font-size: 12pt; font-weight: 600; margin-bottom: 5px; }
    .colophon-date { font-size: 10pt; opacity: 0.6; }
  </style>
</head>
<body>

<!-- ══════════════════════════════════════════════════════════
     PAGE DE COUVERTURE
══════════════════════════════════════════════════════════ -->
<div class="cover">
  <div class="cover-header">
    <div class="cover-logo-box">🎓</div>
    <div class="cover-logo-label">Plan de Formation Professionnel</div>
  </div>

  <div class="cover-body">
    <div class="cover-confidential">🔒 Document Confidentiel — Cabinet de Formation</div>
    <h1 class="cover-title">${plan.title}</h1>
    <p class="cover-subtitle">Rapport de développement des compétences · Généré le ${today}</p>
    <div class="cover-priority-badge priority-${cluster.priority.toLowerCase()}">
      ${PRIORITY_CFG[cluster.priority].label} priorité
    </div>

    <div class="cover-kpis">
      <div class="cover-kpi">
        <div class="cover-kpi-label">👥 Apprenants</div>
        <div class="cover-kpi-value">${cluster.employees.length} collaborateur(s)</div>
      </div>
      <div class="cover-kpi">
        <div class="cover-kpi-label">⏱ Durée totale</div>
        <div class="cover-kpi-value">${plan.estimated_total_hours}h</div>
      </div>
      <div class="cover-kpi">
        <div class="cover-kpi-label">💰 Budget</div>
        <div class="cover-kpi-value">${formInfo.budget ? Number(formInfo.budget).toLocaleString("fr-FR") + " €" : "Sur devis"}</div>
      </div>
      <div class="cover-kpi">
        <div class="cover-kpi-label">📅 Début prévu</div>
        <div class="cover-kpi-value">${formInfo.start_date || "À définir"}</div>
      </div>
      <div class="cover-kpi">
        <div class="cover-kpi-label">🎯 Compétences</div>
        <div class="cover-kpi-value">${cluster.skill_names.length} compétence(s)</div>
      </div>
      <div class="cover-kpi">
        <div class="cover-kpi-label">📊 Écart moyen</div>
        <div class="cover-kpi-value">${cluster.avg_gap.toFixed(1)} / 5</div>
      </div>
    </div>
  </div>

  <div class="cover-footer">
    <span>Système de Gestion des Compétences & Formation</span>
    <span>${today}</span>
  </div>
</div>

<!-- ══════════════════════════════════════════════════════════
     PAGE 1 — RÉSUMÉ, COMPÉTENCES & OBJECTIFS
══════════════════════════════════════════════════════════ -->
<div class="content-page page-break">
  <div class="page-stripe">
    <div class="page-stripe-left">
      <div class="page-stripe-dot"></div>
      <span class="page-stripe-title">Résumé &amp; Contexte</span>
    </div>
    <span class="page-stripe-right">${plan.title}</span>
  </div>

  <!-- Section 01 — Résumé exécutif -->
  <div class="section">
    <div class="section-header">
      <div class="section-icon si-purple">📋</div>
      <div class="section-header-text">
        <span class="section-num">Section 01</span>
        <span class="section-title">Résumé Exécutif</span>
      </div>
    </div>
    <div class="summary-box">${plan.executive_summary}</div>
  </div>

  <!-- Section 02 — Compétences ciblées -->
  <div class="section">
    <div class="section-header">
      <div class="section-icon si-blue">🎯</div>
      <div class="section-header-text">
        <span class="section-num">Section 02</span>
        <span class="section-title">Compétences Ciblées</span>
      </div>
    </div>
    <div class="skills-row">
      ${cluster.skill_names.map((s: string) => `<span class="skill-tag-lg">⚡ ${s}</span>`).join("")}
    </div>
    <div style="margin-top: 18px;" class="info-grid">
      <div class="info-item">
        <div class="info-label">Format de formation</div>
        <div class="info-value">${formatLabel}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Type de formation</div>
        <div class="info-value">${typeLabel}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Date de début</div>
        <div class="info-value">${formInfo.start_date || "À définir avec le cabinet"}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Date de fin estimée</div>
        <div class="info-value">${formInfo.end_date || "À définir avec le cabinet"}</div>
      </div>
    </div>
  </div>

  <!-- Section 03 — Objectifs pédagogiques -->
  <div class="section">
    <div class="section-header">
      <div class="section-icon si-green">🎓</div>
      <div class="section-header-text">
        <span class="section-num">Section 03</span>
        <span class="section-title">Objectifs Pédagogiques</span>
      </div>
    </div>
    <div class="objectives-grid">${objectivesHTML}</div>
  </div>
</div>

<!-- ══════════════════════════════════════════════════════════
     PAGE 2 — PARTICIPANTS & PRÉREQUIS
══════════════════════════════════════════════════════════ -->
<div class="content-page page-break">
  <div class="page-stripe">
    <div class="page-stripe-left">
      <div class="page-stripe-dot" style="background:#f59e0b"></div>
      <span class="page-stripe-title">Participants &amp; Prérequis</span>
    </div>
    <span class="page-stripe-right">${plan.title}</span>
  </div>

  <!-- Section 04 — Profils participants -->
  <div class="section">
    <div class="section-header">
      <div class="section-icon si-amber">👥</div>
      <div class="section-header-text">
        <span class="section-num">Section 04</span>
        <span class="section-title">Profils des Participants — ${cluster.employees.length} Collaborateur(s)</span>
      </div>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Nom complet</th>
            <th>Poste occupé</th>
            <th>Département</th>
            <th>Compétences à développer</th>
            <th>Écart</th>
            <th>Priorité</th>
          </tr>
        </thead>
        <tbody>${empRows}</tbody>
      </table>
    </div>
  </div>

  <!-- Section 05 — Prérequis -->
  <div class="section">
    <div class="section-header">
      <div class="section-icon si-purple">📚</div>
      <div class="section-header-text">
        <span class="section-num">Section 05</span>
        <span class="section-title">Prérequis</span>
      </div>
    </div>
    <div class="prereq-box">${plan.prerequisites}</div>
  </div>
</div>

<!-- ══════════════════════════════════════════════════════════
     PAGE 3 — PROGRAMME DES MODULES
══════════════════════════════════════════════════════════ -->
<div class="content-page page-break">
  <div class="page-stripe">
    <div class="page-stripe-left">
      <div class="page-stripe-dot" style="background:#3b82f6"></div>
      <span class="page-stripe-title">Programme Détaillé</span>
    </div>
    <span class="page-stripe-right">${plan.title}</span>
  </div>

  <!-- Section 06 — Modules -->
  <div class="section">
    <div class="section-header">
      <div class="section-icon si-blue">🗂</div>
      <div class="section-header-text">
        <span class="section-num">Section 06</span>
        <span class="section-title">Programme Détaillé des Modules</span>
      </div>
    </div>
    ${modulesHTML}
  </div>
</div>

<!-- ══════════════════════════════════════════════════════════
     PAGE 4 — ÉVALUATION & RÉSULTATS
══════════════════════════════════════════════════════════ -->
<div class="content-page page-break">
  <div class="page-stripe">
    <div class="page-stripe-left">
      <div class="page-stripe-dot" style="background:#10b981"></div>
      <span class="page-stripe-title">Évaluation &amp; Résultats</span>
    </div>
    <span class="page-stripe-right">${plan.title}</span>
  </div>

  <!-- Section 07 — Méthodes d'évaluation -->
  <div class="section">
    <div class="section-header">
      <div class="section-icon si-green">✅</div>
      <div class="section-header-text">
        <span class="section-num">Section 07</span>
        <span class="section-title">Méthodes d'Évaluation</span>
      </div>
    </div>
    <ul class="eval-list">${evalHTML}</ul>
  </div>

  <!-- Section 08 — Résultats attendus -->
  <div class="section">
    <div class="section-header">
      <div class="section-icon si-green">🚀</div>
      <div class="section-header-text">
        <span class="section-num">Section 08</span>
        <span class="section-title">Résultats Attendus Post-Formation</span>
      </div>
    </div>
    <div class="outcomes-box">${plan.expected_outcomes}</div>
  </div>

  <!-- Section 09 — Approche pédagogique -->
  <div class="section">
    <div class="section-header">
      <div class="section-icon si-purple">🧠</div>
      <div class="section-header-text">
        <span class="section-num">Section 09</span>
        <span class="section-title">Approche Pédagogique</span>
      </div>
    </div>
    <div class="approach-box">${plan.pedagogical_approach}</div>
  </div>

  <!-- Section 10 — Format recommandé -->
  <div class="section">
    <div class="section-header">
      <div class="section-icon si-amber">📐</div>
      <div class="section-header-text">
        <span class="section-num">Section 10</span>
        <span class="section-title">Format Recommandé</span>
      </div>
    </div>
    <div class="format-box">${plan.recommended_format}</div>
  </div>

  <!-- Colophon -->
  <div class="colophon">
    <div class="colophon-tag">Document généré par Intelligence Artificielle — NVIDIA LLaMA 3.1</div>
    <div class="colophon-name">Système de Gestion des Compétences &amp; Formation</div>
    <div class="colophon-date">${today} · Confidentiel · Usage interne uniquement</div>
  </div>
</div>

<script>
  window.onload = function () {
    setTimeout(function () { window.print(); }, 400);
  };
</script>
</body>
</html>`;

  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const win = window.open(url, "_blank");
  if (win) win.focus();
}

// ─── Wizard Steps Config ───────────────────────────────────────────────────────
const WIZARD_STEPS = [
  { id: 0, label: "Regroupement IA", icon: <Cpu className="w-4 h-4" /> },
  { id: 1, label: "Sélection",       icon: <Users className="w-4 h-4" /> },
  { id: 2, label: "Informations",    icon: <FileText className="w-4 h-4" /> },
  { id: 3, label: "Plan IA",         icon: <Sparkles className="w-4 h-4" /> },
  { id: 4, label: "Export & Envoi",  icon: <Download className="w-4 h-4" /> },
];

// ─── Main Component ────────────────────────────────────────────────────────────
export default function TrainingRequestsPage() {
  const { token } = useAuth();

  // Data
  const [employees, setEmployees]   = useState<Employee[]>([]);
  const [gapGroups, setGapGroups]   = useState<GroupedGap[]>([]);
  const [requests, setRequests]     = useState<TrainingRequest[]>([]);
  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // UI
  const [toasts, setToasts]         = useState<Toast[]>([]);
  const [activeTab, setActiveTab]   = useState<"requests" | "new">("requests");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Wizard
  const [step, setStep]             = useState(0);
  const [clusters, setClusters]     = useState<EmployeeCluster[]>([]);
  const [selectedCluster, setSelectedCluster] = useState<EmployeeCluster | null>(null);
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<number[]>([]);
  const [trainingPlan, setTrainingPlan]   = useState<TrainingPlan | null>(null);
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [expandedCluster, setExpandedCluster] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: "", description: "", training_type: "baisse_performance" as TrainingType,
    format: "hybride", budget: 0, estimated_hours: 0,
    start_date: "", end_date: "", priority: "MEDIUM" as Priority,
    is_confidential: false, objectives: "", expected_outcomes: "",
  });

  const toast = useCallback((type: Toast["type"], message: string) => {
    const id = uid();
    setToasts(p => [...p, { id, type, message }]);
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 4000);
  }, []);

  // Fetch data
  const fetchAll = useCallback(async (silent = false) => {
    if (!token) return;
    if (!silent) setLoading(true); else setRefreshing(true);
    try {
      const [empR, reqR, gapR] = await Promise.all([
        fetch(`${API_BASE}/hr/employees`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API_BASE}/hr/training-requests`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API_BASE}/hr/skill-gaps`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      const [empD, reqD, gapD] = await Promise.all([
        empR.ok ? empR.json() : { employees: [] },
        reqR.ok ? reqR.json() : { requests: [] },
        gapR.ok ? gapR.json() : { gaps: [] },
      ]);
      const emps = empD.employees ?? [];
      const gaps = gapD.gaps ?? [];
      setEmployees(emps);
      setRequests(reqD.requests ?? []);
      setGapGroups(gaps);
      setClusters(computeClusters(gaps, emps));
    } catch {
      toast("error", "Erreur lors du chargement des données");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, toast]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Auto-fill form when cluster selected
  useEffect(() => {
    if (!selectedCluster) return;
    const skills = selectedCluster.skill_names.join(", ");
    const hrs = Math.round(selectedCluster.avg_gap * 12 * selectedCluster.employees.length / selectedCluster.employees.length);
    setForm(f => ({
      ...f,
      title: `Formation ${skills}`,
      description: `Programme de développement des compétences pour ${selectedCluster.employees.length} collaborateur(s) : ${skills}.`,
      estimated_hours: Math.max(hrs, 8),
      budget: selectedCluster.employees.length * Math.max(hrs, 8) * 60,
      priority: selectedCluster.priority,
    }));
    setSelectedEmployeeIds(selectedCluster.employees.map(e => e.id));
  }, [selectedCluster]);

  const handleSelectCluster = (c: EmployeeCluster) => {
    setSelectedCluster(c);
    setSelectedEmployeeIds(c.employees.map(e => e.id));
  };

  const handleGeneratePlan = async () => {
    if (!selectedCluster) return;
    setGeneratingPlan(true);
    try {
      const plan = await generateTrainingPlanWithNVIDIA(selectedCluster, form, employees);
      setTrainingPlan(plan);
      setForm(f => ({
        ...f,
        objectives: plan.objectives.join("\n"),
        expected_outcomes: plan.expected_outcomes,
        estimated_hours: plan.estimated_total_hours,
      }));
      toast("success", "Plan de formation généré avec succès par l'IA !");
    } catch {
      toast("error", "Erreur lors de la génération du plan");
    } finally {
      setGeneratingPlan(false);
    }
  };

  const handleExportPDF = () => {
    if (!trainingPlan || !selectedCluster) return;
    generatePDFReport(trainingPlan, selectedCluster, form, employees);
    toast("success", "Rapport PDF généré — prêt à transmettre au cabinet !");
  };

  const handleSubmit = async () => {
    if (!selectedCluster || !token) return;
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        training_type: form.training_type,
        employee_ids: selectedEmployeeIds,
        skills: selectedCluster.skill_ids.map(id => ({
          skill_id: id,
          target_level: gapGroups.find(g => g.skill_id === id)?.required_level ?? 3,
        })),
        ai_generated_plan: trainingPlan ? JSON.stringify(trainingPlan) : null,
      };
      const res = await fetch(`${API_BASE}/hr/training-requests`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        toast("success", "Demande de formation créée et enregistrée avec succès !");
        setActiveTab("requests");
        setStep(0);
        setSelectedCluster(null);
        setTrainingPlan(null);
        fetchAll(true);
      } else throw new Error();
    } catch {
      toast("error", "Erreur lors de la création de la demande");
    } finally {
      setSubmitting(false);
    }
  };

  const filteredRequests = useMemo(() => requests.filter(r => {
    const matchSearch = !searchTerm || r.title.toLowerCase().includes(searchTerm.toLowerCase());
    const matchStatus = statusFilter === "all" || r.status === statusFilter;
    return matchSearch && matchStatus;
  }), [requests, searchTerm, statusFilter]);

  const stats = useMemo(() => ({
    total:    requests.length,
    pending:  requests.filter(r => r.status === "pending").length,
    approved: requests.filter(r => r.status === "approved").length,
    gaps:     gapGroups.length,
    clusters: clusters.length,
  }), [requests, gapGroups, clusters]);

  if (loading) return (
    <div className="p-6 flex items-center justify-center min-h-[400px]">
      <div className="text-center space-y-3">
        <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm text-slate-500 dark:text-slate-400">Chargement des données RH…</p>
      </div>
    </div>
  );

  return (
    <div className="p-4 lg:p-6 space-y-6">
      <ToastContainer toasts={toasts} onDismiss={id => setToasts(p => p.filter(t => t.id !== id))} />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-7 h-7 text-indigo-600" />
            Plans de Formation
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-0.5">
            Regroupement IA · Génération de plan · Export rapport cabinet
          </p>
        </div>
        <div className="flex gap-2 self-start sm:self-auto">
          <button onClick={() => fetchAll(true)} disabled={refreshing}
            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-indigo-600 transition-colors">
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
          </button>
          <button onClick={() => { setActiveTab("new"); setStep(0); }}
            className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl text-sm font-semibold hover:from-indigo-700 hover:to-violet-700 shadow-md shadow-indigo-200 dark:shadow-indigo-900/30 transition-all">
            <Plus className="w-4 h-4" /> Nouvelle demande
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: "Demandes",      value: stats.total,    icon: FileText,  color: "text-slate-600",   bg: "bg-slate-50 dark:bg-slate-700" },
          { label: "En attente",    value: stats.pending,  icon: Clock,     color: "text-amber-600",   bg: "bg-amber-50 dark:bg-amber-900/20" },
          { label: "Approuvées",    value: stats.approved, icon: CheckCircle2, color: "text-emerald-600", bg: "bg-emerald-50 dark:bg-emerald-900/20" },
          { label: "Lacunes détec.", value: stats.gaps,    icon: Brain,     color: "text-red-600",     bg: "bg-red-50 dark:bg-red-900/20" },
          { label: "Groupes IA",   value: stats.clusters, icon: Cpu,       color: "text-violet-600",  bg: "bg-violet-50 dark:bg-violet-900/20" },
        ].map(({ label, value, icon: Icon, color, bg }) => (
          <div key={label} className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 flex items-center gap-3">
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${bg}`}>
              <Icon className={`w-4 h-4 ${color}`} />
            </div>
            <div>
              <p className={`text-xl font-bold ${color}`}>{value}</p>
              <p className="text-xs text-slate-500">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl w-fit">
        {([["requests", `Demandes (${requests.length})`], ["new", "Créer une demande"]] as const).map(([tab, label]) => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${activeTab === tab ? "bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}>
            {label}
          </button>
        ))}
      </div>

      {/* ══ TAB : REQUESTS ══════════════════════════════════════════════════════ */}
      {activeTab === "requests" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2 items-center">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="Rechercher…"
                className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 text-slate-800 dark:text-white placeholder:text-slate-400" />
            </div>
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
              className="px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-700 dark:text-slate-300 focus:outline-none">
              <option value="all">Tous les statuts</option>
              {Object.entries(STATUS_CFG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </div>

          {filteredRequests.length === 0 ? (
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-12 text-center">
              <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500 font-medium">Aucune demande trouvée</p>
              <p className="text-slate-400 text-sm mt-1">Créez votre première demande via l'onglet "Créer une demande"</p>
              <button onClick={() => setActiveTab("new")}
                className="mt-4 px-4 py-2 bg-indigo-600 text-white text-sm rounded-xl hover:bg-indigo-700">
                Créer une demande
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredRequests.map(req => {
                const typeCfg = TRAINING_TYPE_CONFIG[req.training_type];
                const prioCfg = PRIORITY_CFG[req.priority];
                const statCfg = STATUS_CFG[req.status];
                return (
                  <div key={req.id} className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 hover:shadow-md transition-all">
                    <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                      <div className="flex-1 min-w-0 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold text-slate-900 dark:text-white text-sm">{req.title}</h3>
                          <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium ${typeCfg.bg} ${typeCfg.color}`}>
                            {typeCfg.icon}{typeCfg.label}
                          </span>
                          <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${prioCfg.bg} ${prioCfg.color}`}>{prioCfg.label}</span>
                          <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${statCfg.bg} ${statCfg.color}`}>{statCfg.label}</span>
                          {req.is_confidential && <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500 flex items-center gap-0.5"><ZapOff className="w-3 h-3" />Confidentiel</span>}
                        </div>
                        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                          {req.employee_count > 0 && (
                            <span className="flex items-center gap-1.5">
                              <AvatarStack items={req.employee_avatars ?? []} />
                              {req.employee_count} employé{req.employee_count > 1 ? "s" : ""}
                            </span>
                          )}
                          {req.budget > 0 && <span className="flex items-center gap-1"><DollarSign className="w-3.5 h-3.5 text-emerald-500" />{req.budget.toLocaleString()} €</span>}
                          {req.estimated_hours > 0 && <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-indigo-500" />{req.estimated_hours}h</span>}
                        </div>
                        {req.target_skills.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {req.target_skills.slice(0, 4).map((s, i) => (
                              <span key={i} className="inline-flex items-center gap-1 px-2 py-0.5 bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300 text-[11px] rounded-full">
                                <Brain className="w-2.5 h-2.5" />{s.skill_name}
                              </span>
                            ))}
                            {req.target_skills.length > 4 && <span className="text-[11px] text-slate-400">+{req.target_skills.length - 4}</span>}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button className="p-2 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-500 hover:text-indigo-600 text-xs"><Eye className="w-4 h-4" /></button>
                        <button className="p-2 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-500 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ══ TAB : NEW REQUEST WIZARD ════════════════════════════════════════════ */}
      {activeTab === "new" && (
        <div className="space-y-6">
          {/* Stepper */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
            <div className="flex items-center gap-2 overflow-x-auto">
              {WIZARD_STEPS.map((s, i) => (
                <div key={s.id} className="flex items-center gap-2 flex-shrink-0">
                  <button onClick={() => step > i && setStep(i)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-all ${step === s.id ? "bg-indigo-600 text-white shadow-md" : step > s.id ? "bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 cursor-pointer hover:bg-indigo-100" : "bg-slate-50 dark:bg-slate-700 text-slate-400"}`}>
                    <span className={step === s.id ? "text-white" : step > s.id ? "text-indigo-500" : "text-slate-400"}>{s.icon}</span>
                    <span className="hidden sm:block">{s.label}</span>
                    {step > s.id && <CheckCircle2 className="w-3.5 h-3.5 text-indigo-500 hidden sm:block" />}
                  </button>
                  {i < WIZARD_STEPS.length - 1 && <ChevronRight className="w-4 h-4 text-slate-300 flex-shrink-0" />}
                </div>
              ))}
            </div>
          </div>

          {/* ── ÉTAPE 0 : Regroupement IA ──────────────────────────────────────── */}
          {step === 0 && (
            <div className="space-y-4">
              <div className="bg-gradient-to-r from-indigo-600 to-violet-600 rounded-2xl p-5 text-white">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                    <Cpu className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-bold text-lg">Regroupement Optimisé par IA</h2>
                    <p className="text-indigo-200 text-sm">Employés regroupés selon leurs lacunes communes identifiées</p>
                  </div>
                </div>
                <p className="text-indigo-100 text-sm">{clusters.length} groupe(s) identifié(s) sur {gapGroups.length} lacune(s) détectée(s) chez {employees.length} collaborateur(s)</p>
              </div>

              {clusters.length === 0 ? (
                <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-12 text-center">
                  <Lightbulb className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                  <p className="text-slate-500 font-medium">Aucune lacune commune détectée</p>
                  <p className="text-slate-400 text-sm mt-1">Assurez-vous que les compétences des employés et les postes sont bien configurés</p>
                </div>
              ) : (
                <div className="grid gap-4">
                  {clusters.map((cluster) => {
                    const isSelected = selectedCluster?.cluster_id === cluster.cluster_id;
                    const isExpanded = expandedCluster === cluster.cluster_id;
                    const prioCfg = PRIORITY_CFG[cluster.priority];
                    return (
                      <div key={cluster.cluster_id}
                        className={`bg-white dark:bg-slate-800 rounded-2xl border-2 transition-all ${isSelected ? "border-indigo-500 shadow-lg shadow-indigo-100 dark:shadow-indigo-900/20" : "border-slate-200 dark:border-slate-700 hover:border-slate-300"}`}>
                        <div className="p-5">
                          <div className="flex items-start gap-4">
                            <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${prioCfg.bg}`}>
                              <Brain className={`w-6 h-6 ${prioCfg.color}`} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2 mb-1">
                                <h3 className="font-bold text-slate-900 dark:text-white">
                                  {cluster.skill_names.slice(0, 2).join(" + ")}
                                  {cluster.skill_names.length > 2 && ` +${cluster.skill_names.length - 2}`}
                                </h3>
                                <span className={`text-xs px-2 py-0.5 rounded-full font-semibold flex items-center gap-1 ${prioCfg.bg} ${prioCfg.color}`}>
                                  <span className={`w-1.5 h-1.5 rounded-full ${prioCfg.dot}`}></span>
                                  {prioCfg.label}
                                </span>
                              </div>
                              <p className="text-sm text-slate-500 mb-3">{cluster.reason}</p>
                              <div className="flex flex-wrap gap-1.5 mb-3">
                                {cluster.skill_names.map((s, i) => (
                                  <span key={i} className="text-xs px-2 py-0.5 bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300 rounded-full border border-violet-200 dark:border-violet-800">
                                    {s}
                                  </span>
                                ))}
                              </div>
                              <div className="flex flex-wrap items-center gap-4 text-sm">
                                <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                                  <AvatarStack items={cluster.employees} />
                                  <span className="font-medium">{cluster.employees.length}</span> collaborateur(s)
                                </span>
                                <span className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                                  <span className="text-xs font-medium text-slate-500">Écart moyen</span>
                                  <GapBar gap={cluster.avg_gap} />
                                </span>
                              </div>
                            </div>
                            <div className="flex flex-col gap-2 flex-shrink-0">
                              <button onClick={() => setExpandedCluster(isExpanded ? null : cluster.cluster_id)}
                                className="p-2 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-500 hover:text-indigo-600 transition-colors">
                                {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                              </button>
                              <button onClick={() => handleSelectCluster(cluster)}
                                className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all ${isSelected ? "bg-indigo-600 text-white" : "bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-indigo-50 hover:text-indigo-600"}`}>
                                {isSelected ? <CheckCircle2 className="w-4 h-4" /> : "Sélect."}
                              </button>
                            </div>
                          </div>

                          {/* Expanded employee list */}
                          {isExpanded && (
                            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-700">
                              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Détail des collaborateurs</p>
                              <div className="space-y-2">
                                {cluster.employees.map(emp => (
                                  <div key={emp.id} className="flex items-center gap-3 p-2 rounded-xl bg-slate-50 dark:bg-slate-700/40">
                                    <Avatar name={emp.name} url={emp.avatar_url} size="sm" />
                                    <div className="flex-1 min-w-0">
                                      <p className="text-sm font-medium text-slate-800 dark:text-white">{emp.name}</p>
                                      <p className="text-xs text-slate-400">{emp.job_title} · {emp.department}</p>
                                    </div>
                                    <div className="text-right">
                                      <p className="text-xs font-semibold text-red-500">Δ {emp.avg_gap.toFixed(1)}</p>
                                      <p className="text-[10px] text-slate-400">écart</p>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex justify-end">
                <button disabled={!selectedCluster} onClick={() => setStep(1)}
                  className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl text-sm font-semibold disabled:opacity-40 hover:from-indigo-700 hover:to-violet-700 shadow-md transition-all">
                  Continuer avec ce groupe <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ── ÉTAPE 1 : Sélection des employés ──────────────────────────────── */}
          {step === 1 && selectedCluster && (
            <div className="space-y-4">
              <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white">Confirmer les participants</h3>
                    <p className="text-sm text-slate-500 mt-0.5">Vous pouvez ajuster la sélection avant de continuer</p>
                  </div>
                  <span className="px-3 py-1 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 rounded-full text-sm font-semibold">
                    {selectedEmployeeIds.length} sélectionné(s)
                  </span>
                </div>

                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {selectedCluster.employees.map(emp => {
                    const isChecked = selectedEmployeeIds.includes(emp.id);
                    const fullEmp = employees.find(e => e.id === emp.id);
                    return (
                      <label key={emp.id}
                        className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${isChecked ? "border-indigo-400 bg-indigo-50 dark:bg-indigo-900/20" : "border-slate-200 dark:border-slate-600 hover:border-slate-300"}`}>
                        <input type="checkbox" checked={isChecked}
                          onChange={() => setSelectedEmployeeIds(p => isChecked ? p.filter(x => x !== emp.id) : [...p, emp.id])}
                          className="w-4 h-4 text-indigo-600 rounded" />
                        <Avatar name={emp.name} url={emp.avatar_url} size="sm" />
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm text-slate-800 dark:text-white">{emp.name}</p>
                          <p className="text-xs text-slate-400 truncate">{emp.job_title} · {emp.department}</p>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className="text-xs font-bold text-red-500">Δ {emp.avg_gap.toFixed(1)}/5</p>
                          {fullEmp && (
                            <div className="flex gap-0.5 mt-1 justify-end">
                              {selectedCluster.skill_names.slice(0, 3).map((_, si) => (
                                <div key={si} className="w-1.5 h-1.5 rounded-full bg-indigo-300" />
                              ))}
                            </div>
                          )}
                        </div>
                        {isChecked && <CheckCircle2 className="w-4 h-4 text-indigo-600 flex-shrink-0" />}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="bg-indigo-50 dark:bg-indigo-900/20 rounded-xl border border-indigo-200 dark:border-indigo-800 p-4">
                <div className="flex items-start gap-3">
                  <Layers className="w-5 h-5 text-indigo-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="font-semibold text-indigo-900 dark:text-indigo-100 text-sm">Compétences ciblées pour ce groupe</p>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {selectedCluster.skill_names.map((s, i) => (
                        <span key={i} className="text-xs px-2 py-0.5 bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 rounded-full">{s}</span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-between">
                <button onClick={() => setStep(0)} className="flex items-center gap-2 px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl text-sm">
                  <ChevronLeft className="w-4 h-4" /> Retour
                </button>
                <button disabled={selectedEmployeeIds.length === 0} onClick={() => setStep(2)}
                  className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl text-sm font-semibold disabled:opacity-40 hover:from-indigo-700 hover:to-violet-700 shadow-md transition-all">
                  Renseigner les informations <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ── ÉTAPE 2 : Informations de la formation ─────────────────────────── */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-5">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Titre de la formation *</label>
                  <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                    placeholder="Ex : Formation Data Analysis & Python"
                    className="w-full px-3 py-2.5 border border-slate-200 dark:border-slate-600 rounded-xl text-sm bg-white dark:bg-slate-700/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-400" />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Description</label>
                  <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} rows={3}
                    className="w-full px-3 py-2.5 border border-slate-200 dark:border-slate-600 rounded-xl text-sm bg-white dark:bg-slate-700/50 text-slate-900 dark:text-white resize-none focus:outline-none focus:ring-2 focus:ring-indigo-400" />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Type de formation</label>
                    <select value={form.training_type} onChange={e => setForm(f => ({ ...f, training_type: e.target.value as TrainingType }))}
                      className="w-full px-3 py-2.5 border border-slate-200 dark:border-slate-600 rounded-xl text-sm bg-white dark:bg-slate-700/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-400">
                      {Object.entries(TRAINING_TYPE_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Format</label>
                    <select value={form.format} onChange={e => setForm(f => ({ ...f, format: e.target.value }))}
                      className="w-full px-3 py-2.5 border border-slate-200 dark:border-slate-600 rounded-xl text-sm bg-white dark:bg-slate-700/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-400">
                      <option value="presentiel">Présentiel</option>
                      <option value="distanciel">Distanciel</option>
                      <option value="hybride">Hybride</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Date de début</label>
                    <input type="date" value={form.start_date} onChange={e => setForm(f => ({ ...f, start_date: e.target.value }))}
                      className="w-full px-3 py-2.5 border border-slate-200 dark:border-slate-600 rounded-xl text-sm bg-white dark:bg-slate-700/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-400" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Date de fin</label>
                    <input type="date" value={form.end_date} onChange={e => setForm(f => ({ ...f, end_date: e.target.value }))}
                      className="w-full px-3 py-2.5 border border-slate-200 dark:border-slate-600 rounded-xl text-sm bg-white dark:bg-slate-700/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-400" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Budget (€)</label>
                    <input type="number" value={form.budget} onChange={e => setForm(f => ({ ...f, budget: +e.target.value }))}
                      className="w-full px-3 py-2.5 border border-slate-200 dark:border-slate-600 rounded-xl text-sm bg-white dark:bg-slate-700/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-400" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Heures estimées</label>
                    <input type="number" value={form.estimated_hours} onChange={e => setForm(f => ({ ...f, estimated_hours: +e.target.value }))}
                      className="w-full px-3 py-2.5 border border-slate-200 dark:border-slate-600 rounded-xl text-sm bg-white dark:bg-slate-700/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-400" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Priorité</label>
                    <select value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value as Priority }))}
                      className="w-full px-3 py-2.5 border border-slate-200 dark:border-slate-600 rounded-xl text-sm bg-white dark:bg-slate-700/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-400">
                      {Object.entries(PRIORITY_CFG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                    </select>
                  </div>
                </div>

                <label className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-700/40 rounded-xl cursor-pointer">
                  <input type="checkbox" checked={form.is_confidential} onChange={e => setForm(f => ({ ...f, is_confidential: e.target.checked }))} className="w-4 h-4 text-indigo-600 rounded" />
                  <span className="text-sm text-slate-700 dark:text-slate-300">Demande confidentielle (noms masqués sur marketplace)</span>
                </label>
              </div>

              <div className="flex justify-between">
                <button onClick={() => setStep(1)} className="flex items-center gap-2 px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl text-sm">
                  <ChevronLeft className="w-4 h-4" /> Retour
                </button>
                <button disabled={!form.title} onClick={() => setStep(3)}
                  className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl text-sm font-semibold disabled:opacity-40 hover:from-indigo-700 hover:to-violet-700 shadow-md transition-all">
                  Générer le plan IA <Sparkles className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ── ÉTAPE 3 : Plan IA ─────────────────────────────────────────────── */}
          {step === 3 && (
            <div className="space-y-4">
              {!trainingPlan ? (
                <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-8 text-center">
                  <div className="w-16 h-16 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-indigo-200 dark:shadow-indigo-900/30">
                    <Cpu className="w-8 h-8 text-white" />
                  </div>
                  <h3 className="font-bold text-xl text-slate-900 dark:text-white mb-2">Génération par Intelligence Artificielle</h3>
                  <p className="text-slate-500 dark:text-slate-400 text-sm max-w-md mx-auto mb-6">
                    L'IA NVIDIA va analyser les profils de {selectedCluster?.employees.length} collaborateur(s) et générer un plan de formation détaillé, adapté aux lacunes identifiées en <strong>{selectedCluster?.skill_names.join(", ")}</strong>.
                  </p>

                  {selectedCluster && (
                    <div className="grid grid-cols-3 gap-3 max-w-sm mx-auto mb-6 text-sm">
                      <div className="bg-indigo-50 dark:bg-indigo-900/20 rounded-xl p-3">
                        <p className="font-bold text-indigo-700 dark:text-indigo-300">{selectedCluster.employees.length}</p>
                        <p className="text-indigo-500 text-xs">Apprenants</p>
                      </div>
                      <div className="bg-red-50 dark:bg-red-900/20 rounded-xl p-3">
                        <p className="font-bold text-red-700 dark:text-red-300">{selectedCluster.avg_gap.toFixed(1)}/5</p>
                        <p className="text-red-500 text-xs">Écart moyen</p>
                      </div>
                      <div className="bg-violet-50 dark:bg-violet-900/20 rounded-xl p-3">
                        <p className="font-bold text-violet-700 dark:text-violet-300">{form.estimated_hours}h</p>
                        <p className="text-violet-500 text-xs">Durée estimée</p>
                      </div>
                    </div>
                  )}

                  <button onClick={handleGeneratePlan} disabled={generatingPlan}
                    className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl font-semibold hover:from-indigo-700 hover:to-violet-700 shadow-lg shadow-indigo-200 dark:shadow-indigo-900/30 transition-all mx-auto disabled:opacity-60">
                    {generatingPlan ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Génération en cours…
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-5 h-5" />
                        Générer le plan de formation
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Plan Preview */}
                  <div className="bg-white dark:bg-slate-800 rounded-2xl border border-emerald-200 dark:border-emerald-800 p-5">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-900/30 rounded-xl flex items-center justify-center">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 dark:text-white">Plan de formation généré</h3>
                        <p className="text-sm text-slate-500">Powered by NVIDIA AI · Prêt pour export PDF</p>
                      </div>
                      <button onClick={handleGeneratePlan} disabled={generatingPlan}
                        className="ml-auto text-xs text-indigo-600 hover:underline flex items-center gap-1">
                        <RefreshCw className={`w-3 h-3 ${generatingPlan ? "animate-spin" : ""}`} /> Regénérer
                      </button>
                    </div>

                    <div className="space-y-4">
                      <div className="p-4 bg-indigo-50 dark:bg-indigo-900/20 rounded-xl border border-indigo-100 dark:border-indigo-800">
                        <p className="text-xs font-semibold text-indigo-500 uppercase tracking-wide mb-1">Résumé exécutif</p>
                        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{trainingPlan.executive_summary}</p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Objectifs pédagogiques</p>
                        <div className="grid grid-cols-2 gap-2">
                          {trainingPlan.objectives.map((obj, i) => (
                            <div key={i} className="flex items-start gap-2 p-3 bg-slate-50 dark:bg-slate-700/40 rounded-xl text-sm">
                              <span className="w-5 h-5 bg-indigo-600 text-white rounded-md flex items-center justify-center text-xs font-bold flex-shrink-0">{i + 1}</span>
                              <span className="text-slate-700 dark:text-slate-300">{obj}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Modules ({trainingPlan.modules.length})</p>
                        <div className="space-y-2">
                          {trainingPlan.modules.map((mod, i) => (
                            <div key={i} className="border border-slate-200 dark:border-slate-600 rounded-xl overflow-hidden">
                              <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-700/40">
                                <span className="w-6 h-6 bg-indigo-600 text-white rounded-lg flex items-center justify-center text-xs font-bold">M{i + 1}</span>
                                <span className="font-semibold text-sm text-slate-800 dark:text-white flex-1">{mod.title}</span>
                                <span className="text-xs font-medium text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20 px-2 py-0.5 rounded-full">{mod.duration_hours}h</span>
                              </div>
                              <div className="p-3 text-xs text-slate-500 dark:text-slate-400">{mod.description}</div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Résultats attendus</p>
                          <p className="text-sm text-slate-600 dark:text-slate-400 bg-emerald-50 dark:bg-emerald-900/20 p-3 rounded-xl border border-emerald-200 dark:border-emerald-800">{trainingPlan.expected_outcomes}</p>
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Méthodes d'évaluation</p>
                          <ul className="space-y-1">
                            {trainingPlan.evaluation_methods.map((m, i) => (
                              <li key={i} className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                                <CheckCircle2 className="w-3 h-3 text-emerald-500 flex-shrink-0" />{m}
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex justify-between">
                <button onClick={() => setStep(2)} className="flex items-center gap-2 px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl text-sm">
                  <ChevronLeft className="w-4 h-4" /> Retour
                </button>
                <button disabled={!trainingPlan} onClick={() => setStep(4)}
                  className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl text-sm font-semibold disabled:opacity-40 hover:from-indigo-700 hover:to-violet-700 shadow-md transition-all">
                  Exporter & Finaliser <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ── ÉTAPE 4 : Export & Envoi ───────────────────────────────────────── */}
          {step === 4 && (
            <div className="space-y-4">
              {/* Summary card */}
              <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
                <h3 className="font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                  <ClipboardList className="w-5 h-5 text-indigo-600" />
                  Récapitulatif de la demande
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: "Titre",         value: form.title || "—" },
                    { label: "Participants",  value: `${selectedEmployeeIds.length} collaborateur(s)` },
                    { label: "Type",          value: TRAINING_TYPE_CONFIG[form.training_type].label },
                    { label: "Format",        value: form.format },
                    { label: "Priorité",      value: PRIORITY_CFG[form.priority].label },
                    { label: "Budget",        value: form.budget ? `${form.budget.toLocaleString()} €` : "—" },
                    { label: "Durée",         value: trainingPlan ? `${trainingPlan.estimated_total_hours}h` : `${form.estimated_hours}h` },
                    { label: "Compétences",   value: selectedCluster?.skill_names.join(", ") || "—" },
                    { label: "Date début",    value: form.start_date || "À définir" },
                    { label: "Date fin",      value: form.end_date || "À définir" },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex justify-between p-3 bg-slate-50 dark:bg-slate-700/50 rounded-xl text-sm">
                      <span className="text-slate-500">{label}</span>
                      <span className="font-semibold text-slate-900 dark:text-white text-right max-w-[60%] truncate" title={value}>{value}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Export PDF card */}
              <div className="bg-gradient-to-br from-indigo-50 to-violet-50 dark:from-indigo-900/20 dark:to-violet-900/20 rounded-2xl border border-indigo-200 dark:border-indigo-800 p-5">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 bg-gradient-to-br from-indigo-600 to-violet-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-200 dark:shadow-indigo-900/30 flex-shrink-0">
                    <Download className="w-7 h-7 text-white" />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-bold text-indigo-900 dark:text-indigo-100">Rapport PDF Professionnel</h4>
                    <p className="text-sm text-indigo-600 dark:text-indigo-300 mt-0.5">
                      Rapport complet 4 pages · Profils participants · Plan détaillé · Objectifs · Modules · Évaluation
                    </p>
                  </div>
                  <button onClick={handleExportPDF} disabled={!trainingPlan}
                    className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl text-sm font-semibold hover:from-indigo-700 hover:to-violet-700 shadow-md transition-all disabled:opacity-40 flex-shrink-0">
                    <Download className="w-4 h-4" />
                    Exporter PDF
                  </button>
                </div>
                <div className="mt-4 grid grid-cols-4 gap-2 text-xs text-center">
                  {["Page de couverture", "Résumé & Objectifs", "Profils participants", "Modules & Évaluation"].map((s, i) => (
                    <div key={i} className="bg-white dark:bg-slate-800 rounded-lg p-2 border border-indigo-100 dark:border-indigo-800">
                      <p className="font-semibold text-indigo-700 dark:text-indigo-300">{s}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Submit */}
              <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
                <div className="flex items-center gap-3 mb-4">
                  <Send className="w-5 h-5 text-emerald-600" />
                  <h4 className="font-bold text-slate-900 dark:text-white">Enregistrer la demande</h4>
                </div>
                <p className="text-sm text-slate-500 mb-4">La demande sera enregistrée dans le système et pourra être consultée dans l'onglet "Demandes".</p>
                <button onClick={handleSubmit} disabled={submitting}
                  className="w-full flex items-center justify-center gap-2 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold text-sm transition-all shadow-md shadow-emerald-100 dark:shadow-emerald-900/20 disabled:opacity-60">
                  {submitting ? (
                    <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />Enregistrement…</>
                  ) : (
                    <><CheckCircle2 className="w-4 h-4" />Enregistrer la demande de formation</>
                  )}
                </button>
              </div>

              <div className="flex justify-start">
                <button onClick={() => setStep(3)} className="flex items-center gap-2 px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl text-sm">
                  <ChevronLeft className="w-4 h-4" /> Retour au plan
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}