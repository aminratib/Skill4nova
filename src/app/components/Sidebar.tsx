import { Link, useLocation } from "react-router";
import { useTheme } from "../contexts/ThemeContext";
import logoLight from "../../assets/logo.svg";
import logoDark from "../../assets/logo-b.svg";
import {
  LayoutDashboard,
  Users,
  Briefcase,
  Award,
  GraduationCap,
  BarChart3,
  FileText,
  User,
  Target,
  BookOpen,
  TrendingUp,
  ShoppingBag,
  Video,
  Settings,
  Building2,
  Shield,
  Activity,
  X,
} from "lucide-react";

interface SidebarProps {
  currentRole: string;
  /** Tableau de bord du compte connecté (lien du logo) */
  homePath: string;
  onClose?: () => void;
}

export default function Sidebar({ currentRole, homePath, onClose }: SidebarProps) {
  const location = useLocation();
  const { theme } = useTheme();

  const hrMenuItems = [
    { icon: LayoutDashboard, label: "Tableau de bord", path: "/hr" },
    { icon: User, label: "Mon profil", path: "/profile" },
    // { icon: Building2, label: "Gestion entreprise", path: "/hr/entreprise" },
    { icon: Users, label: "Organigramme", path: "/hr/organigramme" },
    { icon: Award, label: "Compétences", path: "/hr/competences" },
    { icon: Briefcase, label: "Postes", path: "/hr/postes" },
    { icon: Users, label: "Employés", path: "/hr/employes" },
    { icon: Target, label: "Écarts de compétences", path: "/hr/ecarts" },
    { icon: FileText, label: "Demandes formation", path: "/hr/demandes" },
    { icon: BarChart3, label: "Analytics", path: "/hr/analytics" },
  ];

  const employeeMenuItems = [
    { icon: LayoutDashboard, label: "Tableau de bord", path: "/employee" },
    { icon: User, label: "Mon profil", path: "/profile" },
    { icon: Briefcase, label: "Mon poste", path: "/employee/poste" },
  ];

  const trainerMenuItems = [
    { icon: LayoutDashboard, label: "Tableau de bord", path: "/trainer" },
    { icon: User, label: "Mon profil", path: "/profile" },
    { icon: ShoppingBag, label: "Marketplace", path: "/trainer/marketplace" },
    { icon: Video, label: "Créer contenu", path: "/trainer/contenu" },
    { icon: BookOpen, label: "Mes cours", path: "/trainer/cours" },
    { icon: Users, label: "Apprenants", path: "/trainer/apprenants" },
    { icon: BarChart3, label: "Évaluations", path: "/trainer/evaluations" },
  ];

  const adminMenuItems = [
    { icon: LayoutDashboard, label: "Tableau de bord", path: "/admin" },
    { icon: User, label: "Mon profil", path: "/profile" },
    { icon: Users, label: "Utilisateurs", path: "/admin/utilisateurs" },
    // { icon: Activity, label: "Activité système", path: "/admin/activite" },
    { icon: Shield, label: "Rôles & permissions", path: "/admin/roles" },
    { icon: Settings, label: "Paramètres système", path: "/admin/parametres" },
  ];

  const getMenuItems = () => {
    switch (currentRole) {
      case "employee":
        return employeeMenuItems;
      case "trainer":
        return trainerMenuItems;
      case "admin":
        return adminMenuItems;
      default:
        return hrMenuItems;
    }
  };

  const menuItems = getMenuItems();

  const isActivePath = (path: string) => {
    if (path === "/hr" || path === "/employee" || path === "/trainer" || path === "/admin") {
      return location.pathname === path;
    }
    return location.pathname === path || location.pathname.startsWith(`${path}/`);
  };

  return (
    <aside className="w-64 bg-white dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 flex flex-col h-screen">
      {onClose && (
        <button
          onClick={onClose}
          className="absolute top-4 right-4 lg:hidden p-2 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300"
        >
          <X className="w-5 h-5" />
        </button>
      )}

      <div className="p-6 border-b border-slate-200 dark:border-slate-700">
        <Link to={homePath} className="flex items-center gap-3" onClick={onClose}>
          <img src={theme === "light" ? logoLight : logoDark} alt="logo" width="120px" />
          <div>
            <h1 className="text-lg font-semibold text-slate-900 dark:text-white">AtlasFresh</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">Gestion des compétences</p>
          </div>
        </Link>
      </div>

      <nav className="flex-1 overflow-y-auto p-4">
        <ul className="space-y-1">
          {menuItems.map((item, index) => {
            const Icon = item.icon;
            const isActive = isActivePath(item.path);

            return (
              <li key={index}>
                <Link
                  to={item.path}
                  onClick={onClose}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${
                    isActive
                      ? "bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-sm">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="p-4 border-t border-slate-200 dark:border-slate-700">
        <div className="bg-gradient-to-br from-indigo-50 to-violet-50 dark:from-indigo-900/20 dark:to-violet-900/20 rounded-lg p-4 border border-indigo-100 dark:border-indigo-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
            Besoin d'aide ?
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mb-3">
            Consultez notre documentation publique
          </p>
          <Link
            to="/help"
            onClick={onClose}
            className="block w-full text-center bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 px-3 py-2 rounded-lg text-sm hover:bg-indigo-50 dark:hover:bg-slate-600 transition-colors"
          >
            Centre d'aide
          </Link>
        </div>
      </div>
    </aside>
  );
}
