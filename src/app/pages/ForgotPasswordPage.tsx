import { Link } from "react-router";
import { ArrowLeft, Mail } from "lucide-react";

export default function ForgotPasswordPage() {
  return (
    <div className="max-w-md mx-auto px-4 py-16 md:py-24">
      <Link
        to="/login"
        className="inline-flex items-center gap-2 text-sm text-indigo-600 dark:text-indigo-400 mb-8"
      >
        <ArrowLeft className="w-4 h-4" />
        Retour à la connexion
      </Link>
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Mot de passe oublié</h1>
        <p className="text-slate-600 dark:text-slate-400 text-sm mb-6">
          Saisissez votre email : nous vous enverrons un lien de réinitialisation (fonctionnalité de démo).
        </p>
        <div className="relative mb-6">
          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="email"
            className="w-full pl-10 pr-4 py-3 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
            placeholder="vous@entreprise.com"
          />
        </div>
        <button
          type="button"
          className="w-full py-3 rounded-xl font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700"
        >
          Envoyer le lien
        </button>
      </div>
    </div>
  );
}
