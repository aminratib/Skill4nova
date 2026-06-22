import { Link, useNavigate } from "react-router";
import { useState, useEffect } from "react";
import { Bell, Search, Settings, ChevronDown, LogOut, Menu, Sun, Moon } from "lucide-react";
import { useTheme } from "../contexts/ThemeContext";
import { useAuth } from "../contexts/AuthContext";
import type { DemoRole } from "../config/demoAccounts";

interface TopNavProps {
  onMenuClick?: () => void;
}

function searchShortcutPath(role: DemoRole): string {
  switch (role) {
    case "employee":
      return "/employee/cours";
    case "trainer":
      return "/trainer/cours";
    case "admin":
      return "/admin/utilisateurs";
    default:
      return "/hr/analytics";
  }
}

export default function TopNav({ onMenuClick }: TopNavProps) {
  const { theme, toggleTheme } = useTheme();
  const { user, logout, avatar } = useAuth(); // <-- MODIFICATION: Added avatar from AuthContext
  const navigate = useNavigate();

  const displayName = user?.name ?? "Utilisateur";
  const role = user?.role;

  // Fallback: Garder le localStorage comme solution de secours
  const userId = user?.id || 'default';
  const [fallbackImage, setFallbackImage] = useState<string | null>(null);

  useEffect(() => {
    // Charger l'image depuis localStorage comme fallback
    const storedImage = localStorage.getItem(`profile_image_${userId}`);
    if (storedImage) {
      setFallbackImage(storedImage);
    }
  }, [userId]);

  // Priorité: AuthContext avatar > localStorage fallback > Avatar par défaut
  const profileImageUrl = avatar || fallbackImage || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(displayName)}`;

  const getRoleLabel = () => {
    switch (role) {
      case "hr":
        return "Responsable RH";
      case "employee":
        return "Employé";
      case "trainer":
        return "Formateur";
      case "admin":
        return "Administrateur";
      default:
        return "Utilisateur";
    }
  };

  return (
    <header className="bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-4 lg:px-6 py-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 flex-1">
          {onMenuClick && (
            <button
              type="button"
              onClick={onMenuClick}
              className="lg:hidden p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              <Menu className="w-5 h-5 text-slate-600 dark:text-slate-300" />
            </button>
          )}
          <div className="relative flex-1 max-w-md hidden sm:block">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 dark:text-slate-500" />
            <input
              type="search"
              placeholder="Rechercher formations, compétences…"
              className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-transparent text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500"
              onKeyDown={(e) => {
                if (e.key === "Enter" && role) {
                  e.preventDefault();
                  navigate(searchShortcutPath(role));
                }
              }}
            />
          </div>
        </div>

        <div className="flex items-center gap-2 lg:gap-4">
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors"
            aria-label="Thème clair ou sombre"
          >
            {theme === "light" ? (
              <Moon className="w-5 h-5 text-slate-600 dark:text-slate-300" />
            ) : (
              <Sun className="w-5 h-5 text-slate-600 dark:text-slate-300" />
            )}
          </button>

          <Link
            to="/notifications"
            className="relative p-2 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors"
            title="Notifications"
          >
            <Bell className="w-5 h-5 text-slate-600 dark:text-slate-300" />
            <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
          </Link>

          <Link
            to="/settings"
            className="hidden sm:block p-2 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors"
            title="Paramètres"
          >
            <Settings className="w-5 h-5 text-slate-600 dark:text-slate-300" />
          </Link>

          <div className="hidden sm:flex items-center gap-3 pl-4 border-l border-slate-200 dark:border-slate-700">
            <Link
              to="/profile"
              className="flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg p-1 transition-colors"
            >
              {/* MODIFICATION: Utilise avatar du AuthContext avec fallback */}
              <img
                src={profileImageUrl}
                alt=""
                className="w-9 h-9 rounded-full object-cover bg-slate-100 dark:bg-slate-700"
                onError={(e) => {
                  // Fallback si l'image échoue
                  (e.target as HTMLImageElement).src = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(displayName)}`;
                }}
              />
              <div className="hidden lg:block">
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  {displayName}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {getRoleLabel()}
                </p>
              </div>
              <ChevronDown className="w-4 h-4 text-slate-400 dark:text-slate-500 hidden lg:block" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => {
              logout();
              navigate("/login", { replace: true });
            }}
            className="p-2 hover:bg-red-50 dark:hover:bg-red-900/20 text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 rounded-lg transition-colors"
            title="Déconnexion"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </div>
    </header>
  );
}
