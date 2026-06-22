import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router";
import { GraduationCap, Mail, Lock, User as UserIcon, Building, FileText, Settings, Star, AlertCircle } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";

export default function Register() {
  const navigate = useNavigate();
  const { user, register } = useAuth();
  
  // Roles exactly as the backend expects them
  const ROLES = [
    { id: "EMPLOYEE", label: "Employé" },
    { id: "HR_MANAGER", label: "Responsable RH" },
    { id: "TRAINER", label: "Formateur" }
  ];

  const [role, setRole] = useState("EMPLOYEE");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  
  // HR Specific
  const [companyName, setCompanyName] = useState("");
  const [justificationDocument, setJustificationDocument] = useState("");
  
  // Trainer Specific
  const [speciality, setSpeciality] = useState("");
  const [experienceYears, setExperienceYears] = useState("");
  const [certificateUrl, setCertificateUrl] = useState("");
  
  // Employee Specific
  const [inviteCode, setInviteCode] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (user) {
      navigate("/", { replace: true });
    }
  }, [user, navigate]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);

    const payload: Record<string, any> = {
      name,
      email,
      password,
      role
    };

    if (role === "HR_MANAGER") {
      payload.company_name = companyName;
      payload.justification_document = justificationDocument;
    } else if (role === "TRAINER") {
      payload.speciality = speciality;
      payload.experience_years = parseInt(experienceYears) || 0;
      payload.certificate_url = certificateUrl;
    } else if (role === "EMPLOYEE") {
      payload.invite_code = inviteCode;
    }

    const { ok, redirectPath, message } = await register(payload);
    setPending(false);

    if (ok) {
      navigate(redirectPath, { replace: true });
    } else {
      setError(message);
    }
  }

  return (
    <div className="min-h-screen px-4 sm:px-6 py-12 md:py-16 lg:py-20 bg-slate-50 dark:bg-slate-900 flex justify-center items-center">
      <div className="w-full max-w-xl mx-auto">
        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 p-6 sm:p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 bg-gradient-to-br from-indigo-600 to-violet-600 rounded-xl flex items-center justify-center shadow-lg">
              <GraduationCap className="w-7 h-7 text-white" />
            </div>
            <div>
              <h2 className="text-xl lg:text-2xl font-bold text-slate-900 dark:text-white">Créer un compte</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">Rejoignez SKill4Nova</p>
            </div>
          </div>

          {error && (
            <div className="mb-6 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-800 dark:text-red-200">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="mb-6 flex space-x-2 border-b border-slate-200 dark:border-slate-700 pb-4">
            {ROLES.map((r) => (
              <button
                key={r.id}
                onClick={() => setRole(r.id)}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
                  role === r.id 
                  ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300" 
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          <form className="space-y-4 lg:space-y-5" onSubmit={handleSubmit}>
            {/* Common Fields */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Nom complet</label>
                <div className="relative">
                  <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                  <input
                    type="text" required
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-700/80 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                    value={name} onChange={(e) => setName(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Email</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                  <input
                    type="email" required
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-700/80 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                    value={email} onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Mot de passe</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="password" required minLength={8}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-700/80 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                  value={password} onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>

            {/* Conditional Fields: HR Manager */}
            {role === "HR_MANAGER" && (
              <div className="space-y-4 bg-indigo-50/50 dark:bg-slate-700/30 p-4 rounded-xl border border-indigo-100 dark:border-slate-600">
                <h3 className="text-sm font-bold text-indigo-900 dark:text-indigo-200 flex items-center gap-2">
                  <Building className="w-4 h-4" /> Détails de l'entreprise
                </h3>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Nom de l'entreprise</label>
                  <input type="text" required value={companyName} onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Lien du Document Justificatif (Kbis, preuve de poste)</label>
                   <div className="relative">
                   <FileText className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                   <input type="url" placeholder="https://lien-vers-mon-document.com" value={justificationDocument} onChange={(e) => setJustificationDocument(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500" />
                   </div>
                </div>
              </div>
            )}

            {/* Conditional Fields: Trainer */}
            {role === "TRAINER" && (
              <div className="space-y-4 bg-violet-50/50 dark:bg-slate-700/30 p-4 rounded-xl border border-violet-100 dark:border-slate-600">
                <h3 className="text-sm font-bold text-violet-900 dark:text-violet-200 flex items-center gap-2">
                  <Star className="w-4 h-4" /> Profil Formateur
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Spécialité</label>
                    <input type="text" required value={speciality} onChange={(e) => setSpeciality(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-sm outline-none focus:ring-2" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Années d'Expérience</label>
                    <input type="number" min="0" required value={experienceYears} onChange={(e) => setExperienceYears(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-sm outline-none focus:ring-2" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Lien du Certificat/Diplôme reconnu</label>
                  <input type="url" placeholder="https://diplome.com" required value={certificateUrl} onChange={(e) => setCertificateUrl(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-sm outline-none focus:ring-2" />
                </div>
              </div>
            )}

            {/* Conditional Fields: Employee */}
            

            <button
              type="submit"
              disabled={pending}
              className="w-full bg-slate-900 text-white dark:bg-indigo-600 py-3 rounded-lg font-medium hover:bg-slate-800 dark:hover:bg-indigo-700 transition-colors shadow-md disabled:opacity-60"
            >
              {pending ? "Création en cours…" : "S'inscrire"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
            Vous avez déjà un compte ?{" "}
            <Link to="/login" className="text-indigo-600 dark:text-indigo-400 font-medium hover:underline">
              Connectez-vous
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
