import { useState, useEffect } from "react";
import { useAuth } from "../../contexts/AuthContext";
import {
  Plus,
  Save,
  Upload,
  Link,
  FileText,
  Video,
  File,
  GripVertical,
  BookOpen,
  AlertCircle,
  Check,
  Users,
  Settings,
  ChevronRight,
  Play,
  Clock,
  Eye,
  Trash2,
  Edit3
} from "lucide-react";

const API_BASE_URL = "http://localhost:5000";

interface Training {
  id: number;
  title: string;
  description: string;
  objectives: string;
  level: "beginner" | "intermediate" | "advanced";
  type: "presentiel" | "distanciel" | "hybride";
  status: "created" | "in_progress" | "completed";
}

interface Module {
  id: number;
  training_id: number;
  title: string;
  description: string;
  order: number;
  resources: Resource[];
}

interface Resource {
  id: number;
  module_id: number;
  title: string;
  type: "video" | "pdf" | "quiz" | "link" | "document";
  url: string;
  duration: number;
  required: boolean;
}

export default function TrainingBuilderPage() {
  const { token } = useAuth();
  const [activeTab, setActiveTab] = useState("general");
  const [expandedModule, setExpandedModule] = useState<number | null>(null);
  const [training, setTraining] = useState<Training>({
    id: 0,
    title: "",
    description: "",
    objectives: "",
    level: "intermediate",
    type: "distanciel",
    status: "created"
  });
  const [modules, setModules] = useState<Module[]>([]);

  const addModule = () => {
    const newModule: Module = {
      id: Date.now(),
      training_id: training.id,
      title: "",
      description: "",
      order: modules.length,
      resources: []
    };
    setModules([...modules, newModule]);
    setExpandedModule(newModule.id);
  };

  const updateModule = (id: number, field: string, value: string) => {
    setModules(modules.map(m => m.id === id ? { ...m, [field]: value } : m));
  };

  const deleteModule = (id: number) => {
    setModules(modules.filter(m => m.id !== id));
  };

  const addResource = (moduleId: number, type: Resource["type"]) => {
    setModules(modules.map(m => {
      if (m.id === moduleId) {
        return {
          ...m,
          resources: [...m.resources, {
            id: Date.now(),
            module_id: moduleId,
            title: "",
            type,
            url: "",
            duration: 0,
            required: true
          }]
        };
      }
      return m;
    }));
  };

  const updateResource = (moduleId: number, resourceId: number, field: string, value: any) => {
    setModules(modules.map(m => {
      if (m.id === moduleId) {
        return {
          ...m,
          resources: m.resources.map(r => r.id === resourceId ? { ...r, [field]: value } : r)
        };
      }
      return m;
    }));
  };

  const deleteResource = (moduleId: number, resourceId: number) => {
    setModules(modules.map(m => {
      if (m.id === moduleId) {
        return {
          ...m,
          resources: m.resources.filter(r => r.id !== resourceId)
        };
      }
      return m;
    }));
  };

  const getResourceIcon = (type: Resource["type"]) => {
    switch (type) {
      case "video": return <Video className="w-4 h-4 text-red-500" />;
      case "pdf": return <File className="w-4 h-4 text-emerald-500" />;
      case "quiz": return <FileText className="w-4 h-4 text-amber-500" />;
      case "link": return <Link className="w-4 h-4 text-blue-500" />;
      case "document": return <FileText className="w-4 h-4 text-indigo-500" />;
    }
  };

  return (
    <div className="h-[calc(100vh-64px)] flex flex-col lg:flex-row">
      {/* Sidebar Navigation */}
      <div className="w-full lg:w-64 bg-white dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 p-4 flex flex-col gap-1">
        <h2 className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">Formation Builder</h2>
        
        <button
          onClick={() => setActiveTab("general")}
          className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm transition-colors ${
            activeTab === "general" 
              ? "bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400" 
              : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
          }`}
        >
          <BookOpen className="w-4 h-4" />
          Informations générales
        </button>
        <button
          onClick={() => setActiveTab("modules")}
          className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm transition-colors ${
            activeTab === "modules" 
              ? "bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400" 
              : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
          }`}
        >
          <FileText className="w-4 h-4" />
          Modules
          <span className="ml-auto px-2 py-0.5 bg-slate-100 dark:bg-slate-700 rounded-full text-xs">{modules.length}</span>
        </button>
        <button
          onClick={() => setActiveTab("learners")}
          className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm transition-colors ${
            activeTab === "learners" 
              ? "bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400" 
              : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
          }`}
        >
          <Users className="w-4 h-4" />
          Apprenants
        </button>
        <button
          onClick={() => setActiveTab("settings")}
          className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm transition-colors ${
            activeTab === "settings" 
              ? "bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400" 
              : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
          }`}
        >
          <Settings className="w-4 h-4" />
          Paramètres
        </button>

        <div className="mt-auto pt-4 border-t border-slate-200 dark:border-slate-700 space-y-3">
          <button className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 text-sm font-medium">
            <Eye className="w-4 h-4" />
            Aperçu
          </button>
          <button className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-lg hover:from-indigo-700 hover:to-violet-700 text-sm font-medium">
            <Play className="w-4 h-4" />
            Démarrer formation
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl lg:text-2xl font-bold text-slate-900 dark:text-white">Création de la formation</h1>
              <p className="text-slate-600 dark:text-slate-400 mt-1">Organisez le contenu pédagogique et les ressources</p>
            </div>
            <button className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 text-sm font-medium">
              <Save className="w-4 h-4" />
              Sauvegarder
            </button>
          </div>

          {/* General Tab */}
          {activeTab === "general" && (
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 space-y-5">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Informations générales</h2>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Titre de la formation</label>
                  <input
                    type="text"
                    value={training.title}
                    onChange={(e) => setTraining({ ...training, title: e.target.value })}
                    placeholder="Ex: Formation Cloud AWS Certified"
                    className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Description</label>
                  <textarea
                    value={training.description}
                    onChange={(e) => setTraining({ ...training, description: e.target.value })}
                    placeholder="Décrivez ce que les apprenants vont apprendre..."
                    rows={3}
                    className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Objectifs pédagogiques</label>
                  <textarea
                    value={training.objectives}
                    onChange={(e) => setTraining({ ...training, objectives: e.target.value })}
                    placeholder="Quelles compétences seront acquises à la fin de la formation ?"
                    rows={3}
                    className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Niveau</label>
                    <select
                      value={training.level}
                      onChange={(e) => setTraining({ ...training, level: e.target.value as any })}
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="beginner">Débutant</option>
                      <option value="intermediate">Intermédiaire</option>
                      <option value="advanced">Avancé</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Type de formation</label>
                    <select
                      value={training.type}
                      onChange={(e) => setTraining({ ...training, type: e.target.value as any })}
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="presentiel">Présentiel</option>
                      <option value="distanciel">Distanciel</option>
                      <option value="hybride">Hybride</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Modules Tab */}
          {activeTab === "modules" && (
            <div className="space-y-4">
              <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Modules de la formation</h2>
                  <button
                    onClick={addModule}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 rounded-lg text-sm font-medium hover:bg-indigo-100 dark:hover:bg-indigo-900/30"
                  >
                    <Plus className="w-4 h-4" />
                    Ajouter un module
                  </button>
                </div>

                {modules.length === 0 && (
                  <div className="py-12 text-center">
                    <BookOpen className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-4" />
                    <p className="text-slate-500 dark:text-slate-400">Aucun module créé. Commencez par ajouter votre premier module.</p>
                  </div>
                )}

                <div className="space-y-3">
                  {modules.map((module, index) => (
                    <div key={module.id} className="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
                      <div className="flex items-center gap-3 p-4 bg-slate-50 dark:bg-slate-700/30">
                        <GripVertical className="w-5 h-5 text-slate-400 cursor-grab" />
                        <span className="w-6 h-6 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-full flex items-center justify-center text-xs font-medium">{index + 1}</span>
                        <div className="flex-1">
                          <input
                            type="text"
                            value={module.title}
                            onChange={(e) => updateModule(module.id, "title", e.target.value)}
                            placeholder="Titre du module..."
                            className="w-full bg-transparent border-none text-slate-900 dark:text-white font-medium focus:outline-none"
                          />
                        </div>
                        <button
                          onClick={() => setExpandedModule(expandedModule === module.id ? null : module.id)}
                          className="p-2 hover:bg-slate-200 dark:hover:bg-slate-600 rounded-lg"
                        >
                          {expandedModule === module.id ? <ChevronRight className="w-5 h-5 text-slate-500 rotate-90" /> : <ChevronRight className="w-5 h-5 text-slate-500" />}
                        </button>
                        <button
                          onClick={() => deleteModule(module.id)}
                          className="p-2 hover:bg-red-100 dark:hover:bg-red-900/30 text-red-600 dark:text-red-400 rounded-lg"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>

                      {expandedModule === module.id && (
                        <div className="p-4 space-y-4 border-t border-slate-200 dark:border-slate-700">
                          <div>
                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Description du module</label>
                            <textarea
                              value={module.description}
                              onChange={(e) => updateModule(module.id, "description", e.target.value)}
                              placeholder="Décrivez ce module..."
                              rows={2}
                              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                            />
                          </div>

                          <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                            <div className="flex items-center justify-between mb-3">
                              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Ressources pédagogiques</p>
                              <div className="flex gap-2">
                                <button onClick={() => addResource(module.id, "video")} className="p-2 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/30" title="Ajouter vidéo">
                                  <Video className="w-4 h-4" />
                                </button>
                                <button onClick={() => addResource(module.id, "pdf")} className="p-2 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/30" title="Ajouter PDF">
                                  <File className="w-4 h-4" />
                                </button>
                                <button onClick={() => addResource(module.id, "quiz")} className="p-2 bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 rounded-lg hover:bg-amber-100 dark:hover:bg-amber-900/30" title="Ajouter Quiz">
                                  <FileText className="w-4 h-4" />
                                </button>
                                <button onClick={() => addResource(module.id, "link")} className="p-2 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/30" title="Ajouter lien">
                                  <Link className="w-4 h-4" />
                                </button>
                              </div>
                            </div>

                            <div className="space-y-2">
                              {module.resources.map((resource) => (
                                <div key={resource.id} className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-700/30 rounded-lg">
                                  {getResourceIcon(resource.type)}
                                  <input
                                    type="text"
                                    value={resource.title}
                                    onChange={(e) => updateResource(module.id, resource.id, "title", e.target.value)}
                                    placeholder="Titre de la ressource..."
                                    className="flex-1 bg-transparent border-none text-sm text-slate-900 dark:text-white focus:outline-none"
                                  />
                                  <input
                                    type="text"
                                    value={resource.url}
                                    onChange={(e) => updateResource(module.id, resource.id, "url", e.target.value)}
                                    placeholder="URL..."
                                    className="w-48 bg-slate-100 dark:bg-slate-600 px-3 py-1.5 rounded text-sm text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                  />
                                  <button onClick={() => deleteResource(module.id, resource.id)} className="p-1 hover:bg-red-100 dark:hover:bg-red-900/30 text-red-600 dark:text-red-400 rounded">
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Learners Tab */}
          {activeTab === "learners" && (
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Apprenants assignés</h2>
              <p className="text-slate-600 dark:text-slate-400 mb-6">Ces employés seront automatiquement assignés à la formation lors du démarrage.</p>
              
              <div className="space-y-2">
                {["Ahmed Benali", "Sara El Amrani", "Youssef Chahid"].map((name, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-700/30 rounded-lg">
                    <div className="w-9 h-9 bg-gradient-to-br from-indigo-500 to-violet-500 rounded-full flex items-center justify-center text-white font-medium text-sm">
                      {name.split(' ').map(n => n[0]).join('')}
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-slate-900 dark:text-white">{name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">TechCorp Maroc</p>
                    </div>
                    <Check className="w-5 h-5 text-emerald-500" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Settings Tab */}
          {activeTab === "settings" && (
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Paramètres de la formation</h2>
              <div className="space-y-4">
                <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-amber-800 dark:text-amber-300">Information</p>
                    <p className="text-sm text-amber-700 dark:text-amber-400 mt-1">Lorsque vous cliquerez sur "Démarrer formation", les apprenants recevront une notification et pourront accéder au contenu.</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}