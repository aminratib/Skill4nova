import { useState, useEffect, useCallback } from "react";
import {
  Activity, Search, RefreshCw, Shield, UserCheck, GraduationCap,
  Briefcase, LogIn, Settings, UserPlus, Edit3, Trash2, X,
  ChevronLeft, ChevronRight, Clock, Filter, Download,
  CheckCircle2, XCircle, AlertCircle, DatabaseZap,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";

const API_BASE = (import.meta as any).env?.VITE_API_BASE_URL ?? "http://localhost:5000";

interface ActivityEntry {
  id: number;
  user_name: string;
  user_email: string;
  role: string;
  action: string;
  target?: string;
  created_at: string;
  status: string;
  ip_address?: string;
  avatar_url?: string;
}

const ROLE_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  ADMIN:      { label: "Admin",      icon: Shield,        color: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/20 dark:text-rose-300 dark:border-rose-800" },
  HR_MANAGER: { label: "Resp. RH",  icon: UserCheck,     color: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-900/20 dark:text-indigo-300 dark:border-indigo-800" },
  TRAINER:    { label: "Formateur", icon: GraduationCap,  color: "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-900/20 dark:text-violet-300 dark:border-violet-800" },
  EMPLOYEE:   { label: "Employé",   icon: Briefcase,      color: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-300 dark:border-emerald-800" },
};

const ACTION_CONFIG: Record<string, { label: string; icon: any; color: string; bg: string }> = {
  login:         { label: "Connexion",      icon: LogIn,       color: "text-emerald-600 dark:text-emerald-400", bg: "bg-emerald-50 dark:bg-emerald-900/20" },
  register:      { label: "Inscription",    icon: UserPlus,    color: "text-indigo-600 dark:text-indigo-400",   bg: "bg-indigo-50 dark:bg-indigo-900/20" },
  update_role:   { label: "Rôle modifié",  icon: Shield,       color: "text-amber-600 dark:text-amber-400",    bg: "bg-amber-50 dark:bg-amber-900/20" },
  update_status: { label: "Statut modifié",icon: Edit3,        color: "text-blue-600 dark:text-blue-400",      bg: "bg-blue-50 dark:bg-blue-900/20" },
  update_user:   { label: "Profil modifié",icon: Edit3,        color: "text-sky-600 dark:text-sky-400",        bg: "bg-sky-50 dark:bg-sky-900/20" },
  settings:      { label: "Paramètres",     icon: Settings,    color: "text-slate-600 dark:text-slate-400",    bg: "bg-slate-50 dark:bg-slate-700" },
  delete:        { label: "Suppression",    icon: Trash2,      color: "text-rose-600 dark:text-rose-400",      bg: "bg-rose-50 dark:bg-rose-900/20" },
  clear_logs:    { label: "Logs effacés",  icon: DatabaseZap,  color: "text-orange-600 dark:text-orange-400",  bg: "bg-orange-50 dark:bg-orange-900/20" },
};

const AVATAR_GRADIENTS = [
  "from-indigo-400 to-violet-500", "from-emerald-400 to-teal-500",
  "from-rose-400 to-pink-500",     "from-amber-400 to-orange-500",
  "from-sky-400 to-blue-500",      "from-fuchsia-400 to-pink-500",
];

function Avatar({ entry }: { entry: ActivityEntry }) {
  const grad = AVATAR_GRADIENTS[entry.id % AVATAR_GRADIENTS.length];
  const initials = entry.user_name?.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase() || "?";
  if (entry.avatar_url) {
    return <img src={entry.avatar_url} alt={entry.user_name} className="w-9 h-9 rounded-full object-cover ring-2 ring-white dark:ring-slate-800 flex-shrink-0" />;
  }
  return (
    <div className={`w-9 h-9 rounded-full bg-gradient-to-br ${grad} flex items-center justify-center text-white text-xs font-bold flex-shrink-0 ring-2 ring-white dark:ring-slate-800`}>
      {initials}
    </div>
  );
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)  return "À l'instant";
  if (m < 60) return `Il y a ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `Il y a ${h}h`;
  const d = Math.floor(h / 24);
  if (d < 30) return `Il y a ${d}j`;
  return new Date(dateStr).toLocaleDateString("fr-FR", { day: "2-digit", month: "short" });
}

const PER_PAGE = 15;

function SummaryCard({ label, value, icon: Icon, color, onClick, active }: {
  label: string; value: number; icon: any; color: string; onClick: () => void; active: boolean;
}) {
  return (
    <button onClick={onClick}
      className={`flex-1 min-w-[120px] flex items-center gap-3 p-3.5 rounded-xl border transition-all hover:-translate-y-0.5 hover:shadow-md ${active ? "bg-indigo-50 dark:bg-indigo-900/20 border-indigo-300 dark:border-indigo-700" : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700"}`}>
      <div className={`w-9 h-9 rounded-xl ${color} flex items-center justify-center flex-shrink-0`}>
        <Icon className="w-4 h-4" />
      </div>
      <div className="text-left min-w-0">
        <p className="text-lg font-bold text-slate-900 dark:text-white leading-none">{value}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">{label}</p>
      </div>
    </button>
  );
}

// ── Toast notification ──────────────────────────────────────────────────────
function Toast({ message, type, onClose }: { message: string; type: "success" | "error"; onClose: () => void }) {
  useEffect(() => { const t = setTimeout(onClose, 3500); return () => clearTimeout(t); }, [onClose]);
  return (
    <div className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium transition-all
      ${type === "success" ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-700"
        : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-700"}`}>
      {type === "success" ? <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> : <AlertCircle className="w-4 h-4 flex-shrink-0" />}
      {message}
      <button onClick={onClose} className="ml-1 opacity-60 hover:opacity-100"><X className="w-3.5 h-3.5" /></button>
    </div>
  );
}

export default function AdminActivityPage() {
  const { token } = useAuth();
  const [logs, setLogs]           = useState<ActivityEntry[]>([]);
  const [total, setTotal]         = useState(0);
  const [loading, setLoading]     = useState(true);
  const [search, setSearch]       = useState("");
  const [roleFilter, setRoleFilter]     = useState("ALL");
  const [actionFilter, setActionFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage]           = useState(1);
  const [expandedLog, setExpandedLog] = useState<number | null>(null);
  const [toast, setToast]         = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [clearing, setClearing]   = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const fetchLogs = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/admin/activity?per_page=500`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs ?? []);
        setTotal(data.total ?? (data.logs?.length ?? 0));
      } else {
        setLogs([]);
        setTotal(0);
      }
    } catch {
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);

  const filtered = logs.filter(l => {
    const matchSearch = !search ||
      l.user_name?.toLowerCase().includes(search.toLowerCase()) ||
      l.user_email?.toLowerCase().includes(search.toLowerCase()) ||
      (l.target ?? "").toLowerCase().includes(search.toLowerCase()) ||
      (l.ip_address ?? "").includes(search);
    const matchRole   = roleFilter === "ALL"   || l.role === roleFilter;
    const matchAction = actionFilter === "ALL" || l.action === actionFilter;
    const matchStatus = statusFilter === "ALL" || l.status === statusFilter;
    return matchSearch && matchRole && matchAction && matchStatus;
  });

  const totalPages = Math.ceil(filtered.length / PER_PAGE);
  const paginated  = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const summaries = {
    total:   logs.length,
    success: logs.filter(l => l.status === "success").length,
    errors:  logs.filter(l => l.status === "error").length,
    logins:  logs.filter(l => l.action === "login").length,
    deletes: logs.filter(l => l.action === "delete").length,
  };

  const exportCSV = () => {
    const header = "ID,Utilisateur,Email,Rôle,Action,Cible,IP,Date,Statut\n";
    const rows   = filtered.map(l =>
      `${l.id},"${l.user_name}","${l.user_email}",${l.role},${l.action},"${l.target ?? ""}","${l.ip_address ?? ""}",${l.created_at},${l.status}`
    ).join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a"); a.href = url; a.download = `audit_logs_${new Date().toISOString().slice(0,10)}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  const clearLogs = async () => {
    setClearing(true);
    setShowClearConfirm(false);
    try {
      const res = await fetch(`${API_BASE}/admin/activity`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setLogs([]);
        setTotal(0);
        setToast({ message: "Logs effacés avec succès", type: "success" });
      } else {
        setToast({ message: "Erreur lors de la suppression des logs", type: "error" });
      }
    } catch {
      setToast({ message: "Erreur réseau", type: "error" });
    } finally {
      setClearing(false);
    }
  };

  const isEmpty = !loading && logs.length === 0;

  return (
    <div className="p-4 lg:p-6 space-y-5">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      {/* Confirm clear modal */}
      {showClearConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowClearConfirm(false)} />
          <div className="relative bg-white dark:bg-slate-900 rounded-2xl shadow-2xl p-6 w-full max-w-sm border border-slate-200 dark:border-slate-700">
            <div className="w-12 h-12 rounded-full bg-rose-100 dark:bg-rose-900/30 flex items-center justify-center mx-auto mb-4">
              <DatabaseZap className="w-6 h-6 text-rose-600 dark:text-rose-400" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white text-center">Vider les logs d'activité</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 text-center mt-2">
              Cette action supprime définitivement tous les logs. Elle est irréversible.
            </p>
            <div className="flex gap-3 mt-5">
              <button onClick={() => setShowClearConfirm(false)}
                className="flex-1 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors">
                Annuler
              </button>
              <button onClick={clearLogs} disabled={clearing}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors disabled:opacity-70">
                {clearing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <DatabaseZap className="w-4 h-4" />}
                Vider
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Activity className="w-5 h-5 text-indigo-500" />
            Logs &amp; Audit
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {loading ? "Chargement…" : `${total} événements enregistrés · ${filtered.length} affichés`}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={exportCSV} disabled={filtered.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors disabled:opacity-40">
            <Download className="w-3.5 h-3.5" /> Exporter CSV
          </button>
          <button onClick={() => setShowClearConfirm(true)} disabled={logs.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-900/30 transition-colors disabled:opacity-40">
            <DatabaseZap className="w-3.5 h-3.5" /> Vider les logs
          </button>
          <button onClick={fetchLogs}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Actualiser
          </button>
        </div>
      </div>

      {/* Empty state — aucun log réel */}
      {isEmpty && (
        <div className="bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800 rounded-xl p-5 flex gap-3 items-start">
          <AlertCircle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-amber-700 dark:text-amber-300">Aucune activité enregistrée</p>
            <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
              Les logs se rempliront automatiquement lors des prochaines actions : connexions, modifications de rôles/statuts, suppressions, et sauvegardes de paramètres.
            </p>
          </div>
        </div>
      )}

      {/* Summary cards */}
      {!isEmpty && (
        <div className="flex flex-wrap gap-3">
          <SummaryCard label="Total" value={summaries.total} icon={Activity}
            color="bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
            onClick={() => { setStatusFilter("ALL"); setActionFilter("ALL"); setPage(1); }}
            active={statusFilter === "ALL" && actionFilter === "ALL"} />
          <SummaryCard label="Succès" value={summaries.success} icon={CheckCircle2}
            color="bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400"
            onClick={() => { setStatusFilter("success"); setPage(1); }} active={statusFilter === "success"} />
          <SummaryCard label="Erreurs" value={summaries.errors} icon={XCircle}
            color="bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400"
            onClick={() => { setStatusFilter("error"); setPage(1); }} active={statusFilter === "error"} />
          <SummaryCard label="Connexions" value={summaries.logins} icon={LogIn}
            color="bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400"
            onClick={() => { setActionFilter("login"); setPage(1); }} active={actionFilter === "login"} />
          <SummaryCard label="Suppressions" value={summaries.deletes} icon={Trash2}
            color="bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400"
            onClick={() => { setActionFilter("delete"); setPage(1); }} active={actionFilter === "delete"} />
        </div>
      )}

      {/* Filters */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-3 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="Rechercher par nom, email, cible, IP..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-slate-800 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2">
              <X className="w-3.5 h-3.5 text-slate-400 hover:text-slate-600" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Filter className="w-4 h-4 text-slate-400" />
          {[
            { value: roleFilter,   setter: (v: string) => { setRoleFilter(v);   setPage(1); }, options: [["ALL","Tous les rôles"], ...Object.entries(ROLE_CONFIG).map(([k,v]) => [k,v.label])] },
            { value: actionFilter, setter: (v: string) => { setActionFilter(v); setPage(1); }, options: [["ALL","Toutes actions"],  ...Object.entries(ACTION_CONFIG).map(([k,v]) => [k,v.label])] },
            { value: statusFilter, setter: (v: string) => { setStatusFilter(v); setPage(1); }, options: [["ALL","Tous statuts"], ["success","Succès"], ["error","Erreur"]] },
          ].map((sel, i) => (
            <select key={i} value={sel.value} onChange={e => sel.setter(e.target.value)}
              className="text-sm bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg px-3 py-2 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500">
              {sel.options.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
          ))}
          {(search || roleFilter !== "ALL" || actionFilter !== "ALL" || statusFilter !== "ALL") && (
            <button onClick={() => { setSearch(""); setRoleFilter("ALL"); setActionFilter("ALL"); setStatusFilter("ALL"); setPage(1); }}
              className="flex items-center gap-1 px-2.5 py-2 text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-900/30 transition-colors">
              <X className="w-3 h-3" /> Réinitialiser
            </button>
          )}
        </div>
      </div>

      {/* Log list */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <RefreshCw className="w-6 h-6 text-indigo-400 animate-spin mx-auto mb-3" />
            <p className="text-sm text-slate-400">Chargement des logs...</p>
          </div>
        ) : paginated.length === 0 ? (
          <div className="p-12 text-center">
            <Activity className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <p className="text-sm text-slate-400">Aucun événement trouvé</p>
            {(search || roleFilter !== "ALL" || actionFilter !== "ALL" || statusFilter !== "ALL") && (
              <button onClick={() => { setSearch(""); setRoleFilter("ALL"); setActionFilter("ALL"); setStatusFilter("ALL"); setPage(1); }}
                className="mt-3 text-xs text-indigo-500 hover:underline">
                Effacer les filtres
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="divide-y divide-slate-100 dark:divide-slate-700/50">
              {paginated.map(log => {
                const actionCfg = ACTION_CONFIG[log.action] ?? { label: log.action, icon: Activity, color: "text-slate-500", bg: "bg-slate-50 dark:bg-slate-700" };
                const roleCfg   = ROLE_CONFIG[log.role]    ?? { label: log.role,   icon: Briefcase, color: "bg-slate-100 text-slate-600 border-slate-200" };
                const Icon      = actionCfg.icon;
                const RoleIcon  = roleCfg.icon;
                const isExpanded = expandedLog === log.id;

                return (
                  <div key={log.id}>
                    <div
                      className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-700/20 transition-colors cursor-pointer"
                      onClick={() => setExpandedLog(isExpanded ? null : log.id)}>
                      <Avatar entry={log} />
                      <div className={`w-8 h-8 rounded-xl ${actionCfg.bg} flex items-center justify-center flex-shrink-0`}>
                        <Icon className={`w-4 h-4 ${actionCfg.color}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-slate-800 dark:text-white truncate">{log.user_name}</span>
                          <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold rounded-full border ${roleCfg.color}`}>
                            <RoleIcon className="w-2.5 h-2.5" />{roleCfg.label}
                          </span>
                          <span className={`text-sm font-medium ${actionCfg.color}`}>{actionCfg.label}</span>
                          {log.target && (
                            <span className="text-xs text-slate-400 truncate">→ {log.target}</span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">{log.user_email}</p>
                      </div>
                      <div className="flex items-center gap-3 flex-shrink-0">
                        {log.status === "error" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded-full bg-rose-50 text-rose-600 border border-rose-200 dark:bg-rose-900/20 dark:text-rose-400 dark:border-rose-800">
                            <AlertCircle className="w-2.5 h-2.5" /> Erreur
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800">
                            <CheckCircle2 className="w-2.5 h-2.5" /> OK
                          </span>
                        )}
                        <span className="text-xs text-slate-400 flex items-center gap-1 whitespace-nowrap">
                          <Clock className="w-3 h-3" /> {timeAgo(log.created_at)}
                        </span>
                      </div>
                    </div>
                    {isExpanded && (
                      <div className="px-4 py-3 bg-slate-50 dark:bg-slate-700/30 border-t border-slate-100 dark:border-slate-700/50">
                        <div className="flex items-center gap-6 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
                          <span><strong className="text-slate-700 dark:text-slate-300">ID:</strong> {log.id}</span>
                          <span><strong className="text-slate-700 dark:text-slate-300">Action:</strong> {log.action}</span>
                          <span><strong className="text-slate-700 dark:text-slate-300">Cible:</strong> {log.target ?? "—"}</span>
                          {log.ip_address && <span><strong className="text-slate-700 dark:text-slate-300">IP:</strong> {log.ip_address}</span>}
                          <span><strong className="text-slate-700 dark:text-slate-300">Date exacte:</strong> {new Date(log.created_at).toLocaleString("fr-FR")}</span>
                          <span><strong className="text-slate-700 dark:text-slate-300">Statut:</strong> {log.status}</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 dark:border-slate-700">
                <p className="text-xs text-slate-400">
                  {(page - 1) * PER_PAGE + 1}–{Math.min(page * PER_PAGE, filtered.length)} sur {filtered.length}
                </p>
                <div className="flex items-center gap-1">
                  <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 transition-colors">
                    <ChevronLeft className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter(p => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
                    .map((p, i, arr) => (
                      <span key={p}>
                        {i > 0 && arr[i - 1] !== p - 1 && <span className="px-1 text-slate-300 text-xs">…</span>}
                        <button onClick={() => setPage(p)}
                          className={`w-7 h-7 text-xs rounded-lg font-medium transition-colors ${p === page ? "bg-indigo-600 text-white" : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"}`}>
                          {p}
                        </button>
                      </span>
                    ))}
                  <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 transition-colors">
                    <ChevronRight className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}