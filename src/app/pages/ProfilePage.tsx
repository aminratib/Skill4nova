import { useState, useRef, useEffect } from "react";
import { useAuth } from "../contexts/AuthContext";
import { Camera, Save, Mail, Briefcase, MapPin, Phone, Globe, Building, Edit3, Plus, Trash2, Shield, Eye, EyeOff, CheckCircle, UploadCloud, Copy, Award, GraduationCap, Bell, Users, BarChart3, Settings, ChevronRight, LogOut, User, Target, TrendingUp, Calendar, X, BookOpen, Star, Activity, Clock, FileText } from "lucide-react";

const API_BASE = (import.meta as any).env.VITE_API_BASE_URL ?? "http://localhost:5000";

// Types
interface User {
  id: number;
  name: string;
  email: string;
  role: string;
  status: string;
  company_name?: string;
  job_title?: string;
  hire_date?: string;
}

interface Profile {
  phone?: string;
  location?: string;
  bio?: string;
  website?: string;
  avatar_url?: string;
  cover_url?: string;
  department?: string;
}

interface Experience {
  id?: number;
  title: string;
  company: string;
  start_date: string;
  end_date: string;
  description: string;
  is_current: boolean;
}

interface EmployeeData {
  job: any;
  required_skills: any[];
  skills_count: number;
  gaps_count: number;
}

interface HRStats {
  total_employees: number;
  active_employees: number;
  pending_requests: number;
  completed_trainings: number;
  total_trainings: number;
}

interface TrainerStats {
  total_courses: number;
  active_courses: number;
  total_students: number;
  completed_sessions: number;
  rating: number;
}

interface NotificationSettings {
  email_notifications: boolean;
  push_notifications: boolean;
  new_requests: boolean;
  progress_updates: boolean;
  marketing: boolean;
}

interface InviteCode {
  id: number;
  code: string;
  created_at: string;
  max_uses: number | null;
  current_uses: number;
  expires_at: string | null;
  is_active: boolean;
}

// Fonction pour valider si une chaîne est un base64 valide
const isValidBase64Image = (str: string): boolean => {
  if (!str || typeof str !== 'string') return false;
  // Vérifier le format de base
  const base64Regex = /^data:image\/[a-z]+;base64,[A-Za-z0-9+/=]+$/;
  if (!base64Regex.test(str)) return false;
  // Vérifier que la partie base64 n'est pas vide et a une longueur valide
  const base64Part = str.split(',')[1];
  return !!(base64Part && base64Part.length > 0);
};

// Fonction pour compresser l'image - VERSION TRÈS STABLE
const compressImage = (file: File, maxWidth: number = 300, quality: number = 0.7): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = (e) => {
      const img = new Image();
      
      img.onload = () => {
        // Créer le canvas
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;
        
        // Redimensionner si nécessaire
        if (width > maxWidth) {
          height = (height * maxWidth) / width;
          width = maxWidth;
        }
        
        canvas.width = width;
        canvas.height = height;
        
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Could not get canvas context"));
          return;
        }
        
        // Dessiner l'image redimensionnée
        ctx.drawImage(img, 0, 0, width, height);
        
        // Compresser en JPEG avec une qualité plus basse pour éviter les URLs trop longues
        const compressed = canvas.toDataURL("image/jpeg", quality);
        
        // Vérifications de validation
        if (!compressed) {
          reject(new Error("Failed to compress image - no data"));
          return;
        }
        
        if (!compressed.startsWith('data:image/jpeg;base64,')) {
          reject(new Error("Invalid image format after compression"));
          return;
        }
        
        const base64Data = compressed.split(',')[1];
        if (!base64Data || base64Data.length < 100) {
          reject(new Error("Compressed image too small or empty"));
          return;
        }
        
        console.log("Image compressed successfully, size:", Math.round(base64Data.length * 0.75), "bytes");
        resolve(compressed);
      };
      
      img.onerror = () => {
        reject(new Error("Failed to load image from FileReader result"));
      };
      
      img.src = e.target?.result as string;
    };
    
    reader.onerror = () => {
      reject(new Error("Failed to read file"));
    };
    
    reader.readAsDataURL(file);
  });
};

