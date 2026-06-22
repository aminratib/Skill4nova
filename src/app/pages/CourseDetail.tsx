import { Link, useParams } from "react-router";
import {
  Play,
  Clock,
  Users,
  Star,
  BookOpen,
  CheckCircle,
  Award,
  FileText,
  Video,
  Download,
  ArrowLeft,
} from "lucide-react";

export default function CourseDetail() {
  const { id } = useParams();

  // Mock data
  const course = {
    id: parseInt(id || "1"),
    title: "React Advanced Patterns",
    subtitle: "Maîtrisez les design patterns avancés de React",
    instructor: {
      name: "Sophie Martin",
      title: "Senior React Developer",
      avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&h=100&fit=crop",
      bio: "Développeuse React depuis 8 ans, formatrice passionnée",
    },
    image: "https://images.unsplash.com/photo-1633356122544-f134324a6cee?w=1200&h=600&fit=crop",
    rating: 4.9,
    reviews: 248,
    students: 1842,
    duration: "8h 30min",
    level: "Avancé",
    category: "Frontend",
    price: "Inclus",
    skills: ["React", "TypeScript", "Architecture", "Performance"],
    description:
      "Ce cours approfondi vous permettra de maîtriser les design patterns avancés de React. Vous apprendrez à structurer vos applications de manière scalable, à optimiser les performances et à implémenter des solutions élégantes aux problèmes complexes.",
    whatYouLearn: [
      "Comprendre et implémenter les patterns avancés (HOC, Render Props, Compound Components)",
      "Optimiser les performances avec React.memo, useMemo et useCallback",
      "Créer des hooks personnalisés réutilisables",
      "Gérer l'état avec Context API et reducers",
      "Implémenter le code splitting et le lazy loading",
      "Tester vos composants avec Jest et React Testing Library",
    ],
    requirements: [
      "Bonnes connaissances de React et des hooks",
      "Bases de TypeScript",
      "Compréhension de JavaScript ES6+",
    ],
    modules: [
      {
        title: "Introduction aux Design Patterns",
        lessons: [
          { title: "Présentation du cours", duration: "5:30", type: "video", completed: true },
          { title: "Setup de l'environnement", duration: "8:15", type: "video", completed: true },
          { title: "Architecture d'une app React", duration: "12:45", type: "video", completed: false },
          { title: "Quiz: Concepts de base", duration: "5:00", type: "quiz", completed: false },
        ],
      },
      {
        title: "Higher Order Components (HOC)",
        lessons: [
          { title: "Qu'est-ce qu'un HOC ?", duration: "10:20", type: "video", completed: false },
          { title: "Créer un HOC", duration: "15:30", type: "video", completed: false },
          { title: "Composition de HOCs", duration: "12:00", type: "video", completed: false },
          { title: "Exercice pratique", duration: "20:00", type: "exercise", completed: false },
        ],
      },
      {
        title: "Render Props Pattern",
        lessons: [
          { title: "Introduction aux Render Props", duration: "8:45", type: "video", completed: false },
          { title: "Cas d'usage pratiques", duration: "14:20", type: "video", completed: false },
          { title: "Render Props vs HOC", duration: "10:00", type: "video", completed: false },
          { title: "Mini-projet", duration: "30:00", type: "project", completed: false },
        ],
      },
      {
        title: "Compound Components",
        lessons: [
          { title: "Le pattern Compound Components", duration: "11:30", type: "video", completed: false },
          { title: "Context API et Compound", duration: "16:45", type: "video", completed: false },
          { title: "Créer une librairie de composants", duration: "25:00", type: "video", completed: false },
        ],
      },
      {
        title: "Optimisation des Performances",
        lessons: [
          { title: "React.memo et useMemo", duration: "13:20", type: "video", completed: false },
          { title: "useCallback en profondeur", duration: "11:15", type: "video", completed: false },
          { title: "Profiling et debugging", duration: "18:30", type: "video", completed: false },
          { title: "Code splitting", duration: "14:00", type: "video", completed: false },
        ],
      },
    ],
  };

  const completedLessons = course.modules.reduce(
    (acc, module) => acc + module.lessons.filter((l) => l.completed).length,
    0
  );
  const totalLessons = course.modules.reduce((acc, module) => acc + module.lessons.length, 0);
  const progressPercentage = Math.round((completedLessons / totalLessons) * 100);

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "video":
        return <Video className="w-4 h-4" />;
      case "quiz":
        return <FileText className="w-4 h-4" />;
      case "exercise":
      case "project":
        return <Award className="w-4 h-4" />;
      default:
        return <BookOpen className="w-4 h-4" />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      {/* Hero Section */}
      <div className="bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <Link
            to="/employee"
            className="inline-flex items-center gap-2 text-white/80 hover:text-white mb-6 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Retour aux formations
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2">
              <div className="flex flex-wrap gap-2 mb-4">
                <span className="px-3 py-1 bg-white/20 backdrop-blur-sm rounded-full text-sm">
                  {course.category}
                </span>
                <span className="px-3 py-1 bg-white/20 backdrop-blur-sm rounded-full text-sm">
                  {course.level}
                </span>
              </div>
              <h1 className="text-4xl font-bold mb-4">{course.title}</h1>
              <p className="text-xl text-white/90 mb-6">{course.subtitle}</p>

              <div className="flex flex-wrap items-center gap-6 text-sm">
                <div className="flex items-center gap-2">
                  <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
                  <span className="font-semibold">{course.rating}</span>
                  <span className="text-white/80">({course.reviews} avis)</span>
                </div>
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5" />
                  <span>{course.students.toLocaleString()} étudiants</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-5 h-5" />
                  <span>{course.duration}</span>
                </div>
              </div>

              <div className="flex items-center gap-4 mt-8">
                <img
                  src={course.instructor.avatar}
                  alt={course.instructor.name}
                  className="w-12 h-12 rounded-full border-2 border-white/50"
                />
                <div>
                  <p className="font-medium">Par {course.instructor.name}</p>
                  <p className="text-sm text-white/80">{course.instructor.title}</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-1">
              <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl overflow-hidden border border-slate-200/80 dark:border-slate-600">
                <img
                  src={course.image}
                  alt={course.title}
                  className="w-full h-48 object-cover"
                />
                <div className="p-6">
                  <div className="mb-4">
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-slate-600 dark:text-slate-400">Progression</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {progressPercentage}%
                      </span>
                    </div>
                    <div className="h-2 bg-slate-200 dark:bg-slate-600 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-600 dark:bg-indigo-500 rounded-full transition-all"
                        style={{ width: `${progressPercentage}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-500 mt-2">
                      {completedLessons}/{totalLessons} leçons complétées
                    </p>
                  </div>

                  <Link
                    to={`/course/${course.id}/player`}
                    className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 text-white py-3 rounded-lg font-medium hover:from-indigo-700 hover:to-violet-700 transition-all flex items-center justify-center gap-2 mb-3"
                  >
                    <Play className="w-5 h-5" />
                    {progressPercentage > 0 ? "Continuer" : "Commencer"}
                  </Link>

                  <button
                    type="button"
                    className="w-full bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 py-3 rounded-lg font-medium hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors flex items-center justify-center gap-2"
                  >
                    <Download className="w-5 h-5" />
                    Télécharger les ressources
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-8">
            {/* Description */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-4">
                À propos de ce cours
              </h2>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">{course.description}</p>
            </div>

            {/* What you'll learn */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-4">
                Ce que vous allez apprendre
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {course.whatYouLearn.map((item, index) => (
                  <div key={index} className="flex items-start gap-3">
                    <CheckCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-slate-700 dark:text-slate-300">{item}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Requirements */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-4">Prérequis</h2>
              <ul className="space-y-2">
                {course.requirements.map((req, index) => (
                  <li key={index} className="flex items-start gap-3 text-slate-700 dark:text-slate-300">
                    <span className="text-indigo-600 dark:text-indigo-400 mt-1">•</span>
                    <span className="text-sm">{req}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Instructor */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-4">
                Votre formateur
              </h2>
              <div className="flex items-start gap-4">
                <img
                  src={course.instructor.avatar}
                  alt={course.instructor.name}
                  className="w-20 h-20 rounded-full object-cover ring-2 ring-slate-200 dark:ring-slate-600"
                />
                <div className="flex-1">
                  <h3 className="font-semibold text-slate-900 dark:text-white text-lg">
                    {course.instructor.name}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mb-2">
                    {course.instructor.title}
                  </p>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{course.instructor.bio}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Sidebar - Course Content */}
          <div className="lg:col-span-1">
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 sticky top-6">
              <div className="p-6 border-b border-slate-200 dark:border-slate-600">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  Contenu du cours
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                  {course.modules.length} modules • {totalLessons} leçons
                </p>
              </div>
              <div className="max-h-[600px] overflow-y-auto">
                {course.modules.map((module, moduleIndex) => (
                  <div key={moduleIndex} className="border-b border-slate-200 dark:border-slate-600">
                    <div className="p-4 bg-slate-50 dark:bg-slate-700/40">
                      <h3 className="font-semibold text-slate-900 dark:text-white">
                        {moduleIndex + 1}. {module.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                        {module.lessons.length} leçons
                      </p>
                    </div>
                    <div className="divide-y divide-slate-200 dark:divide-slate-600">
                      {module.lessons.map((lesson, lessonIndex) => (
                        <Link
                          key={lessonIndex}
                          to={`/course/${course.id}/player`}
                          className="block p-4 hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-colors cursor-pointer"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 flex-1">
                              <div className="text-slate-400 dark:text-slate-500 mt-0.5">
                                {lesson.completed ? (
                                  <CheckCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                                ) : (
                                  getTypeIcon(lesson.type)
                                )}
                              </div>
                              <div className="flex-1">
                                <p
                                  className={`text-sm ${
                                    lesson.completed
                                      ? "text-slate-600 dark:text-slate-500 line-through"
                                      : "text-slate-900 dark:text-white"
                                  }`}
                                >
                                  {lesson.title}
                                </p>
                                <p className="text-xs text-slate-500 dark:text-slate-500 mt-1">
                                  {lesson.duration}
                                </p>
                              </div>
                            </div>
                            {!lesson.completed && (
                              <Play className="w-4 h-4 text-indigo-600 dark:text-indigo-400 flex-shrink-0" />
                            )}
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
