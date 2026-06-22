import { Outlet, useLocation, useNavigate } from "react-router";
import { useEffect } from "react";
import { useState } from "react";
import Sidebar from "./Sidebar";
import TopNav from "./TopNav";
import { useAuth } from "../contexts/AuthContext";
import { dashboardPathForRole } from "../config/demoAccounts";
import type { DemoRole } from "../config/demoAccounts";

function pathAllowedForRole(pathname: string, role: DemoRole): boolean {
  if (pathname.startsWith("/notifications") || pathname.startsWith("/settings") || pathname.startsWith("/profile")) {
    return true;
  }
  if (pathname.startsWith("/course")) {
    return true;
  }
  if (role === "hr" && pathname.startsWith("/hr")) return true;
  if (role === "employee" && pathname.startsWith("/employee")) return true;
  if (role === "trainer" && pathname.startsWith("/trainer")) return true;
  if (role === "admin" && pathname.startsWith("/admin")) return true;
  return false;
}

function LoadingShell() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
      <p className="text-sm text-slate-500 dark:text-slate-400">Chargement…</p>
    </div>
  );
}

export default function Layout() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate("/login", { replace: true, state: { from: location.pathname } });
      return;
    }
    if (!pathAllowedForRole(location.pathname, user.role)) {
      navigate(dashboardPathForRole(user.role), { replace: true });
    }
  }, [user, location.pathname, navigate]);

  if (!user) {
    return <LoadingShell />;
  }

  if (!pathAllowedForRole(location.pathname, user.role)) {
    return <LoadingShell />;
  }

  const homePath = dashboardPathForRole(user.role);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex">
      <div className="hidden lg:block fixed left-0 top-0 h-screen">
        <Sidebar currentRole={user.role} homePath={homePath} />
      </div>

      {isMobileMenuOpen && (
        <>
          <div
            className="fixed inset-0 bg-black/50 z-40 lg:hidden"
            onClick={() => setIsMobileMenuOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 z-50 w-64 lg:hidden">
            <Sidebar
              currentRole={user.role}
              homePath={homePath}
              onClose={() => setIsMobileMenuOpen(false)}
            />
          </div>
        </>
      )}

      <div className="flex-1 flex flex-col min-w-0 lg:ml-64">
        <TopNav onMenuClick={() => setIsMobileMenuOpen(true)} />
        <main className="flex-1 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
