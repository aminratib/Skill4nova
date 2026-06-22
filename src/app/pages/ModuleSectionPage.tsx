import { Link, useParams } from "react-router";
import { ArrowLeft, Sparkles } from "lucide-react";
import {
  ADMIN_SECTIONS,
  EMPLOYEE_SECTIONS,
  HR_SECTIONS,
  TRAINER_SECTIONS,
  type SectionCopy,
} from "../config/moduleSections";
import EmployeesPage from "./hr/EmployeesPage";
import JobsPage from "./hr/JobsPage";
 import SkillsPage from "./hr/SkillsPage";
import SkillGapPage from "./hr/SkillGapPage";
import TrainingRequestsPage from "./hr/TrainingRequestsPage";
import AnalyticsPage from "./hr/AnalyticsPage";
import OrgChartPage from "./hr/OrgChartPage";
import TrainerDashboardPage from "./trainer/TrainerDashboardPage";
import MarketplacePage from "./trainer/MarketplacePage";
import RequestsPage from "./trainer/RequestsPage";
import StudentsPage from "./trainer/StudentsPage";
import EvaluationsPage from "./trainer/EvaluationsPage";
import CoursesPage from "./trainer/CoursesPage";
import AdvancedTrainingBuilder from "./trainer/ContentCreatorPage";
import ContentCreatorPage from "./trainer/ContentCreatorPage";
import TrainerCoursesPage from "./trainer/Trainercoursespage";
import TrainerStatsPage from "./trainer/TrainerStatsPage";

export type RoleKey = "hr" | "employee" | "trainer" | "admin";

const MAP: Record<RoleKey, Record<string, SectionCopy>> = {
  hr: HR_SECTIONS,
  employee: EMPLOYEE_SECTIONS,
  trainer: TRAINER_SECTIONS,
  admin: ADMIN_SECTIONS,
};

const BASE: Record<RoleKey, string> = {
  hr: "/hr",
  employee: "/employee",
  trainer: "/trainer",
  admin: "/admin",
};

export default function ModuleSectionPage({ role }: { role: RoleKey }) {
  const { section } = useParams<{ section: string }>();
  const copy = section ? MAP[role][section] : undefined;

  // ✅ Routeur dynamique pages RH
  if (role === "hr") {
    switch (section) {
      case "entreprise":
      case "employes":
        return <EmployeesPage />;
      case "postes":
        return <JobsPage />;
      case "competences":
         return <SkillsPage />;
      case "ecarts":
        return <SkillGapPage />;
      case "demandes":
        return <TrainingRequestsPage />;
      case "analytics":
        return <AnalyticsPage />;
      case "organigramme":
        return <OrgChartPage />;
      default:
        // Page temporaire pour les autres modules en cours de développement
        break;
    }
  }


  
  // ✅ Routeur dynamique pages Formateur
  if (role === "trainer") {
    switch (section) {
      case "formations":
        return <TrainerDashboardPage />;
       case "content":
        return <TrainerCoursesPage />;
      case "content/create":
        return <ContentCreatorPage />;
      case "stats":
        return <TrainerStatsPage />;
      case "content/edit/:id":
        return <ContentCreatorPage />;
      case "marketplace":
        return <MarketplacePage />;
      case "demandes":
      case "missions":
        return <RequestsPage />;
      case "apprenants":
      case "students":
        return <StudentsPage />;
      case "evaluations":
        return <EvaluationsPage />;
      case "cours":
      case "courses":
        return <CoursesPage />;
      case "contenu":
      case "content":
      case "builder":
        return <AdvancedTrainingBuilder />;
      default:
        // Page temporaire pour les autres modules en cours de développement
        break;
    }
  }

  const title = copy?.title ?? "Section";
  const description = copy?.description ?? "Cette page sera bientôt reliée à vos données.";
  const hints = copy?.hints;

  return (
    <div className="p-4 lg:p-6 max-w-4xl">
      <Link
        to={BASE[role]}
        className="inline-flex items-center gap-2 text-sm text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Retour au tableau de bord
      </Link>

      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6 lg:p-8 shadow-sm">
        <div className="flex items-start gap-3 mb-4">
          <div className="p-2 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl lg:text-2xl font-bold text-slate-900 dark:text-white">
              {title}
            </h1>
            <p className="text-slate-600 dark:text-slate-400 mt-2">{description}</p>
          </div>
        </div>

        {hints && hints.length > 0 && (
          <ul className="mt-6 space-y-2 border-t border-slate-200 dark:border-slate-600 pt-6">
            {hints.map((h) => (
              <li
                key={h}
                className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                {h}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-8 p-4 rounded-lg bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 text-sm text-slate-600 dark:text-slate-400">
          Espace fonctionnel dédié : cette page est en cours de développement et sera disponible très prochainement.
        </div>
      </div>
    </div>
  );
}
