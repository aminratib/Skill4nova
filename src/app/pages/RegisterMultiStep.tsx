import { useState, useRef } from "react";
import { Link, useNavigate } from "react-router";
import {
  GraduationCap,
  Mail,
  Lock,
  User,
  Phone,
  Building,
  Briefcase,
  Camera,
  UploadCloud,
  ArrowRight,
  ArrowLeft,
  CheckCircle
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";

interface StepData {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  phone: string;
  role: string;
  company: string;
  position: string;
  profileImage: string | null;
  coverImage: string | null;
  skills: string[];
  experience: string;
}

export default function RegisterMultiStep() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [currentStep, setCurrentStep] = useState(1);
  const totalSteps = 5;

  const [data, setData] = useState<StepData>({
    email: "",
    password: "",
    first_name: "",
    last_name: "",
    phone: "",
    role: "",
    company: "",
    position: "",
    profileImage: null,
    coverImage: null,
    skills: [],
    experience: ""
  });

  const profileInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const handleProfileImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        setData({ ...data, profileImage: ev.target?.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCoverImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        setData({ ...data, coverImage: ev.target?.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const nextStep = () => {
    if (currentStep < totalSteps) {
      setCurrentStep(currentStep + 1);
    }
  };

  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleRegister = async () => {
    // Sauvegarder les photos dans localStorage
    if (data.profileImage) localStorage.setItem(`profile_image_${data.email}`, data.profileImage);
    if (data.coverImage) localStorage.setItem(`cover_image_${data.email}`, data.coverImage);
    
    const result = await register({
      email: data.email,
      password: data.password,
      role:
        data.role === "hr"
          ? "HR_MANAGER"
          : data.role === "trainer"
            ? "TRAINER"
            : data.role === "employee"
              ? "EMPLOYEE"
              : "EMPLOYEE",
      name: `${data.first_name} ${data.last_name}`.trim(),
      company_name: data.company || undefined,
      speciality: data.skills.join(",") || undefined,
      experience_years: Number(data.experience || 0),
      invite_code: undefined,
    });
    if (result.ok) {
      navigate(result.redirectPath);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50/30 to-violet-50/30 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 py-8 lg:py-16 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Header Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-3 mb-4">
            <div className="w-14 h-14 bg-gradient-to-br from-indigo-600 to-violet-600 rounded-2xl flex items-center justify-center shadow-xl">
              <GraduationCap className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">Skill4Nova</h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">Créer votre compte professionnel</p>
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-2">
            {Array.from({ length: totalSteps }).map((_, i) => (
              <div key={i} className="flex-1">
                <div className={`h-2 mx-1 rounded-full transition-all ${i < currentStep ? 'bg-gradient-to-r from-indigo-600 to-violet-600' : 'bg-slate-200 dark:bg-slate-700'}`} />
              </div>
            ))}
          </div>
          <p className="text-center text-sm text-slate-500 dark:text-slate-400">Étape {currentStep} sur {totalSteps}</p>
        </div>

        {/* Form Card */}
        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          {/* Step 1: Account */}
          {currentStep === 1 && (
            <div className="p-8">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Créer votre compte</h2>
              <p className="text-slate-600 dark:text-slate-400 mb-8">Entrez vos identifiants de connexion</p>
              
              <div className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Adresse email</label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                    <input
                      type="email"
                      value={data.email}
                      onChange={(e) => setData({ ...data, email: e.target.value })}
                      placeholder="votre@email.com"
                      className="w-full pl-12 pr-4 py-3.5 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Mot de passe</label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                    <input
                      type="password"
                      value={data.password}
                      onChange={(e) => setData({ ...data, password: e.target.value })}
                      placeholder="••••••••••••"
                      className="w-full pl-12 pr-4 py-3.5 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              <button
                onClick={nextStep}
                className="w-full mt-8 bg-gradient-to-r from-indigo-600 to-violet-600 text-white py-3.5 rounded-xl font-medium hover:from-indigo-700 hover:to-violet-700 transition-all flex items-center justify-center gap-2 shadow-lg"
              >
                Continuer
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          )}

          {/* Step 2: Personal Info */}
          {currentStep === 2 && (
            <div className="p-8">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Informations personnelles</h2>
              <p className="text-slate-600 dark:text-slate-400 mb-8">Renseignez vos coordonnées</p>
              
              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Prénom</label>
                    <div className="relative">
                      <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                      <input
                        type="text"
                        value={data.first_name}
                        onChange={(e) => setData({ ...data, first_name: e.target.value })}
                        className="w-full pl-12 pr-4 py-3.5 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Nom</label>
                    <input
                      type="text"
                      value={data.last_name}
                      onChange={(e) => setData({ ...data, last_name: e.target.value })}
                      className="w-full px-4 py-3.5 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Téléphone</label>
                  <div className="relative">
                    <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                    <input
                      type="tel"
                      value={data.phone}
                      onChange={(e) => setData({ ...data, phone: e.target.value })}
                      placeholder="+212 6 00 00 00 00"
                      className="w-full pl-12 pr-4 py-3.5 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              <div className="flex gap-4 mt-8">
                <button
                  onClick={prevStep}
                  className="px-6 py-3.5 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-medium hover:bg-slate-200 dark:hover:bg-slate-600 transition-all flex items-center justify-center gap-2"
                >
                  <ArrowLeft className="w-5 h-5" />
                  Retour
                </button>
                <button
                  onClick={nextStep}
                  className="flex-1 bg-gradient-to-r from-indigo-600 to-violet-600 text-white py-3.5 rounded-xl font-medium hover:from-indigo-700 hover:to-violet-700 transition-all flex items-center justify-center gap-2 shadow-lg"
                >
                  Continuer
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}

          {/* Step 3: Professional */}
          {currentStep === 3 && (
            <div className="p-8">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Informations professionnelles</h2>
              <p className="text-slate-600 dark:text-slate-400 mb-8">Votre situation actuelle</p>
              
              <div className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Votre rôle</label>
                  <select
                    value={data.role}
                    onChange={(e) => setData({ ...data, role: e.target.value })}
                    className="w-full px-4 py-3.5 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
                  >
                    <option value="">Sélectionnez votre statut</option>
                    <option value="employee">Employé</option>
                    <option value="trainer">Formateur indépendant</option>
                    <option value="hr">Responsable RH</option>
                    <option value="admin">Administrateur</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Entreprise</label>
                  <div className="relative">
                    <Building className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                    <input
                      type="text"
                      value={data.company}
                      onChange={(e) => setData({ ...data, company: e.target.value })}
                      placeholder="Nom de votre entreprise"
                      className="w-full pl-12 pr-4 py-3.5 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Poste actuel</label>
                  <div className="relative">
                    <Briefcase className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                    <input
                      type="text"
                      value={data.position}
                      onChange={(e) => setData({ ...data, position: e.target.value })}
                      placeholder="Ex: Responsable Marketing"
                      className="w-full pl-12 pr-4 py-3.5 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              <div className="flex gap-4 mt-8">
                <button
                  onClick={prevStep}
                  className="px-6 py-3.5 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-medium hover:bg-slate-200 dark:hover:bg-slate-600 transition-all flex items-center justify-center gap-2"
                >
                  <ArrowLeft className="w-5 h-5" />
                  Retour
                </button>
                <button
                  onClick={nextStep}
                  className="flex-1 bg-gradient-to-r from-indigo-600 to-violet-600 text-white py-3.5 rounded-xl font-medium hover:from-indigo-700 hover:to-violet-700 transition-all flex items-center justify-center gap-2 shadow-lg"
                >
                  Continuer
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}

          {/* Step 4: Photos */}
          {currentStep === 4 && (
            <div className="p-8">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Photos de profil</h2>
              <p className="text-slate-600 dark:text-slate-400 mb-8">Personnalisez votre compte</p>

              <input ref={coverInputRef} type="file" accept="image/*" className="hidden" onChange={handleCoverImageChange} />
              <div 
                className="h-32 rounded-2xl relative overflow-hidden mb-10 group cursor-pointer"
                onClick={() => coverInputRef.current?.click()}
                style={data.coverImage ? { backgroundImage: `url(${data.coverImage})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}}
              >
                {!data.coverImage && <div className="absolute inset-0 bg-gradient-to-br from-indigo-500 to-violet-500" />}
                <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <div className="text-center text-white">
                    <UploadCloud className="w-8 h-8 mx-auto mb-1" />
                    <p className="text-sm">Changer la photo de couverture</p>
                  </div>
                </div>
              </div>

              <input ref={profileInputRef} type="file" accept="image/*" className="hidden" onChange={handleProfileImageChange} />
              <div 
                className="absolute left-1/2 -translate-x-1/2 -mt-20 cursor-pointer group"
                onClick={() => profileInputRef.current?.click()}
              >
                <div className="relative">
                  <div className="w-24 h-24 rounded-2xl border-4 border-white dark:border-slate-800 bg-gradient-to-br from-indigo-500 to-violet-500 flex items-center justify-center text-white text-3xl font-bold shadow-xl overflow-hidden">
                    {data.profileImage ? (
                      <img src={data.profileImage} alt="" className="w-full h-full object-cover" />
                    ) : data.first_name && data.last_name ? (
                      data.first_name[0] + data.last_name[0]
                    ) : (
                      <User className="w-10 h-10" />
                    )}
                  </div>
                  <div className="absolute bottom-0 right-0 p-1.5 bg-indigo-600 text-white rounded-lg shadow-lg">
                    <Camera className="w-4 h-4" />
                  </div>
                </div>
              </div>

              <div className="pt-8 text-center">
                <p className="text-sm text-slate-500 dark:text-slate-400">Cliquez sur les images pour modifier</p>
              </div>

              <div className="flex gap-4 mt-8">
                <button
                  onClick={prevStep}
                  className="px-6 py-3.5 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-medium hover:bg-slate-200 dark:hover:bg-slate-600 transition-all flex items-center justify-center gap-2"
                >
                  <ArrowLeft className="w-5 h-5" />
                  Retour
                </button>
                <button
                  onClick={nextStep}
                  className="flex-1 bg-gradient-to-r from-indigo-600 to-violet-600 text-white py-3.5 rounded-xl font-medium hover:from-indigo-700 hover:to-violet-700 transition-all flex items-center justify-center gap-2 shadow-lg"
                >
                  Continuer
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}

          {/* Step 5: Final */}
          {currentStep === 5 && (
            <div className="p-8">
              <div className="text-center mb-8">
                <div className="w-20 h-20 bg-gradient-to-br from-emerald-500 to-teal-500 rounded-full flex items-center justify-center mx-auto mb-4 shadow-xl">
                  <CheckCircle className="w-10 h-10 text-white" />
                </div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Parfait !</h2>
                <p className="text-slate-600 dark:text-slate-400">Votre profil est prêt. Vous pouvez terminer l'inscription.</p>
              </div>

              <div className="bg-slate-50 dark:bg-slate-700/30 rounded-2xl p-6 mb-8">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 flex items-center justify-center text-white text-xl font-bold overflow-hidden">
                    {data.profileImage ? (
                      <img src={data.profileImage} alt="" className="w-full h-full object-cover" />
                    ) : (
                      data.first_name[0] + data.last_name[0]
                    )}
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-white">{data.first_name} {data.last_name}</h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400">{data.position} @ {data.company}</p>
                    <p className="text-sm text-indigo-600 dark:text-indigo-400">{data.email}</p>
                  </div>
                </div>
              </div>

              <div className="flex gap-4">
                <button
                  onClick={prevStep}
                  className="px-6 py-3.5 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-medium hover:bg-slate-200 dark:hover:bg-slate-600 transition-all flex items-center justify-center gap-2"
                >
                  <ArrowLeft className="w-5 h-5" />
                  Retour
                </button>
                <button
                  onClick={handleRegister}
                  className="flex-1 bg-gradient-to-r from-emerald-500 to-teal-500 text-white py-3.5 rounded-xl font-medium hover:from-emerald-600 hover:to-teal-600 transition-all flex items-center justify-center gap-2 shadow-lg"
                >
                  Créer mon compte
                  <CheckCircle className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}
        </div>

        <p className="text-center mt-8 text-sm text-slate-500 dark:text-slate-400">
          Vous avez déjà un compte ?{" "}
          <Link to="/login" className="text-indigo-600 dark:text-indigo-400 font-medium hover:underline">
            Se connecter
          </Link>
        </p>
      </div>
    </div>
  );
}