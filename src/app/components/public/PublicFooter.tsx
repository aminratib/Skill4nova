import { Link } from "react-router";
import { Mail, MapPin, Linkedin, Twitter } from "lucide-react";

export default function PublicFooter() {
  return (
    <footer className="border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/80 mt-auto">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-10">
        <div className="md:col-span-2">
          <h3 className="font-semibold text-slate-900 dark:text-white text-lg mb-2">Skill4Nova</h3>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md leading-relaxed">
            Plateforme RH intelligente : compétences, écarts, formations et marketplace formateurs —
            pour accélérer le développement des talents en entreprise.
          </p>
          <div className="flex gap-3 mt-4">
            <a
              href="https://linkedin.com"
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"
              aria-label="LinkedIn"
            >
              <Linkedin className="w-5 h-5" />
            </a>
            <a
              href="https://twitter.com"
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"
              aria-label="Twitter"
            >
              <Twitter className="w-5 h-5" />
            </a>
          </div>
        </div>
        <div>
          <h4 className="font-semibold text-slate-900 dark:text-white mb-3 text-sm uppercase tracking-wide">
            Produit
          </h4>
          <ul className="space-y-2 text-sm">
            <li>
              <Link to="/features" className="text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400">
                Fonctionnalités
              </Link>
            </li>
            <li>
              <Link to="/pricing" className="text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400">
                Tarifs
              </Link>
            </li>
            <li>
              <Link to="/help" className="text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400">
                Centre d’aide
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h4 className="font-semibold text-slate-900 dark:text-white mb-3 text-sm uppercase tracking-wide">
            Contact
          </h4>
          <ul className="space-y-3 text-sm text-slate-600 dark:text-slate-400">
            <li className="flex items-start gap-2">
              <Mail className="w-4 h-4 mt-0.5 shrink-0 text-indigo-500" />
              <a href="mailto:contact@skill4nova.app" className="hover:text-indigo-600 dark:hover:text-indigo-400">
                contact@skill4nova.app
              </a>
            </li>
            <li className="flex items-start gap-2">
              <MapPin className="w-4 h-4 mt-0.5 shrink-0 text-indigo-500" />
              <span>France — SaaS multi-tenant</span>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-200 dark:border-slate-800 py-6 text-center text-xs text-slate-500 dark:text-slate-500">
        © {new Date().getFullYear()} Skill4Nova. Tous droits réservés.
      </div>
    </footer>
  );
}
