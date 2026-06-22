import { useState, useEffect, useCallback } from "react";
import {
  Zap, Server, Globe, Bell, Shield, Database,
  CheckCircle2, AlertTriangle, Save, RefreshCw,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";

const API_BASE = (import.meta as any).env?.VITE_API_BASE_URL ?? "http://localhost:5000";

interface ToggleProps {
  label: string;
  description: string;
  value: boolean;
  onChange: (v: boolean) => void;
}

function Toggle({ label, description, value, onChange }: ToggleProps) {
  return (
    <div className="flex items-center justify-between py-3">
      <div>
        <p className="text-sm font-medium text-slate-800 dark:text-white">{label}</p>
        <p className="text-xs text-slate-400 mt-0.5">{description}</p>
      </div>
      <button onClick={() => onChange(!value)}
        className={`relative w-10 h-5.5 rounded-full transition-colors flex-shrink-0 ${value ? "bg-indigo-600" : "bg-slate-200 dark:bg-slate-600"}`}
        style={{ width: 40, height: 22 }}>
        <span className={`absolute top-0.5 left-0.5 w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${value ? "translate-x-[18px]" : "translate-x-0"}`}
          style={{ width: 18, height: 18 }} />
      </button>
    </div>
  );
}

interface SectionProps { title: string; icon: any; children: React.ReactNode; }
function Section({ title, icon: Icon, children }: SectionProps) {
  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
      <div className="flex items-center gap-2 px-5 py-3.5 border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-700/30">
        <Icon className="w-4 h-4 text-indigo-500" />
        <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">{title}</h2>
      </div>
      <div className="px-5 divide-y divide-slate-100 dark:divide-slate-700/50">
        {children}
      </div>
    </div>
  );
}

const DEFAULT_SETTINGS = {
  maintenanceMode:    false,
  emailNotifications: true,
  autoApproveUsers:   false,
  debugMode:          false,
  corsStrict:         true,
  auditLogs:          true,
  twoFactor:          false,
  rateLimiting:       true,
  backupEnabled:      true,
  analyticsTracking:  true,
};