export default function ProfilePage() {
  const { user, token, logout, updateAvatar } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [toast, setToast] = useState<{type: string; message: string} | null>(null);

  // Data states
  const [userData, setUserData] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile>({});
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [employeeData, setEmployeeData] = useState<EmployeeData | null>(null);
  const [hrStats, setHRStats] = useState<HRStats | null>(null);
  const [trainerStats, setTrainerStats] = useState<TrainerStats | null>(null);
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>({
    email_notifications: true,
    push_notifications: true,
    new_requests: true,
    progress_updates: true,
    marketing: false
  });
  const [inviteCodes, setInviteCodes] = useState<InviteCode[]>([]);

  // Experience modal state
  const [showExperienceModal, setShowExperienceModal] = useState(false);
  const [editingExperience, setEditingExperience] = useState<Experience | null>(null);
  const [experienceForm, setExperienceForm] = useState<Experience>({
    title: "",
    company: "",
    start_date: "",
    end_date: "",
    description: "",
    is_current: false
  });

  const profileInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  // Fetch profile data
  useEffect(() => {
    if (!token) return;
    fetchProfileData();
  }, [token]);

  const fetchProfileData = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/hr/profile`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      
      if (data.user) {
        setUserData(data.user);
        setProfile(data.profile || {});
        setExperiences(data.experiences || []);
        setEmployeeData(data.employee_data || null);
        setHRStats(data.hr_stats || null);
        setTrainerStats(data.trainer_stats || null);
        setNotificationSettings({
          email_notifications: data.notification_settings?.email_notifications ?? true,
          push_notifications: data.notification_settings?.push_notifications ?? true,
          new_requests: data.notification_settings?.new_requests ?? true,
          progress_updates: data.notification_settings?.progress_updates ?? true,
          marketing: data.notification_settings?.marketing ?? false
        });
        setInviteCodes(data.invite_codes || []);

        // Update avatar in AuthContext for navbar - avec validation
        console.log("Profile data received:", data.profile);
       if (data.profile?.avatar_url) {
  const avatarUrl = data.profile.avatar_url;
  const isBase64 = isValidBase64Image(avatarUrl);
  const isUrl = typeof avatarUrl === 'string' && 
                (avatarUrl.startsWith('http') || avatarUrl.startsWith('/'));
  
  if (isBase64 || isUrl) {
    updateAvatar(avatarUrl);
  } else {
    console.warn("Avatar invalide reçu du backend (possiblement tronqué):", 
                 avatarUrl.substring(0, 100));
  }
}

      }
    } catch (error) {
      console.error("Error fetching profile:", error);
      showToast("error", "Erreur lors du chargement du profil");
    } finally {
      setLoading(false);
    }
  };

  const showToast = (type: string, message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3000);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/hr/profile`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          name: userData?.name,
          email: userData?.email,
          phone: profile.phone,
          location: profile.location,
          bio: profile.bio,
          website: profile.website,
          department: profile.department
        })
      });
      if (res.ok) {
        showToast("success", "Profil mis à jour avec succès !");
        setIsEditing(false);
      } else {
        showToast("error", "Erreur lors de la mise à jour");
      }
    } catch (error) {
      showToast("error", "Erreur de connexion");
    } finally {
      setSaving(false);
    }
  };

  // ============== AVATAR UPLOAD AVEC COMPRESSION ==============
  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file size (max 2MB pour le fichier original)
    if (file.size > 2 * 1024 * 1024) {
      showToast("error", "L'image ne doit pas dépasser 2MB");
      return;
    }

    // Validate file type
    if (!file.type.startsWith("image/")) {
      showToast("error", "Veuillez sélectionner une image");
      return;
    }

    try {
      console.log("Compressing avatar image, original size:", file.size);
      
      // Compresser l'image (300px, qualité 0.7)
      const compressedImage = await compressImage(file, 300, 0.7);
      
      console.log("Avatar compressed, validating...");
      
      // Validation supplémentaire avant envoi
      if (!isValidBase64Image(compressedImage)) {
        throw new Error("Image compressée invalide");
      }

      const res = await fetch(`${API_BASE}/hr/profile/avatar`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ avatar_url: compressedImage })
      });

      const data = await res.json();

      if (res.ok) {
        const savedAvatarUrl = data.avatar_url || compressedImage;
setProfile(prev => ({ ...prev, avatar_url: savedAvatarUrl }));
updateAvatar(savedAvatarUrl);
        showToast("success", "Photo de profil mise à jour !");
      } else {
        showToast("error", data.message || "Erreur lors de la mise à jour");
      }
    } catch (error) {
      console.error("Avatar upload error:", error);
      showToast("error", "Erreur lors de la mise à jour de l'avatar");
    }

    // Reset input value
    if (profileInputRef.current) {
      profileInputRef.current.value = "";
    }
  };

  // ============== COVER PHOTO UPLOAD AVEC COMPRESSION ==============
  const handleCoverChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      showToast("error", "L'image de couverture ne doit pas dépasser 5MB");
      return;
    }

    // Validate file type
    if (!file.type.startsWith("image/")) {
      showToast("error", "Veuillez sélectionner une image");
      return;
    }

    try {
      console.log("Compressing cover image, original size:", file.size);
      
      // Compresser l'image de couverture (800px, qualité 0.8)
      const compressedImage = await compressImage(file, 800, 0.8);
      
      console.log("Cover compressed, validating...");
      
      // Validation
      if (!isValidBase64Image(compressedImage)) {
        throw new Error("Image compressée invalide");
      }

      const res = await fetch(`${API_BASE}/hr/profile/cover`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ cover_url: compressedImage })
      });

      const data = await res.json();

      if (res.ok) {
        const savedCoverUrl = data.cover_url || compressedImage;
        setProfile(prev => ({ ...prev, cover_url: savedCoverUrl }));
        showToast("success", "Photo de couverture mise à jour !");
      } else {
        showToast("error", data.message || "Erreur lors de la mise à jour");
      }
    } catch (error) {
      console.error("Cover upload error:", error);
      showToast("error", "Erreur lors de la mise à jour de la couverture");
    }

    // Reset input value
    if (coverInputRef.current) {
      coverInputRef.current.value = "";
    }
  };

  // ============== EXPERIENCE MANAGEMENT ==============
  const openExperienceModal = (experience?: Experience) => {
    if (experience) {
      setEditingExperience(experience);
      setExperienceForm(experience);
    } else {
      setEditingExperience(null);
      setExperienceForm({
        title: "",
        company: "",
        start_date: "",
        end_date: "",
        description: "",
        is_current: false
      });
    }
    setShowExperienceModal(true);
  };

  const handleSaveExperience = async () => {
    if (!experienceForm.title || !experienceForm.company || !experienceForm.start_date) {
      showToast("error", "Veuillez remplir les champs obligatoires");
      return;
    }
    setSaving(true);
    try {
      const url = editingExperience?.id
        ? `${API_BASE}/hr/profile/experiences/${editingExperience.id}`
        : `${API_BASE}/hr/profile/experiences`;
      const res = await fetch(url, {
        method: editingExperience?.id ? "PUT" : "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(experienceForm)
      });
      if (res.ok) {
        const savedExperience = await res.json();
        if (editingExperience?.id) {
          setExperiences(prev => prev.map(exp => exp.id === editingExperience.id ? { ...experienceForm, id: editingExperience.id } : exp));
          showToast("success", "Expérience mise à jour !");
        } else {
          setExperiences(prev => [...prev, { ...experienceForm, id: savedExperience.id }]);
          showToast("success", "Expérience ajoutée !");
        }
        setShowExperienceModal(false);
      } else {
        showToast("error", "Erreur lors de l'enregistrement");
      }
    } catch (error) {
      showToast("error", "Erreur de connexion");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteExperience = async (id: number) => {
    if (!confirm("Êtes-vous sûr de vouloir supprimer cette expérience ?")) return;
    try {
      const res = await fetch(`${API_BASE}/hr/profile/experiences/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setExperiences(prev => prev.filter(exp => exp.id !== id));
        showToast("success", "Expérience supprimée !");
      } else {
        showToast("error", "Erreur lors de la suppression");
      }
    } catch (error) {
      showToast("error", "Erreur de connexion");
    }
  };

  const toggleNotification = async (key: keyof NotificationSettings) => {
    const newSettings = { ...notificationSettings, [key]: !notificationSettings[key] };
    setNotificationSettings(newSettings);
    try {
      await fetch(`${API_BASE}/hr/profile/notifications`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(newSettings)
      });
    } catch (error) {
      showToast("error", "Erreur lors de la mise à jour");
    }
  };

  const copyToClipboard = (code: string) => {
    navigator.clipboard.writeText(code);
    showToast("success", "Code copié dans le presse-papiers !");
  };

  // Role-based content
  const isHR = userData?.role === "HR_MANAGER" || userData?.role === "ADMIN";
  const isEmployee = userData?.role === "EMPLOYEE";
  const isTrainer = userData?.role === "TRAINER";

  const getRoleBadge = () => {
    const roles = {
      "ADMIN": { color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300", label: "Administrateur" },
      "HR_MANAGER": { color: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300", label: "Responsable RH" },
      "EMPLOYEE": { color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300", label: "Employé" },
      "TRAINER": { color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300", label: "Formateur" }
    };
    const roleConfig = roles[userData?.role as keyof typeof roles] || roles.EMPLOYEE;
    return <span className={`px-3 py-1 rounded-full text-xs font-medium ${roleConfig.color}`}>{roleConfig.label}</span>;
  };

  // Fonction helper pour afficher l'avatar avec gestion d'erreur
  const renderAvatar = () => {
    const avatarUrl = profile.avatar_url;
    
    // Si pas d'avatar, afficher l'initiale
    if (!avatarUrl) {
      return userData?.name?.charAt(0) || "U";
    }
    
    // Vérifier si l'URL est valide avant d'afficher
    if (!isValidBase64Image(avatarUrl)) {
      console.warn("Invalid avatar URL, showing initial instead");
      return userData?.name?.charAt(0) || "U";
    }
    
    return <img src={avatarUrl} alt="Profile" className="w-full h-full object-cover" />;
  };

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-500">Chargement du profil...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-6 space-y-6 max-w-6xl mx-auto">
      {/* Toast Notification */}
      {toast && (
        <div className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-lg shadow-lg flex items-center gap-3 animate-pulse ${toast.type === "success" ? "bg-emerald-600" : "bg-red-600"} text-white`}>
          <CheckCircle className="w-5 h-5" />
          <span className="text-sm font-medium">{toast.message}</span>
        </div>
      )}

      {/* Cover + Profile Header */}
      <div className="relative">
        <input ref={coverInputRef} type="file" accept="image/*" className="hidden" onChange={handleCoverChange} />
        <div
          className="h-48 lg:h-64 rounded-2xl relative overflow-hidden shadow-xl group cursor-pointer"
          style={profile.cover_url && isValidBase64Image(profile.cover_url) ? { backgroundImage: `url(${profile.cover_url})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}}
          onClick={() => coverInputRef.current?.click()}
        >
          {!profile.cover_url && (
            <div className="absolute inset-0 bg-gradient-to-br from-indigo-600 via-violet-600 to-purple-700" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
          <button className="absolute bottom-4 right-4 p-3 bg-white/20 backdrop-blur-md hover:bg-white/30 text-white rounded-xl transition-all opacity-0 group-hover:opacity-100">
            <UploadCloud className="w-5 h-5" />
          </button>
        </div>

        <input ref={profileInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
        <div className="absolute -bottom-16 left-8">
          <div className="relative group cursor-pointer" onClick={() => profileInputRef.current?.click()}>
            <div className="w-28 h-28 lg:w-32 lg:h-32 rounded-2xl border-4 border-white dark:border-slate-800 bg-gradient-to-br from-indigo-500 to-violet-500 flex items-center justify-center text-white text-4xl font-bold shadow-2xl overflow-hidden">
              {renderAvatar()}
            </div>
            <div className="absolute bottom-1 right-1 p-2 bg-gradient-to-br from-indigo-600 to-violet-600 text-white rounded-xl shadow-lg">
              <Camera className="w-4 h-4" />
            </div>
          </div>
        </div>
      </div>

      {/* Header Info */}
      <div className="pt-20 lg:pt-24 px-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-2xl lg:text-3xl font-bold text-slate-900 dark:text-white">
                {userData?.name || "Utilisateur"}
              </h1>
              {getRoleBadge()}
            </div>
            {userData?.job_title && (
              <p className="text-indigo-600 dark:text-indigo-400 font-medium">{userData.job_title}</p>
            )}
            <div className="flex flex-wrap gap-4 mt-3 text-sm text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5"><Building className="w-4 h-4" /> {userData?.company_name || "Entreprise"}</span>
              <span className="flex items-center gap-1.5"><Mail className="w-4 h-4" /> {userData?.email}</span>
              {profile.location && <span className="flex items-center gap-1.5"><MapPin className="w-4 h-4" /> {profile.location}</span>}
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setIsEditing(!isEditing)} className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${isEditing ? "bg-amber-500 text-white hover:bg-amber-600" : "bg-indigo-600 text-white hover:bg-indigo-700"}`}>
              <Edit3 className="w-4 h-4" />
              {isEditing ? "Annuler" : "Modifier"}
            </button>
            <button onClick={logout} className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-sm font-medium hover:bg-slate-200 dark:hover:bg-slate-600">
              <LogOut className="w-4 h-4" />
              Déconnexion
            </button>
          </div>
        </div>
      </div>

      {/* ============== ROLE-BASED STATS ============== */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Employee Stats */}
        {employeeData && (
          <>
            <div className="bg-white dark:bg-slate-800 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-indigo-100 dark:bg-indigo-900/30 rounded-lg flex items-center justify-center">
                  <Target className="w-5 h-5 text-indigo-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white">{employeeData.skills_count}</p>
                  <p className="text-xs text-slate-500">Compétences requises</p>
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-900/30 rounded-lg flex items-center justify-center">
                  <CheckCircle className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white">{employeeData.skills_count - employeeData.gaps_count}</p>
                  <p className="text-xs text-slate-500">Acquises</p>
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-red-100 dark:bg-red-900/30 rounded-lg flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-red-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white">{employeeData.gaps_count}</p>
                  <p className="text-xs text-slate-500">Écarts à combler</p>
                </div>
              </div>
            </div>
            
          </>
        )}

        {/* HR/Admin Stats */}
        {isHR && hrStats && (
          <>
            <div className="bg-white dark:bg-slate-800 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center">
                  <Users className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white">{hrStats.total_employees}</p>
                  <p className="text-xs text-slate-500">Total employés</p>
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-900/30 rounded-lg flex items-center justify-center">
                  <Activity className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white">{hrStats.active_employees}</p>
                  <p className="text-xs text-slate-500">Employés actifs</p>
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/30 rounded-lg flex items-center justify-center">
                  <Clock className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white">{hrStats.pending_requests}</p>
                  <p className="text-xs text-slate-500">Demandes en attente</p>
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/30 rounded-lg flex items-center justify-center">
                  <Award className="w-5 h-5 text-purple-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white">
                    {hrStats.total_trainings > 0 ? Math.round((hrStats.completed_trainings / hrStats.total_trainings) * 100) : 0}%
                  </p>
                  <p className="text-xs text-slate-500">Formations complétées</p>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Trainer Stats */}
        {isTrainer && trainerStats && (
          <>
            <div className="bg-white dark:bg-slate-800 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-indigo-100 dark:bg-indigo-900/30 rounded-lg flex items-center justify-center">
                  <BookOpen className="w-5 h-5 text-indigo-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white">{trainerStats.total_courses}</p>
                  <p className="text-xs text-slate-500">Total cours</p>
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-900/30 rounded-lg flex items-center justify-center">
                  <Activity className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white">{trainerStats.active_courses}</p>
                  <p className="text-xs text-slate-500">Cours actifs</p>
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/30 rounded-lg flex items-center justify-center">
                  <Users className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white">{trainerStats.total_students}</p>
                  <p className="text-xs text-slate-500">Étudiants</p>
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/30 rounded-lg flex items-center justify-center">
                  <Star className="w-5 h-5 text-purple-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white">{trainerStats.rating.toFixed(1)}</p>
                  <p className="text-xs text-slate-500">Note moyenne</p>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column */}
        <div className="lg:col-span-2 space-y-6">
          {/* About */}
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">À propos</h2>
            {isEditing ? (
              <textarea
                value={profile.bio || ""}
                onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                rows={4}
                placeholder="Décrivez-vous..."
              />
            ) : (
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                {profile.bio || "Aucune description définie."}
              </p>
            )}
          </div>

          {/* Experience Section */}
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Expérience professionnelle</h2>
              <button onClick={() => openExperienceModal()} className="inline-flex items-center gap-2 px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700 transition-colors">
                <Plus className="w-4 h-4" />
                Ajouter
              </button>
            </div>
            {experiences.length > 0 ? (
              <div className="space-y-4">
                {experiences.map((exp) => (
                  <div key={exp.id} className="flex gap-4 pb-4 border-b border-slate-100 dark:border-slate-700 last:border-0">
                    <div className="w-10 h-10 bg-gradient-to-br from-indigo-100 to-violet-100 dark:from-indigo-900/30 dark:to-violet-900/30 rounded-lg flex items-center justify-center shrink-0">
                      <Briefcase className="w-5 h-5 text-indigo-600" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="font-medium text-slate-900 dark:text-white">{exp.title}</h3>
                          <p className="text-slate-600 dark:text-slate-400">{exp.company}</p>
                          <p className="text-sm text-slate-500 mt-1 flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {exp.start_date} - {exp.is_current ? "Aujourd'hui" : exp.end_date}
                          </p>
                          {exp.description && (
                            <p className="text-sm text-slate-500 mt-2">{exp.description}</p>
                          )}
                        </div>
                        <div className="flex gap-1">
                          <button onClick={() => openExperienceModal(exp)} className="p-1.5 text-slate-400 hover:text-indigo-600 transition-colors">
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button onClick={() => exp.id && handleDeleteExperience(exp.id)} className="p-1.5 text-slate-400 hover:text-red-600 transition-colors">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-slate-500">
                <Briefcase className="w-12 h-12 mx-auto mb-2 opacity-50" />
                <p>Aucune expérience professionnelle</p>
                <button onClick={() => openExperienceModal()} className="mt-2 text-indigo-600 hover:text-indigo-700 text-sm font-medium">
                  Ajouter votre première expérience
                </button>
              </div>
            )}
          </div>

          {/* Employee Skills */}
          {employeeData && employeeData.required_skills.length > 0 && (
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Compétences du poste</h2>
              <div className="space-y-3">
                {employeeData.required_skills.map((skill: any, idx: number) => (
                  <div key={idx} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700/50 rounded-lg">
                    <div>
                      <p className="font-medium text-slate-900 dark:text-white text-sm">{skill.skill_name}</p>
                      <p className="text-xs text-slate-500">{skill.skill_category}</p>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-bold ${skill.current_level >= skill.required_level ? "text-emerald-600" : "text-amber-600"}`}>
                        {skill.current_level}/{skill.required_level}
                      </p>
                      <p className="text-xs text-slate-500">Niveau requis</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          {/* Contact Information */}
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Informations de contact</h2>
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <Mail className="w-5 h-5 text-slate-400" />
                {isEditing ? (
                  <input
                    type="email"
                    value={userData?.email || ""}
                    onChange={(e) => setUserData(userData ? {...userData, email: e.target.value} : null)}
                    className="flex-1 px-2 py-1 bg-slate-50 border border-slate-200 rounded text-sm"
                  />
                ) : (
                  <span className="text-sm text-slate-600 dark:text-slate-300">{userData?.email}</span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <Phone className="w-5 h-5 text-slate-400" />
                {isEditing ? (
                  <input
                    type="text"
                    value={profile.phone || ""}
                    onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                    className="flex-1 px-2 py-1 bg-slate-50 border border-slate-200 rounded text-sm"
                    placeholder="Numéro de téléphone"
                  />
                ) : (
                  <span className="text-sm text-slate-600 dark:text-slate-300">{profile.phone || "Non défini"}</span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <Globe className="w-5 h-5 text-slate-400" />
                {isEditing ? (
                  <input
                    type="text"
                    value={profile.website || ""}
                    onChange={(e) => setProfile({ ...profile, website: e.target.value })}
                    className="flex-1 px-2 py-1 bg-slate-50 border border-slate-200 rounded text-sm"
                    placeholder="Site web"
                  />
                ) : (
                  <span className="text-sm text-indigo-600">{profile.website || "Non défini"}</span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <MapPin className="w-5 h-5 text-slate-400" />
                {isEditing ? (
                  <input
                    type="text"
                    value={profile.location || ""}
                    onChange={(e) => setProfile({ ...profile, location: e.target.value })}
                    className="flex-1 px-2 py-1 bg-slate-50 border border-slate-200 rounded text-sm"
                    placeholder="Localisation"
                  />
                ) : (
                  <span className="text-sm text-slate-600 dark:text-slate-300">{profile.location || "Non défini"}</span>
                )}
              </div>
            </div>
            {isEditing && (
              <button onClick={handleSave} disabled={saving} className="w-full mt-6 inline-flex items-center justify-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 text-sm font-medium disabled:opacity-50">
                <Save className="w-4 h-4" />
                {saving ? "Enregistrement..." : "Enregistrer"}
              </button>
            )}
          </div>

          {/* Notifications */}
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Notifications</h2>
            <div className="space-y-3">
              {[
                { key: "email_notifications", label: "Notifications par email" },
                { key: "new_requests", label: "Nouvelles demandes" },
                { key: "progress_updates", label: "Mises à jour de progression" },
                { key: "marketing", label: "Offres et actualités" }
              ].map((item) => (
                <div key={item.key} className="flex items-center justify-between">
                  <span className="text-sm text-slate-700 dark:text-slate-300">{item.label}</span>
                  <div
                    className={`w-11 h-6 rounded-full p-1 cursor-pointer transition-colors ${notificationSettings[item.key as keyof NotificationSettings] ? 'bg-indigo-600' : 'bg-slate-300'}`}
                    onClick={() => toggleNotification(item.key as keyof NotificationSettings)}
                  >
                    <div className={`w-4 h-4 bg-white rounded-full transition-transform ${notificationSettings[item.key as keyof NotificationSettings] ? 'translate-x-5' : ''}`} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Security */}
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Sécurité</h2>
            <div className="space-y-3">
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Nouveau mot de passe"
                  className="w-full px-4 py-2 pr-10 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm"
                />
                <button onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <button className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-sm font-medium hover:bg-slate-200">
                <Shield className="w-4 h-4" />
                Changer le mot de passe
              </button>
            </div>
          </div>
        </div>

        
      </div>

      {/* ============== EXPERIENCE MODAL ============== */}
      {showExperienceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-700">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                {editingExperience ? "Modifier l'expérience" : "Ajouter une expérience"}
              </h3>
              <button onClick={() => setShowExperienceModal(false)} className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Titre du poste *</label>
                <input
                  type="text"
                  value={experienceForm.title}
                  onChange={(e) => setExperienceForm({ ...experienceForm, title: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm"
                  placeholder="Ex: Développeur Full Stack"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Entreprise *</label>
                <input
                  type="text"
                  value={experienceForm.company}
                  onChange={(e) => setExperienceForm({ ...experienceForm, company: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm"
                  placeholder="Ex: Google"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Date de début *</label>
                  <input
                    type="date"
                    value={experienceForm.start_date}
                    onChange={(e) => setExperienceForm({ ...experienceForm, start_date: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Date de fin</label>
                  <input
                    type="date"
                    value={experienceForm.end_date}
                    onChange={(e) => setExperienceForm({ ...experienceForm, end_date: e.target.value })}
                    disabled={experienceForm.is_current}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm disabled:opacity-50"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="is_current"
                  checked={experienceForm.is_current}
                  onChange={(e) => setExperienceForm({ ...experienceForm, is_current: e.target.checked, end_date: e.target.checked ? "" : experienceForm.end_date })}
                  className="w-4 h-4 text-indigo-600 rounded border-slate-300"
                />
                <label htmlFor="is_current" className="text-sm text-slate-700 dark:text-slate-300">
                  Je travaille actuellement dans ce poste
                </label>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Description</label>
                <textarea
                  value={experienceForm.description}
                  onChange={(e) => setExperienceForm({ ...experienceForm, description: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm resize-none"
                  rows={3}
                  placeholder="Décrivez vos missions et responsabilités..."
                />
              </div>
            </div>
            <div className="flex gap-3 p-6 border-t border-slate-200 dark:border-slate-700">
              <button onClick={() => setShowExperienceModal(false)} className="flex-1 px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-sm font-medium hover:bg-slate-200">
                Annuler
              </button>
              <button onClick={handleSaveExperience} disabled={saving} className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50">
                {saving ? "Enregistrement..." : editingExperience ? "Mettre à jour" : "Ajouter"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
