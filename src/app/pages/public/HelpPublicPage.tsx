import { Link } from "react-router";
import { BookOpen, LifeBuoy, MessageCircle, ArrowRight, Search, Sparkles, Video, FileText, HelpCircle, ChevronRight, Zap } from "lucide-react";

const guides = [
  { icon: "🚀", title: "Premiers pas",        desc: "Créez votre compte, configurez votre entreprise et invitez vos collaborateurs." },
  { icon: "🎯", title: "Skill Gap — mode emploi", desc: "Définissez un référentiel de compétences et lancez votre première analyse d'écarts." },
  { icon: "📚", title: "Créer une formation",  desc: "Ajoutez vidéos, PDF et quiz pour construire un parcours d'apprentissage complet." },
  { icon: "📊", title: "Lire les analytics",   desc: "Interprétez les dashboards et exportez les KPIs pour vos comités de direction." },
];

const categories = [
  {
    icon: BookOpen,
    title: "Documentation",
    desc: "Guides complets par rôle : RH, employé, formateur, administrateur.",
    status: "soon",
    color: "text-indigo-600 dark:text-indigo-400",
    bg: "bg-indigo-50 dark:bg-indigo-900/20",
    border: "border-indigo-200 dark:border-indigo-800",
  },
  {
    icon: Video,
    title: "Tutoriels vidéo",
    desc: "Walkthroughs pas à pas pour chaque fonctionnalité clé de la plateforme.",
    status: "soon",
    color: "text-violet-600 dark:text-violet-400",
    bg: "bg-violet-50 dark:bg-violet-900/20",
    border: "border-violet-200 dark:border-violet-800",
  },
  {
    icon: LifeBuoy,
    title: "Support technique",
    desc: "Assistance pour les bugs, questions de configuration et problèmes d'accès.",
    status: "live",
    link: "/contact",
    color: "text-emerald-600 dark:text-emerald-400",
    bg: "bg-emerald-50 dark:bg-emerald-900/20",
    border: "border-emerald-200 dark:border-emerald-800",
  },
  {
    icon: FileText,
    title: "API & Intégrations",
    desc: "Documentation technique pour intégrer Skill4Nova à votre SIRH existant.",
    status: "soon",
    color: "text-amber-600 dark:text-amber-400",
    bg: "bg-amber-50 dark:bg-amber-900/20",
    border: "border-amber-200 dark:border-amber-800",
  },
  {
    icon: MessageCircle,
    title: "Communauté",
    desc: "Échanges entre administrateurs, partage de bonnes pratiques et retours produit.",
    status: "soon",
    color: "text-fuchsia-600 dark:text-fuchsia-400",
    bg: "bg-fuchsia-50 dark:bg-fuchsia-900/20",
    border: "border-fuchsia-200 dark:border-fuchsia-800",
  },
  {
    icon: HelpCircle,
    title: "FAQ",
    desc: "Réponses aux questions les plus fréquentes sur les offres, les données et l'utilisation.",
    status: "live",
    link: "/pricing",
    color: "text-sky-600 dark:text-sky-400",
    bg: "bg-sky-50 dark:bg-sky-900/20",
    border: "border-sky-200 dark:border-sky-800",
  },
];

export default function HelpPublicPage() {
  return (
    <div className="overflow-hidden">

      {/* ── HERO ── */}
      <section className="relative">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_60%_40%_at_50%_0%,rgba(99,102,241,0.10),transparent)]" />
        <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-16 pb-12 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 text-xs font-semibold mb-6 border border-indigo-200 dark:border-indigo-800">
            <Sparkles className="w-3.5 h-3.5" /> Centre d'aide
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-slate-900 dark:text-white mb-5">
            Comment pouvons-nous{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-violet-600">vous aider ?</span>
          </h1>
          <p className="text-lg text-slate-600 dark:text-slate-400 max-w-xl mx-auto mb-8">
            Documentation, tutoriels et support pour tirer le meilleur de Skill4Nova.
          </p>
          {/* Search bar (cosmetic for now) */}
          <div className="relative max-w-lg mx-auto">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              type="search"
              placeholder="Rechercher dans la documentation…"
              className="w-full pl-12 pr-4 py-3.5 rounded-2xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm text-sm"
            />
          </div>
        </div>
      </section>

      {/* ── QUICK GUIDES ── */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 pb-12">
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-bold text-slate-900 dark:text-white text-lg">Guides rapides</h2>
          <span className="text-xs text-slate-400 italic">Bientôt disponibles</span>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {guides.map((g, i) => (
            <div key={i} className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 opacity-70 hover:opacity-80 transition-all cursor-default">
              <div className="text-3xl mb-3">{g.icon}</div>
              <h3 className="font-semibold text-slate-900 dark:text-white text-sm mb-1.5">{g.title}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{g.desc}</p>
              <div className="mt-3 inline-flex items-center gap-1 text-xs text-slate-400">
                <Zap className="w-3 h-3" /> Bientôt en ligne
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── CATEGORIES ── */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 pb-16">
        <h2 className="font-bold text-slate-900 dark:text-white text-lg mb-6">Toutes les ressources</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {categories.map((c, i) => (
            <div key={i} className={`rounded-2xl border ${c.border} ${c.bg} p-6 ${c.link ? "hover:shadow-md hover:-translate-y-0.5 transition-all" : "opacity-80"}`}>
              <div className={`w-11 h-11 rounded-xl bg-white dark:bg-slate-900/40 flex items-center justify-center mb-4 shadow-sm`}>
                <c.icon className={`w-6 h-6 ${c.color}`} />
              </div>
              <div className="flex items-start justify-between gap-2 mb-2">
                <h3 className="font-bold text-slate-900 dark:text-white">{c.title}</h3>
                {c.status === "live" ? (
                  <span className="text-[10px] px-2 py-0.5 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 rounded-full font-semibold border border-emerald-200 dark:border-emerald-800 flex-shrink-0">En ligne</span>
                ) : (
                  <span className="text-[10px] px-2 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-500 rounded-full font-semibold flex-shrink-0">Bientôt</span>
                )}
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-4">{c.desc}</p>
              {c.link ? (
                <Link to={c.link} className={`inline-flex items-center gap-1 text-sm font-semibold ${c.color} hover:gap-2 transition-all`}>
                  Accéder <ChevronRight className="w-4 h-4" />
                </Link>
              ) : (
                <span className="text-xs text-slate-400 italic">Disponible prochainement</span>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* ── CONTACT BAND ── */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 pb-20">
        <div className="rounded-3xl bg-gradient-to-r from-slate-900 to-indigo-950 p-8 md:p-10 flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_50%,rgba(99,102,241,0.2),transparent_60%)]" />
          <div className="relative">
            <h2 className="text-xl font-bold text-white mb-2">Vous n'avez pas trouvé votre réponse ?</h2>
            <p className="text-slate-400 text-sm">Notre équipe répond sous 48h ouvrées. N'hésitez pas à nous écrire.</p>
          </div>
          <div className="relative flex flex-col sm:flex-row gap-3 flex-shrink-0">
            <Link to="/contact" className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-semibold bg-white text-indigo-700 hover:bg-indigo-50 transition-all text-sm">
              Contacter le support <ArrowRight className="w-4 h-4" />
            </Link>
            <Link to="/login" className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-semibold border border-white/30 text-white hover:bg-white/10 transition-all text-sm">
              Accès démo
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}