export default function AdminSettingsPage() {
  const { token } = useAuth();
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loading,  setLoading]  = useState(true);
  const [saved,    setSaved]    = useState(false);
  const [saving,   setSaving]   = useState(false);
  const [error,    setError]    = useState<string | null>(null);

  const fetchSettings = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res  = await fetch(`${API_BASE}/admin/settings`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setSettings(prev => ({ ...prev, ...data.settings }));
      }
    } catch (e) {
      console.error("Erreur chargement settings:", e);
    } finally { setLoading(false); }
  }, [token]);

  useEffect(() => { fetchSettings(); }, [fetchSettings]);

  const set = (key: keyof typeof settings) => (v: boolean) =>
    setSettings(prev => ({ ...prev, [key]: v }));

  const handleSave = async () => {
    if (!token) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/admin/settings`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Erreur lors de la sauvegarde");
        return;
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e) {
      setError("Erreur réseau");
    } finally { setSaving(false); }
  };

  if (loading) return (
    <div className="p-4 lg:p-6 flex items-center justify-center min-h-[400px]">
      <div className="text-center space-y-3">
        <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-slate-500 dark:text-slate-400 text-sm">Chargement des paramètres…</p>
      </div>
    </div>
  );

  return (
    <div className="p-4 lg:p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Zap className="w-5 h-5 text-indigo-500" />
            Paramètres système
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Configuration globale de la plateforme Skill4Nova
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={fetchSettings}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-indigo-600 transition-colors"
            title="Rafraîchir">
            <RefreshCw className="w-4 h-4" />
          </button>
          <button onClick={handleSave} disabled={saving}
            className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors disabled:opacity-70">
            {saving
              ? <><RefreshCw className="w-4 h-4 animate-spin" /> Sauvegarde...</>
              : saved
              ? <><CheckCircle2 className="w-4 h-4" /> Sauvegardé</>
              : <><Save className="w-4 h-4" /> Sauvegarder</>}
          </button>
        </div>
      </div>

      {/* Error banner */}
      {error && (
        <div className="bg-rose-50 dark:bg-rose-900/10 border border-rose-200 dark:border-rose-800 rounded-xl p-4 flex gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-500 flex-shrink-0" />
          <p className="text-sm text-rose-700 dark:text-rose-300 font-medium">{error}</p>
        </div>
      )}

      {/* System status */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Serveur",   status: "Opérationnel", color: "text-emerald-600 dark:text-emerald-400", dot: "bg-emerald-400", icon: Server },
          { label: "Base de données", status: "Connectée", color: "text-emerald-600 dark:text-emerald-400", dot: "bg-emerald-400", icon: Database },
          { label: "API",       status: "En ligne",      color: "text-emerald-600 dark:text-emerald-400", dot: "bg-emerald-400", icon: Globe },
        ].map((s, i) => {
          const Icon = s.icon;
          return (
            <div key={i} className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-3 flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-slate-50 dark:bg-slate-700 flex items-center justify-center">
                <Icon className="w-4 h-4 text-slate-500 dark:text-slate-400" />
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">{s.label}</p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className={`w-1.5 h-1.5 rounded-full ${s.dot} animate-pulse`} />
                  <span className={`text-xs font-semibold ${s.color}`}>{s.status}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Maintenance */}
      {settings.maintenanceMode && (
        <div className="bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800 rounded-xl p-4 flex gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0" />
          <p className="text-sm text-amber-700 dark:text-amber-300 font-medium">
            Mode maintenance activé — la plateforme est inaccessible aux utilisateurs non-admin.
          </p>
        </div>
      )}

      <Section title="Système &amp; Disponibilité" icon={Server}>
        <Toggle label="Mode maintenance" description="Rend la plateforme inaccessible aux utilisateurs (hors admins)"
          value={settings.maintenanceMode} onChange={set("maintenanceMode")} />
        <Toggle label="Logs d'audit" description="Enregistre toutes les actions utilisateurs dans les logs"
          value={settings.auditLogs} onChange={set("auditLogs")} />
        <Toggle label="Mode debug" description="Active les logs détaillés côté serveur (non recommandé en production)"
          value={settings.debugMode} onChange={set("debugMode")} />
      </Section>

      <Section title="Sécurité &amp; Accès" icon={Shield}>
        <Toggle label="Double authentification (2FA)" description="Exige un second facteur pour les connexions admin"
          value={settings.twoFactor} onChange={set("twoFactor")} />
        <Toggle label="CORS strict" description="Restreint les origines autorisées aux domaines configurés"
          value={settings.corsStrict} onChange={set("corsStrict")} />
        <Toggle label="Limitation de débit (Rate limiting)" description="Bloque les tentatives de connexion abusives"
          value={settings.rateLimiting} onChange={set("rateLimiting")} />
        <Toggle label="Auto-approbation des utilisateurs" description="Les nouveaux comptes sont actifs sans validation manuelle"
          value={settings.autoApproveUsers} onChange={set("autoApproveUsers")} />
      </Section>

      <Section title="Notifications &amp; Communications" icon={Bell}>
        <Toggle label="Notifications email" description="Envoie des emails lors d'inscriptions, formations, etc."
          value={settings.emailNotifications} onChange={set("emailNotifications")} />
        <Toggle label="Suivi analytique" description="Collecte des métriques anonymes d'utilisation de la plateforme"
          value={settings.analyticsTracking} onChange={set("analyticsTracking")} />
      </Section>

      <Section title="Données &amp; Sauvegarde" icon={Database}>
        <Toggle label="Sauvegardes automatiques" description="Effectue une sauvegarde quotidienne de la base de données"
          value={settings.backupEnabled} onChange={set("backupEnabled")} />
        <div className="py-3 flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-slate-800 dark:text-white">Version de l'application</p>
            <p className="text-xs text-slate-400 mt-0.5">Skill4Nova API · Flask + MySQL</p>
          </div>
          <span className="px-2.5 py-1 text-xs font-mono font-semibold bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg">
            v1.0.0
          </span>
        </div>
      </Section>
    </div>
  );
}