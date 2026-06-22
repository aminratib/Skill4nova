import { useParams } from "react-router";
import ModuleSectionPage from "./ModuleSectionPage";

// ── HR ────────────────────────────────────────────────────────────────────────
export function HRModuleSection() {
  return <ModuleSectionPage role="hr" />;
}

// ── Trainer ───────────────────────────────────────────────────────────────────
export function TrainerModuleSection() {
  return <ModuleSectionPage role="trainer" />;
}

// ── Employee : pages dédiées pour chaque section ─────────────────────────────
import EmployeeCompetencesPage  from "./EmployeeCompetencesPage";
import EmployeeCoursPage        from "./EmployeeCoursPage";
import EmployeeFormationsPage   from "./EmployeeFormationsPage";
import EmployeePostePage        from "./EmployeePostePage";
import EmployeeProgressionPage  from "./EmployeeProgressionPage";

/**
 * Sections connues de l'espace employé.
 * Clé = valeur du paramètre de route :section
 * Les noms correspondent aux slugs définis dans le router.
 */
const EMPLOYEE_SECTIONS: Record<string, React.ComponentType> = {
  // Compétences
  competences:  EmployeeCompetencesPage,
  // Cours / formations assignées
  cours:        EmployeeCoursPage,
  // Demandes de formation
  formations:   EmployeeFormationsPage,
  // Poste & analyse d'écarts
  poste:        EmployeePostePage,
  // Progression globale
  progression:  EmployeeProgressionPage,

};

export function EmployeeModuleSection() {
  const { section } = useParams();
  const Component = section ? EMPLOYEE_SECTIONS[section] : null;

  // Section connue → page dédiée
  if (Component) return <Component />;

  // Section inconnue → comportement par défaut
  return <ModuleSectionPage role="employee" />;
}

// ── Admin : pages dédiées pour les sections connues ───────────────────────────
import AdminUsersPage    from "./AdminUsersPage";
import AdminActivityPage from "./AdminActivityPage";
import AdminRolesPage    from "./AdminRolesPage";
import AdminSettingsPage from "./AdminSettingsPage";

const ADMIN_SECTIONS: Record<string, React.ComponentType> = {
  utilisateurs: AdminUsersPage,
  activite:     AdminActivityPage,
  roles:        AdminRolesPage,
  parametres:   AdminSettingsPage,
};

export function AdminModuleSection() {
  const { section } = useParams();
  const Component = section ? ADMIN_SECTIONS[section] : null;

  if (Component) return <Component />;
  return <ModuleSectionPage role="admin" />;
}