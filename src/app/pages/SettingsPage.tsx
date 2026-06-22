import { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import {
  User, Shield, Bell, Globe, Camera, Save, Eye, EyeOff,
  Check, X, ChevronRight, Loader2, Moon, Sun, Monitor,
  Lock, Smartphone, LogOut, Trash2, AlertTriangle,
  Mail, Phone, MapPin, Briefcase, Building2,
  CheckCircle2, RefreshCw, Key, ToggleLeft, ToggleRight,
  Info, Upload
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────
interface UserProfile {
  name: string;
  email: string;
  phone?: string;
  location?: string;
  bio?: string;
  avatar_url?: string;
  role?: string;
  company_name?: string;
  job_title?: string;
}

interface NotifPrefs {
  email_training:   boolean;
  email_gaps:       boolean;
  email_reports:    boolean;
  push_mentions:    boolean;
  push_deadlines:   boolean;
  digest_weekly:    boolean;
}

type Tab = "profile" | "security" | "notifications" | "appearance";
type SaveState = "idle" | "saving" | "success" | "error";

const API_BASE = (import.meta as any).env?.VITE_API_BASE_URL ?? "http://localhost:5000";

const ROLE_ENDPOINTS: Record<string, string> = {
  hr:       "/hr/profile",
  employee: "/employee/profile",
  trainer:  "/trainer/profile",
  admin:    "/admin/profile",
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
function Avatar({ url, name, size = "lg" }: { url?: string; name: string; size?: "sm" | "md" | "lg" | "xl" }) {
  const sz = { sm: "w-8 h-8 text-xs", md: "w-12 h-12 text-sm", lg: "w-20 h-20 text-xl", xl: "w-24 h-24 text-2xl" }[size];
  const initials = name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase();
  return url ? (
    <img src={url} alt={name} className={`${sz} rounded-full object-cover`} />
  ) : (
    <div className={`${sz} rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center font-bold text-white flex-shrink-0`}>
      {initials}
    </div>
  );
}

function Toast({ msg, type, onClose }: { msg: string; type: "success" | "error"; onClose: () => void }) {
  useEffect(() => { const t = setTimeout(onClose, 3500); return () => clearTimeout(t); }, [onClose]);
  return (
    <div className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-xl shadow-xl border text-sm font-medium animate-in slide-in-from-bottom-4 ${type === "success" ? "bg-emerald-50 dark:bg-emerald-900/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200" : "bg-rose-50 dark:bg-rose-900/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200"}`}>
      {type === "success" ? <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> : <AlertTriangle className="w-4 h-4 flex-shrink-0" />}
      {msg}
      <button onClick={onClose} className="ml-1 opacity-60 hover:opacity-100"><X className="w-3.5 h-3.5" /></button>
    </div>
  );
}

function Field({ label, icon: Icon, children, required }: { label: string; icon?: React.ElementType; children: React.ReactNode; required?: boolean }) {
  return (
    <div className="space-y-1.5">
      <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide">
        {Icon && <Icon className="w-3.5 h-3.5" />}
        {label}
        {required && <span className="text-rose-500">*</span>}
      </label>
      {children}
    </div>
  );
}

const inputCls = "w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all placeholder:text-slate-400 dark:placeholder:text-slate-500";

// ─── Toggle Switch ────────────────────────────────────────────────────────────
function Toggle({ checked, onChange, label, sub }: { checked: boolean; onChange: (v: boolean) => void; label: string; sub?: string }) {
  return (
    <div className="flex items-center justify-between py-3.5 border-b border-slate-100 dark:border-slate-700/60 last:border-0">
      <div className="flex-1 min-w-0 pr-4">
        <p className="text-sm font-medium text-slate-800 dark:text-white">{label}</p>
        {sub && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{sub}</p>}
      </div>
      <button
        onClick={() => onChange(!checked)}
        className={`relative w-10 h-5.5 rounded-full transition-colors flex-shrink-0 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900 ${checked ? "bg-indigo-600" : "bg-slate-200 dark:bg-slate-600"}`}
        style={{ width: 40, height: 22 }}
        role="switch"
        aria-checked={checked}
      >
        <span className={`absolute top-0.5 left-0.5 w-[18px] h-[18px] rounded-full bg-white shadow-sm transition-transform ${checked ? "translate-x-[18px]" : "translate-x-0"}`} />
      </button>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// MAIN
// ═════════════════════════════════════════════════════════════════════════════
export default function SettingsPage() {
  const { token, user, logout, updateAvatar } = useAuth();
  const { theme, toggleTheme }                = useTheme();

  // ── Tabs ───────────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<Tab>("profile");

  // ── Toast ──────────────────────────────────────────────────────────────────
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);
  const notify = (msg: string, type: "success" | "error" = "success") => setToast({ msg, type });

  // ── Profile ────────────────────────────────────────────────────────────────
  const [profile, setProfile]       = useState<UserProfile>({ name: "", email: "" });
  const [profileSave, setProfileSave] = useState<SaveState>("idle");
  const [loadingProfile, setLoadingProfile] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | undefined>();

  // Dans SettingsPage.tsx, changez la configuration des endpoints :

const getProfileEndpoint = () => {
  const role = user?.role;
  // Utilisez toujours /hr/profile qui gère tous les rôles
  return "/hr/profile";
};

// Et assurez-vous que votre fetchProfile gère bien les données :
const fetchProfile = useCallback(async () => {
  if (!token) return;
  setLoadingProfile(true);
  try {
    const res = await fetch(`${API_BASE}/hr/profile`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    
    const data = await res.json();
    console.log("Profile data received:", data); // Debug
    
    const p = data.profile ?? data.user ?? {};
    setProfile({
      name:         p.name         ?? user?.name         ?? "",
      email:        p.email        ?? user?.email        ?? "",
      phone:        p.phone        ?? "",
      location:     p.location     ?? "",
      bio:          p.bio          ?? "",
      avatar_url:   p.avatar_url   ?? "",
      role:         p.role         ?? user?.role         ?? "",
      company_name: p.company_name ?? "",
      job_title:    p.job_title    ?? p.title          ?? "",
    });
    setAvatarPreview(p.avatar_url || undefined);
  } catch (error) {
    console.error("Error fetching profile:", error);
    // Utiliser les données par défaut de l'utilisateur authentifié
    setProfile({
      name:         user?.name     ?? "",
      email:        user?.email    ?? "",
      phone:        "",
      location:     "",
      bio:          "",
      avatar_url:   "",
      role:         user?.role     ?? "",
      company_name: "",
      job_title:    "",
    });
  } finally {
    setLoadingProfile(false);
  }
}, [token, user]);


  useEffect(() => { fetchProfile(); }, [fetchProfile]);

  const saveProfile = async () => {
    setProfileSave("saving");
    try {
      const res = await fetch(`${API_BASE}${getProfileEndpoint()}`, {
        method:  "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body:    JSON.stringify({ name: profile.name, email: profile.email, phone: profile.phone, location: profile.location, bio: profile.bio }),
      });
      if (!res.ok) throw new Error();
      setProfileSave("success");
      notify("Profil mis à jour avec succès");
      setTimeout(() => setProfileSave("idle"), 2000);
    } catch {
      setProfileSave("error");
      notify("Erreur lors de la sauvegarde", "error");
      setTimeout(() => setProfileSave("idle"), 2000);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Compress & preview
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const base64 = ev.target?.result as string;
      setAvatarPreview(base64);
      try {
        const res = await fetch(`${API_BASE}${getProfileEndpoint()}/avatar`, {
          method: "PUT",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body:   JSON.stringify({ avatar_url: base64 }),
        });
        const data = await res.json();
        if (res.ok) {
          updateAvatar?.(data.avatar_url ?? base64);
          notify("Photo de profil mise à jour");
        } else throw new Error();
      } catch { notify("Erreur lors du téléchargement", "error"); }
    };
    reader.readAsDataURL(file);
  };

  // ── Security ───────────────────────────────────────────────────────────────
  const [pwForm, setPwForm]     = useState({ current: "", next: "", confirm: "" });
  const [showPw, setShowPw]     = useState({ current: false, next: false, confirm: false });
  const [pwSave, setPwSave]     = useState<SaveState>("idle");
  const [twoFA, setTwoFA]       = useState(false);

  const pwStrength = (pw: string): { score: number; label: string; color: string } => {
    let score = 0;
    if (pw.length >= 8) score++;
    if (/[A-Z]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;
    const map = [
      { score: 0, label: "",           color: "bg-slate-200" },
      { score: 1, label: "Faible",     color: "bg-rose-500" },
      { score: 2, label: "Moyen",      color: "bg-amber-500" },
      { score: 3, label: "Bon",        color: "bg-emerald-400" },
      { score: 4, label: "Excellent",  color: "bg-emerald-600" },
    ];
    return map[score];
  };

  const savePassword = async () => {
    if (pwForm.next !== pwForm.confirm) { notify("Les mots de passe ne correspondent pas", "error"); return; }
    if (pwForm.next.length < 8) { notify("Minimum 8 caractères requis", "error"); return; }
    setPwSave("saving");
    try {
      const res = await fetch(`${API_BASE}/auth/change-password`, {
        method:  "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body:    JSON.stringify({ current_password: pwForm.current, new_password: pwForm.next }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Erreur");
      setPwSave("success");
      setPwForm({ current: "", next: "", confirm: "" });
      notify("Mot de passe mis à jour");
      setTimeout(() => setPwSave("idle"), 2000);
    } catch (err: any) {
      setPwSave("error");
      notify(err.message ?? "Erreur", "error");
      setTimeout(() => setPwSave("idle"), 2000);
    }
  };

  // ── Notifications ──────────────────────────────────────────────────────────
  const [notifs, setNotifs]     = useState<NotifPrefs>({
    email_training: true, email_gaps: true, email_reports: false,
    push_mentions: true, push_deadlines: true, digest_weekly: false,
  });
  const [notifSave, setNotifSave] = useState<SaveState>("idle");

  const saveNotifs = async () => {
    setNotifSave("saving");
    try {
      await fetch(`${API_BASE}/user/notification-prefs`, {
        method:  "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body:    JSON.stringify(notifs),
      });
      setNotifSave("success");
      notify("Préférences de notifications sauvegardées");
      setTimeout(() => setNotifSave("idle"), 2000);
    } catch {
      setNotifSave("error");
      notify("Erreur de sauvegarde", "error");
      setTimeout(() => setNotifSave("idle"), 2000);
    }
  };

  // ── Role label ─────────────────────────────────────────────────────────────
  const roleLabel: Record<string, string> = {
    hr: "Responsable RH", employee: "Employé",
    trainer: "Formateur",  admin: "Administrateur",
  };
  const roleBadge: Record<string, string> = {
    hr: "bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800",
    employee: "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
    trainer: "bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-800",
    admin: "bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800",
  };

  const pw = pwStrength(pwForm.next);

  // ── Tabs config ────────────────────────────────────────────────────────────
  const tabs: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: "profile",        label: "Profil",          icon: User },
    { id: "security",       label: "Sécurité",        icon: Shield },
    { id: "notifications",  label: "Notifications",   icon: Bell },
    { id: "appearance",     label: "Apparence",       icon: Globe },
  ];

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="p-4 lg:p-6 max-w-4xl">
      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      {/* ── Header ── */}
      <div className="mb-7">
        <h1 className="text-xl lg:text-2xl font-bold text-slate-900 dark:text-white">Paramètres</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">Gérez votre profil, sécurité et préférences</p>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">

        {/* ── Sidebar navigation ── */}
        <aside className="lg:w-52 flex-shrink-0">
          {/* User card */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 mb-4 flex flex-col items-center text-center gap-2">
            <div className="relative">
              <Avatar url={avatarPreview} name={profile.name || user?.name || "U"} size="lg" />
              <button
                onClick={() => fileRef.current?.click()}
                className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center shadow-md transition-colors"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
            </div>
            <div className="min-w-0 w-full">
              <p className="font-semibold text-slate-900 dark:text-white text-sm truncate">{profile.name || user?.name || "—"}</p>
              <p className="text-xs text-slate-400 truncate">{profile.email || user?.email || ""}</p>
              <span className={`inline-block mt-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${roleBadge[user?.role ?? "hr"] ?? roleBadge.hr}`}>
                {roleLabel[user?.role ?? "hr"] ?? user?.role}
              </span>
            </div>
          </div>

          {/* Tab links */}
          <nav className="space-y-0.5">
            {tabs.map(t => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${activeTab === t.id ? "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300" : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"}`}
              >
                <t.icon className={`w-4 h-4 flex-shrink-0 ${activeTab === t.id ? "text-indigo-600 dark:text-indigo-400" : "text-slate-400"}`} />
                {t.label}
                {activeTab === t.id && <ChevronRight className="w-3.5 h-3.5 ml-auto text-indigo-400" />}
              </button>
            ))}
          </nav>

          {/* Danger zone */}
          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
            <button
              onClick={() => { logout(); window.location.href = "/login"; }}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-colors"
            >
              <LogOut className="w-4 h-4 flex-shrink-0" />
              Se déconnecter
            </button>
          </div>
        </aside>

        {/* ── Main panel ── */}
        <main className="flex-1 min-w-0">

          {/* ══ PROFILE ══ */}
          {activeTab === "profile" && (
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700">
                <h2 className="font-semibold text-slate-900 dark:text-white">Informations personnelles</h2>
                <p className="text-xs text-slate-400 mt-0.5">Modifiez les informations de votre profil</p>
              </div>

              {loadingProfile ? (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
                </div>
              ) : (
                <div className="p-6 space-y-5">
                  {/* Avatar section */}
                  <div className="flex items-center gap-4 p-4 bg-slate-50 dark:bg-slate-700/30 rounded-xl border border-slate-200 dark:border-slate-600">
                    <Avatar url={avatarPreview} name={profile.name || "U"} size="lg" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-800 dark:text-white mb-1">Photo de profil</p>
                      <p className="text-xs text-slate-400 mb-3">JPG, PNG, GIF · Max 5 MB · Recommandé : 400×400px</p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => fileRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg transition-colors"
                        >
                          <Upload className="w-3.5 h-3.5" /> Changer la photo
                        </button>
                        {avatarPreview && (
                          <button
                            onClick={() => { setAvatarPreview(undefined); updateAvatar?.(""); }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 text-xs font-semibold rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Supprimer
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Form fields */}
                  <div className="grid sm:grid-cols-2 gap-4">
                    <Field label="Nom complet" icon={User} required>
                      <input value={profile.name} onChange={e => setProfile(p => ({ ...p, name: e.target.value }))} className={inputCls} placeholder="Votre nom" />
                    </Field>
                    <Field label="Email" icon={Mail} required>
                      <input type="email" value={profile.email} onChange={e => setProfile(p => ({ ...p, email: e.target.value }))} className={inputCls} placeholder="email@exemple.com" />
                    </Field>
                    <Field label="Téléphone" icon={Phone}>
                      <input type="tel" value={profile.phone ?? ""} onChange={e => setProfile(p => ({ ...p, phone: e.target.value }))} className={inputCls} placeholder="+212 6 00 00 00 00" />
                    </Field>
                    <Field label="Localisation" icon={MapPin}>
                      <input value={profile.location ?? ""} onChange={e => setProfile(p => ({ ...p, location: e.target.value }))} className={inputCls} placeholder="Ville, Pays" />
                    </Field>
                  </div>

                  {/* Read-only fields */}
                  <div className="grid sm:grid-cols-2 gap-4">
                    {profile.job_title && (
                      <Field label="Poste" icon={Briefcase}>
                        <div className={`${inputCls} text-slate-500 dark:text-slate-400 cursor-not-allowed opacity-70`}>
                          {profile.job_title}
                        </div>
                      </Field>
                    )}
                    {profile.company_name && (
                      <Field label="Entreprise" icon={Building2}>
                        <div className={`${inputCls} text-slate-500 dark:text-slate-400 cursor-not-allowed opacity-70`}>
                          {profile.company_name}
                        </div>
                      </Field>
                    )}
                  </div>

                  <Field label="Biographie">
                    <textarea
                      rows={3}
                      value={profile.bio ?? ""}
                      onChange={e => setProfile(p => ({ ...p, bio: e.target.value }))}
                      className={`${inputCls} resize-none`}
                      placeholder="Parlez un peu de vous, votre expertise…"
                      maxLength={300}
                    />
                    <p className="text-[10px] text-slate-400 text-right">{(profile.bio ?? "").length}/300</p>
                  </Field>

                  <div className="flex justify-end pt-2">
                    <button
                      onClick={saveProfile}
                      disabled={profileSave === "saving"}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 shadow-md shadow-indigo-500/20 transition-all hover:-translate-y-0.5 disabled:opacity-60 disabled:hover:translate-y-0"
                    >
                      {profileSave === "saving" && <Loader2 className="w-4 h-4 animate-spin" />}
                      {profileSave === "success" && <Check className="w-4 h-4" />}
                      {profileSave === "idle" || profileSave === "error" ? <Save className="w-4 h-4" /> : null}
                      {profileSave === "saving" ? "Sauvegarde…" : profileSave === "success" ? "Sauvegardé !" : "Sauvegarder"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ══ SECURITY ══ */}
          {activeTab === "security" && (
            <div className="space-y-5">
              {/* Change password */}
              <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700">
                  <h2 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Key className="w-4 h-4 text-indigo-500" /> Changer le mot de passe
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">Minimum 8 caractères avec majuscule, chiffre et symbole</p>
                </div>
                <div className="p-6 space-y-4">
                  {(["current", "next", "confirm"] as const).map(k => {
                    const labels = { current: "Mot de passe actuel", next: "Nouveau mot de passe", confirm: "Confirmer le mot de passe" };
                    return (
                      <Field key={k} label={labels[k]} icon={Lock} required>
                        <div className="relative">
                          <input
                            type={showPw[k] ? "text" : "password"}
                            value={pwForm[k]}
                            onChange={e => setPwForm(p => ({ ...p, [k]: e.target.value }))}
                            className={`${inputCls} pr-10`}
                            placeholder="••••••••"
                          />
                          <button
                            onClick={() => setShowPw(p => ({ ...p, [k]: !p[k] }))}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                            type="button"
                          >
                            {showPw[k] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </Field>
                    );
                  })}

                  {/* Strength bar */}
                  {pwForm.next && (
                    <div className="space-y-1.5">
                      <div className="flex gap-1">
                        {[1, 2, 3, 4].map(i => (
                          <div key={i} className={`flex-1 h-1.5 rounded-full transition-all ${i <= pw.score ? pw.color : "bg-slate-200 dark:bg-slate-600"}`} />
                        ))}
                      </div>
                      {pw.label && <p className="text-xs text-slate-500 dark:text-slate-400">Robustesse : <strong>{pw.label}</strong></p>}
                    </div>
                  )}

                  {/* Mismatch warning */}
                  {pwForm.confirm && pwForm.next !== pwForm.confirm && (
                    <div className="flex items-center gap-2 text-xs text-rose-600 dark:text-rose-400">
                      <X className="w-3.5 h-3.5" /> Les mots de passe ne correspondent pas
                    </div>
                  )}
                  {pwForm.confirm && pwForm.next === pwForm.confirm && pwForm.confirm.length > 0 && (
                    <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400">
                      <Check className="w-3.5 h-3.5" /> Les mots de passe correspondent
                    </div>
                  )}

                  <div className="flex justify-end pt-1">
                    <button
                      onClick={savePassword}
                      disabled={pwSave === "saving" || !pwForm.current || !pwForm.next || pwForm.next !== pwForm.confirm}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 shadow-md shadow-indigo-500/20 transition-all disabled:opacity-50"
                    >
                      {pwSave === "saving" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
                      {pwSave === "saving" ? "Mise à jour…" : pwSave === "success" ? "Mis à jour !" : "Mettre à jour"}
                    </button>
                  </div>
                </div>
              </div>

              {/* 2FA */}
              <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700">
                  <h2 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-indigo-500" /> Double authentification (2FA)
                  </h2>
                </div>
                <div className="p-6">
                  <div className="flex items-start gap-4">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${twoFA ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600" : "bg-slate-100 dark:bg-slate-700 text-slate-400"}`}>
                      <Shield className="w-6 h-6" />
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold text-slate-900 dark:text-white text-sm mb-1">
                        {twoFA ? "2FA activée" : "2FA désactivée"}
                      </p>
                      <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
                        {twoFA
                          ? "Votre compte est protégé par une double authentification via application TOTP."
                          : "Activez la double authentification pour sécuriser votre compte avec une application comme Google Authenticator."}
                      </p>
                      <button
                        onClick={() => { setTwoFA(!twoFA); notify(twoFA ? "2FA désactivée" : "2FA activée (simulation)"); }}
                        className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${twoFA ? "bg-rose-50 dark:bg-rose-900/20 text-rose-700 dark:text-rose-300 hover:bg-rose-100" : "bg-indigo-600 hover:bg-indigo-700 text-white"}`}
                      >
                        {twoFA ? <><X className="w-4 h-4" /> Désactiver</> : <><Smartphone className="w-4 h-4" /> Activer la 2FA</>}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Sessions info */}
              <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700">
                  <h2 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <RefreshCw className="w-4 h-4 text-indigo-500" /> Sessions actives
                  </h2>
                </div>
                <div className="p-6">
                  <div className="flex items-center gap-3 p-3 bg-emerald-50 dark:bg-emerald-900/15 border border-emerald-200 dark:border-emerald-800 rounded-xl mb-4">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <div>
                      <p className="text-sm font-medium text-slate-800 dark:text-white">Session actuelle · Navigateur web</p>
                      <p className="text-xs text-slate-400">Connecté il y a quelques instants</p>
                    </div>
                    <span className="ml-auto text-xs text-emerald-600 dark:text-emerald-400 font-semibold">Actif</span>
                  </div>
                  <button
                    onClick={() => notify("Toutes les autres sessions ont été révoquées")}
                    className="text-sm text-rose-600 dark:text-rose-400 hover:underline font-medium"
                  >
                    Déconnecter toutes les autres sessions
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ══ NOTIFICATIONS ══ */}
          {activeTab === "notifications" && (
            <div className="space-y-5">
              {/* Email */}
              <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center gap-2">
                  <Mail className="w-4 h-4 text-indigo-500" />
                  <h2 className="font-semibold text-slate-900 dark:text-white">Notifications email</h2>
                </div>
                <div className="px-6 py-2">
                  <Toggle checked={notifs.email_training}  onChange={v => setNotifs(p => ({ ...p, email_training: v }))}  label="Nouvelles formations" sub="Recevoir un email quand une formation vous est assignée" />
                  <Toggle checked={notifs.email_gaps}      onChange={v => setNotifs(p => ({ ...p, email_gaps: v }))}      label="Alertes d'écarts de compétences" sub="Notification lorsque de nouveaux écarts sont détectés" />
                  <Toggle checked={notifs.email_reports}   onChange={v => setNotifs(p => ({ ...p, email_reports: v }))}   label="Rapports & analytics" sub="Résumés périodiques de performance" />
                  <Toggle checked={notifs.digest_weekly}   onChange={v => setNotifs(p => ({ ...p, digest_weekly: v }))}   label="Digest hebdomadaire" sub="Récapitulatif de l'activité chaque lundi matin" />
                </div>
              </div>

              {/* Push */}
              <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center gap-2">
                  <Bell className="w-4 h-4 text-indigo-500" />
                  <h2 className="font-semibold text-slate-900 dark:text-white">Notifications push</h2>
                </div>
                <div className="px-6 py-2">
                  <Toggle checked={notifs.push_mentions}  onChange={v => setNotifs(p => ({ ...p, push_mentions: v }))}  label="Mentions & commentaires" sub="Quand quelqu'un vous mentionne dans une formation" />
                  <Toggle checked={notifs.push_deadlines} onChange={v => setNotifs(p => ({ ...p, push_deadlines: v }))} label="Rappels d'échéances" sub="Délais de formations et certifications à venir" />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  onClick={saveNotifs}
                  disabled={notifSave === "saving"}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 shadow-md transition-all disabled:opacity-60"
                >
                  {notifSave === "saving" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {notifSave === "saving" ? "Sauvegarde…" : notifSave === "success" ? "Sauvegardé !" : "Sauvegarder"}
                </button>
              </div>
            </div>
          )}

          {/* ══ APPEARANCE ══ */}
          {activeTab === "appearance" && (
            <div className="space-y-5">
              {/* Theme */}
              <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700">
                  <h2 className="font-semibold text-slate-900 dark:text-white">Thème d'affichage</h2>
                  <p className="text-xs text-slate-400 mt-0.5">Choisissez comment Skill4Nova s'affiche</p>
                </div>
                <div className="p-6 grid sm:grid-cols-3 gap-3">
                  {[
                    { value: "light", label: "Clair",    Icon: Sun,    desc: "Fond blanc, texte sombre" },
                    { value: "dark",  label: "Sombre",   Icon: Moon,   desc: "Fond sombre, texte clair" },
                    { value: "auto",  label: "Système",  Icon: Monitor, desc: "Suit les préférences OS" },
                  ].map(opt => {
                    const active = theme === opt.value || (opt.value === "auto" && !["light", "dark"].includes(theme ?? ""));
                    return (
                      <button
                        key={opt.value}
                        onClick={() => { if (opt.value !== "auto") { if (theme !== opt.value) toggleTheme(); } else { notify("Mode système activé (simulation)"); } }}
                        className={`flex flex-col items-center gap-2.5 p-4 rounded-xl border-2 transition-all ${active ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50" : "border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700/30 hover:border-indigo-300"}`}
                      >
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${active ? "bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400" : "bg-slate-100 dark:bg-slate-700 text-slate-500"}`}>
                          <opt.Icon className="w-5 h-5" />
                        </div>
                        <div className="text-center">
                          <p className={`text-sm font-semibold ${active ? "text-indigo-700 dark:text-indigo-300" : "text-slate-800 dark:text-white"}`}>{opt.label}</p>
                          <p className="text-[10px] text-slate-400">{opt.desc}</p>
                        </div>
                        {active && <div className="w-2 h-2 rounded-full bg-indigo-500" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Language */}
              <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700">
                  <h2 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Globe className="w-4 h-4 text-indigo-500" /> Langue & région
                  </h2>
                </div>
                <div className="p-6 space-y-4">
                  <Field label="Langue de l'interface">
                    <select className={inputCls} defaultValue="fr">
                      <option value="fr">🇫🇷 Français</option>
                      <option value="en">🇬🇧 English</option>
                      <option value="ar">🇲🇦 العربية</option>
                    </select>
                  </Field>
                  <Field label="Fuseau horaire">
                    <select className={inputCls} defaultValue="africa_casablanca">
                      <option value="africa_casablanca">Africa/Casablanca (UTC+1)</option>
                      <option value="europe_paris">Europe/Paris (UTC+2)</option>
                      <option value="utc">UTC+0</option>
                    </select>
                  </Field>
                  <div className="flex items-start gap-2.5 p-3 bg-blue-50 dark:bg-blue-900/15 border border-blue-200 dark:border-blue-800 rounded-xl">
                    <Info className="w-4 h-4 text-blue-500 flex-shrink-0 mt-0.5" />
                    <p className="text-xs text-blue-700 dark:text-blue-300">Le changement de langue prendra effet après rechargement de la page.</p>
                  </div>
                  <div className="flex justify-end">
                    <button
                      onClick={() => notify("Préférences de langue sauvegardées")}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 shadow-md transition-all"
                    >
                      <Save className="w-4 h-4" /> Sauvegarder
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

        </main>
      </div>
    </div>
  );
}