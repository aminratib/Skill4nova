import { useState } from "react";
import { CheckCircle, FileText } from "lucide-react";

type Question = {
  question: string;
  options: string[];
  correct: number;
};

type LessonQuiz = {
  title: string;
  questions?: Question[];
};

export default function CourseQuizPanel({
  lesson,
  onContinue,
}: {
  lesson: LessonQuiz;
  onContinue: () => void;
}) {
  const [selectedAnswers, setSelectedAnswers] = useState<number[]>([]);
  const [showResults, setShowResults] = useState(false);
  const questions = lesson.questions ?? [];

  return (
    <div className="bg-white dark:bg-slate-800 rounded-lg p-6 md:p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
      <div className="max-w-3xl mx-auto">
        <div className="mb-8 text-center">
          <div className="w-16 h-16 bg-indigo-100 dark:bg-indigo-900/40 rounded-full flex items-center justify-center mx-auto mb-4">
            <FileText className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
            Quiz : {lesson.title}
          </h2>
          <p className="text-slate-600 dark:text-slate-400">
            Testez vos connaissances sur les concepts vus dans ce module
          </p>
        </div>

        <div className="space-y-8">
          {questions.map((q, qIndex) => (
            <div
              key={qIndex}
              className="border border-slate-200 dark:border-slate-600 rounded-lg p-6 bg-slate-50/50 dark:bg-slate-900/30"
            >
              <h3 className="font-semibold text-slate-900 dark:text-white mb-4">
                Question {qIndex + 1} : {q.question}
              </h3>
              <div className="space-y-3">
                {q.options.map((option, oIndex) => {
                  const isSelected = selectedAnswers[qIndex] === oIndex;
                  const isCorrect = q.correct === oIndex;
                  const showAnswer = showResults && (isSelected || isCorrect);

                  return (
                    <button
                      key={oIndex}
                      type="button"
                      onClick={() => {
                        if (!showResults) {
                          const newAnswers = [...selectedAnswers];
                          newAnswers[qIndex] = oIndex;
                          setSelectedAnswers(newAnswers);
                        }
                      }}
                      className={`w-full text-left p-4 rounded-lg border-2 transition-all ${
                        showResults
                          ? isCorrect
                            ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20"
                            : isSelected
                              ? "border-red-500 bg-red-50 dark:bg-red-900/20"
                              : "border-slate-200 dark:border-slate-600"
                          : isSelected
                            ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-900/30"
                            : "border-slate-200 dark:border-slate-600 hover:border-slate-300 dark:hover:border-slate-500"
                      }`}
                      disabled={showResults}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-slate-900 dark:text-slate-100">{option}</span>
                        {showAnswer && (
                          <span>
                            {isCorrect ? (
                              <CheckCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              isSelected && <span className="text-red-600 dark:text-red-400 font-semibold">✗</span>
                            )}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-8 flex justify-center">
          {!showResults ? (
            <button
              type="button"
              onClick={() => setShowResults(true)}
              disabled={selectedAnswers.length !== questions.length}
              className="px-8 py-3 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-lg font-medium hover:from-indigo-700 hover:to-violet-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Valider mes réponses
            </button>
          ) : (
            <div className="text-center">
              <div className="mb-4">
                <p className="text-2xl font-bold text-slate-900 dark:text-white">
                  Score :{" "}
                  {
                    selectedAnswers.filter(
                      (answer, index) => answer === questions[index]?.correct
                    ).length
                  }
                  /{questions.length}
                </p>
              </div>
              <button
                type="button"
                onClick={onContinue}
                className="px-8 py-3 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-lg font-medium hover:from-indigo-700 hover:to-violet-700 transition-all"
              >
                Continuer
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
