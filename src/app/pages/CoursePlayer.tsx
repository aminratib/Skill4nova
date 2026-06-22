import { Link, useParams } from "react-router";
import { useState } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  FileText,
  Download,
  BookOpen,
  Video,
  Award,
  Play,
  Pause,
  Volume2,
  Maximize,
  Settings,
} from "lucide-react";
import CourseQuizPanel from "../components/course/CourseQuizPanel";

export default function CoursePlayer() {
  const { id } = useParams();
  const [currentLessonIndex, setCurrentLessonIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showNotes, setShowNotes] = useState(false);

  const course = {
    id: parseInt(id || "1"),
    title: "React Advanced Patterns",
    modules: [
      {
        title: "Introduction aux Design Patterns",
        lessons: [
          {
            title: "Présentation du cours",
            duration: "5:30",
            type: "video",
            completed: true,
            thumbnail: "https://images.unsplash.com/photo-1633356122544-f134324a6cee?w=800&h=450&fit=crop",
            description:
              "Dans cette leçon, nous allons découvrir les différents design patterns que nous allons étudier tout au long de ce cours.",
            resources: [
              { name: "Slides de présentation.pdf", size: "2.4 MB" },
              { name: "Code de démarrage.zip", size: "145 KB" },
            ],
          },
          {
            title: "Setup de l'environnement",
            duration: "8:15",
            type: "video",
            completed: true,
            thumbnail: "https://images.unsplash.com/photo-1633356122102-3fe601e05bd2?w=800&h=450&fit=crop",
            description: "Configurons ensemble l'environnement de développement pour le cours.",
            resources: [{ name: "Configuration VSCode.pdf", size: "1.8 MB" }],
          },
          {
            title: "Architecture d'une app React",
            duration: "12:45",
            type: "video",
            completed: false,
            thumbnail: "https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=800&h=450&fit=crop",
            description: "Découvrez les principes d'architecture d'une application React moderne.",
            resources: [{ name: "Schémas d'architecture.pdf", size: "3.2 MB" }],
          },
          {
            title: "Quiz: Concepts de base",
            duration: "5:00",
            type: "quiz",
            completed: false,
            questions: [
              {
                question: "Quel est le principal avantage des design patterns ?",
                options: [
                  "Ils rendent le code plus rapide",
                  "Ils offrent des solutions éprouvées aux problèmes courants",
                  "Ils réduisent la taille du bundle",
                  "Ils améliorent le SEO",
                ],
                correct: 1,
              },
              {
                question: "Qu'est-ce qu'un Higher Order Component (HOC) ?",
                options: [
                  "Un composant qui utilise des hooks",
                  "Une fonction qui prend un composant et retourne un nouveau composant",
                  "Un composant avec beaucoup de props",
                  "Un composant qui gère l'état global",
                ],
                correct: 1,
              },
            ],
          },
        ],
      },
      {
        title: "Higher Order Components (HOC)",
        lessons: [
          {
            title: "Qu'est-ce qu'un HOC ?",
            duration: "10:20",
            type: "video",
            completed: false,
            thumbnail: "https://images.unsplash.com/photo-1516116216624-53e697fedbea?w=800&h=450&fit=crop",
            description: "Introduction complète aux Higher Order Components.",
            resources: [],
          },
        ],
      },
    ],
  };

  const allLessons = course.modules.flatMap((module, moduleIndex) =>
    module.lessons.map((lesson, lessonIndex) => ({
      ...lesson,
      moduleTitle: module.title,
      moduleIndex,
      lessonIndex,
    }))
  );

  const currentLesson = allLessons[currentLessonIndex];
  const isFirstLesson = currentLessonIndex === 0;
  const isLastLesson = currentLessonIndex === allLessons.length - 1;

  const goToNextLesson = () => {
    if (!isLastLesson) {
      setCurrentLessonIndex(currentLessonIndex + 1);
      setIsPlaying(false);
    }
  };

  const goToPreviousLesson = () => {
    if (!isFirstLesson) {
      setCurrentLessonIndex(currentLessonIndex - 1);
      setIsPlaying(false);
    }
  };

  const markAsComplete = () => {
    goToNextLesson();
  };

  const renderVideoPlayer = () => {
    if (currentLesson.type !== "video" || !("thumbnail" in currentLesson)) return null;
    return (
      <div className="relative bg-black rounded-lg overflow-hidden group border border-slate-800">
        <img
          src={currentLesson.thumbnail}
          alt={currentLesson.title}
          className="w-full aspect-video object-cover"
        />
        <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
          <button
            type="button"
            onClick={() => setIsPlaying(!isPlaying)}
            className="w-20 h-20 bg-white/90 dark:bg-slate-200 rounded-full flex items-center justify-center hover:bg-white transition-all group-hover:scale-110"
          >
            {isPlaying ? (
              <Pause className="w-10 h-10 text-slate-900" />
            ) : (
              <Play className="w-10 h-10 text-slate-900 ml-1" />
            )}
          </button>
        </div>
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4 opacity-0 group-hover:opacity-100 transition-opacity">
          <div className="flex items-center gap-4">
            <button type="button" className="text-white hover:text-indigo-400">
              {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
            </button>
            <div className="flex-1 h-1 bg-white/30 rounded-full">
              <div className="h-full w-1/3 bg-indigo-500 rounded-full" />
            </div>
            <span className="text-white text-sm">2:45 / 5:30</span>
            <button type="button" className="text-white hover:text-indigo-400">
              <Volume2 className="w-5 h-5" />
            </button>
            <button type="button" className="text-white hover:text-indigo-400">
              <Settings className="w-5 h-5" />
            </button>
            <button type="button" className="text-white hover:text-indigo-400">
              <Maximize className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      <div className="bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
        <div className="px-4 sm:px-6 py-4">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <Link
              to={`/course/${id}`}
              className="flex items-center gap-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors min-w-0"
            >
              <ArrowLeft className="w-5 h-5 shrink-0" />
              <span className="truncate">{course.title}</span>
            </Link>
            <div className="flex items-center gap-4">
              <div className="text-sm text-slate-600 dark:text-slate-400">
                Leçon {currentLessonIndex + 1} sur {allLessons.length}
              </div>
              <div className="w-40 sm:w-48 h-2 bg-slate-200 dark:bg-slate-600 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-600 dark:bg-indigo-500 transition-all"
                  style={{
                    width: `${((currentLessonIndex + 1) / allLessons.length) * 100}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row">
        <div className="flex-1 p-4 sm:p-6">
          <div className="max-w-5xl mx-auto space-y-6">
            <div>
              {currentLesson.type === "video"
                ? renderVideoPlayer()
                : currentLesson.type === "quiz" && (
                    <CourseQuizPanel lesson={currentLesson} onContinue={markAsComplete} />
                  )}
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 p-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-2 flex-wrap">
                    <span className="px-2 py-1 bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 text-xs rounded-full">
                      {currentLesson.moduleTitle}
                    </span>
                    {currentLesson.completed && (
                      <CheckCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    )}
                  </div>
                  <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
                    {currentLesson.title}
                  </h1>
                  {"description" in currentLesson && currentLesson.description && (
                    <p className="text-slate-600 dark:text-slate-400">{currentLesson.description}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pt-6 border-t border-slate-200 dark:border-slate-600 gap-4 flex-wrap">
                <button
                  type="button"
                  onClick={goToPreviousLesson}
                  disabled={isFirstLesson}
                  className="flex items-center gap-2 px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-5 h-5" />
                  Précédent
                </button>

                {!currentLesson.completed && currentLesson.type === "video" && (
                  <button
                    type="button"
                    onClick={markAsComplete}
                    className="px-6 py-2 bg-emerald-600 dark:bg-emerald-500 text-white rounded-lg hover:bg-emerald-700 dark:hover:bg-emerald-600 transition-colors flex items-center gap-2"
                  >
                    <CheckCircle className="w-5 h-5" />
                    Marquer comme complété
                  </button>
                )}

                <button
                  type="button"
                  onClick={goToNextLesson}
                  disabled={isLastLesson}
                  className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-lg hover:from-indigo-700 hover:to-violet-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Suivant
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>

            {"resources" in currentLesson &&
              currentLesson.resources &&
              currentLesson.resources.length > 0 && (
                <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                  <h3 className="font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                    <Download className="w-5 h-5" />
                    Ressources de la leçon
                  </h3>
                  <div className="space-y-2">
                    {currentLesson.resources.map((resource, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700/50 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors border border-transparent dark:border-slate-600"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <FileText className="w-5 h-5 text-slate-400 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                              {resource.name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">{resource.size}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 shrink-0"
                          title="Télécharger"
                        >
                          <Download className="w-5 h-5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 p-6">
              <button
                type="button"
                onClick={() => setShowNotes(!showNotes)}
                className="w-full flex items-center justify-between mb-4 text-left"
              >
                <h3 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <BookOpen className="w-5 h-5" />
                  Mes notes
                </h3>
                <ChevronRight
                  className={`w-5 h-5 text-slate-400 transition-transform ${showNotes ? "rotate-90" : ""}`}
                />
              </button>
              {showNotes && (
                <textarea
                  placeholder="Prenez des notes pendant le cours..."
                  className="w-full h-32 p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 resize-none"
                />
              )}
            </div>
          </div>
        </div>

        <div className="w-full lg:w-80 bg-white dark:bg-slate-800 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-700 lg:max-h-[calc(100vh-4rem)] lg:overflow-y-auto">
          <div className="p-4 border-b border-slate-200 dark:border-slate-700 lg:sticky lg:top-0 bg-white dark:bg-slate-800 z-10">
            <h3 className="font-semibold text-slate-900 dark:text-white">Contenu du cours</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              {allLessons.filter((l) => l.completed).length}/{allLessons.length} leçons complétées
            </p>
          </div>
          <div>
            {allLessons.map((lesson, index) => {
              const Icon =
                lesson.type === "video" ? Video : lesson.type === "quiz" ? FileText : Award;
              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => setCurrentLessonIndex(index)}
                  className={`w-full text-left p-4 border-b border-slate-200 dark:border-slate-700 transition-colors ${
                    index === currentLessonIndex
                      ? "bg-indigo-50 dark:bg-indigo-950/40"
                      : "hover:bg-slate-50 dark:hover:bg-slate-700/50"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5">
                      {lesson.completed ? (
                        <CheckCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Icon className="w-5 h-5 text-slate-400 dark:text-slate-500" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-slate-500 dark:text-slate-400 mb-1 truncate">
                        {lesson.moduleTitle}
                      </p>
                      <p
                        className={`text-sm font-medium mb-1 ${
                          index === currentLessonIndex
                            ? "text-indigo-600 dark:text-indigo-400"
                            : "text-slate-900 dark:text-white"
                        }`}
                      >
                        {lesson.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-500">{lesson.duration}</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
