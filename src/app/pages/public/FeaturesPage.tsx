import { Link } from "react-router";
import { CheckCircle, ArrowRight, Target, GraduationCap, Users, BarChart3, Shield, Zap, Brain, Briefcase, Sparkles, ChevronRight } from "lucide-react";

const features = [
  {
    icon: Target,
    title: "Skill Gap Engine",
    subtitle: "Analyse automatique des écarts",
    desc: "Comparez en temps réel les compétences actuelles de chaque collaborateur avec les exigences de son poste cible. Priorisez les formations selon la criticité des écarts.",
    items: ["Référentiel métier configurable", "Niveaux de maîtrise sur 5 paliers", "Scoring de conformité par employé", "Alertes critiques automatiques"],
    color: "from-violet-500 to-indigo-600",
    bg: "bg-violet-50 dark:bg-violet-900/10",
    border: "border-violet-200 dark:border-violet-800",
    iconBg: "bg-violet-100 dark:bg-violet-900/40 text-violet-600 dark:text-violet-400",
    image: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=600&h=400&fit=crop",
  },
  {
    icon: GraduationCap,
    title: "LMS Intégré",
    subtitle: "Parcours d'apprentissage vivants",
    desc: "Créez et gérez des formations complètes avec vidéos, PDF, quiz et certifications. Chaque employé suit sa progression dans une interface claire et motivante.",
    items: ["Modules vidéo, PDF, liens", "Quiz et évaluations", "Suivi de progression par module", "Certification à la fin du parcours"],
    color: "from-indigo-500 to-cyan-500",
    bg: "bg-indigo-50 dark:bg-indigo-900/10",
    border: "border-indigo-200 dark:border-indigo-800",
    iconBg: "bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400",
    image: "https://images.unsplash.com/photo-1513258496099-48168024aec0?w=600&h=400&fit=crop",
  },
  {
    icon: Users,
    title: "Marketplace Formateurs",
    subtitle: "Mise en relation intelligente",
    desc: "Publiez vos besoins de formation et connectez-vous aux formateurs spécialisés. Gérez les demandes, négociez et suivez les interventions sans quitter la plateforme.",
    items: ["Publication des besoins RH", "Profils formateurs vérifiés", "Workflow de validation", "Suivi des interventions"],
    color: "from-fuchsia-500 to-violet-500",
    bg: "bg-fuchsia-50 dark:bg-fuchsia-900/10",
    border: "border-fuchsia-200 dark:border-fuchsia-800",
    iconBg: "bg-fuchsia-100 dark:bg-fuchsia-900/40 text-fuchsia-600 dark:text-fuchsia-400",
    image: "https://images.unsplash.com/photo-1556761175-4b46a572b786?w=600&h=400&fit=crop",
  },
  {
    icon: BarChart3,
    title: "Analytics RH",
    subtitle: "Pilotage basé sur les données",
    desc: "Tableaux de bord en temps réel pour les responsables RH. Visualisez les scores de conformité, les tendances de compétences, et exportez les KPIs pour vos comités.",
    items: ["Dashboards par rôle", "Graphes interactifs", "Exports CSV / rapports", "Suggestions de formations auto"],
    color: "from-emerald-500 to-teal-500",
    bg: "bg-emerald-50 dark:bg-emerald-900/10",
    border: "border-emerald-200 dark:border-emerald-800",
    iconBg: "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400",
    image: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=600&h=400&fit=crop",
  },
];

const extras = [
  { icon: Shield,   title: "Sécurité & RGPD",   text: "Données isolées par tenant, hébergement EU, contrôle d'accès granulaire." },
  { icon: Zap,      title: "API REST",           text: "Intégrez Skill4Nova dans votre SI RH existant via notre API documentée." },
  { icon: Brain,    title: "Rôles multiples",    text: "Interfaces dédiées pour RH, employé, formateur et administrateur." },
  { icon: Briefcase, title: "Multi-entreprises", text: "Gérez plusieurs entités ou filiales dans une seule plateforme unifiée." },
];

export default function FeaturesPage() {
  return (
    <div className="overflow-hidden">

      {/* ── HERO ── */}
      <section className="relative">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_60%_40%_at_50%_0%,rgba(99,102,241,0.10),transparent)]" />
        <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-16 pb-12 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 text-xs font-semibold mb-6 border border-indigo-200 dark:border-indigo-800">
            <Sparkles className="w-3.5 h-3.5" /> Fonctionnalités complètes
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-slate-900 dark:text-white mb-5 leading-tight">
            Une plateforme{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-violet-600">tout-en-un</span>{" "}
            pour votre politique RH
          </h1>
          <p className="text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
            Skill4Nova regroupe les briques essentielles d'un progiciel RH moderne centré sur
            la compétence et l'apprentissage continu.
          </p>
        </div>
      </section>

      {/* ── FEATURES ALTERNATING ── */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-16 space-y-20">
        {features.map((f, i) => (
          <div key={i} className={`grid lg:grid-cols-2 gap-12 items-center ${i % 2 === 1 ? "lg:grid-flow-dense" : ""}`}>
            {/* Text */}
            <div className={i % 2 === 1 ? "lg:col-start-2" : ""}>
              <div className={`inline-flex items-center gap-2 w-12 h-12 rounded-xl ${f.iconBg} mb-5`}>
                <f.icon className="w-6 h-6 m-auto" />
              </div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400 mb-2">{f.subtitle}</p>
              <h2 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-white mb-4">{f.title}</h2>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed mb-6">{f.desc}</p>
              <div className="space-y-2.5">
                {f.items.map((item, j) => (
                  <div key={j} className="flex items-center gap-2.5">
                    <CheckCircle className={`w-4 h-4 flex-shrink-0 text-transparent bg-clip-text`} style={{ color: i === 0 ? "#8b5cf6" : i === 1 ? "#6366f1" : i === 2 ? "#a855f7" : "#10b981" }} />
                    <span className="text-sm text-slate-700 dark:text-slate-300">{item}</span>
                  </div>
                ))}
              </div>
            </div>
            {/* Image */}
            <div className={`relative ${i % 2 === 1 ? "lg:col-start-1 lg:row-start-1" : ""}`}>
              <div className={`absolute -inset-3 bg-gradient-to-tr ${f.color} opacity-10 rounded-3xl blur-2xl`} />
              <div className="relative rounded-2xl overflow-hidden shadow-xl ring-1 ring-slate-200 dark:ring-slate-700">
                <img src={f.image} alt={f.title} className="w-full object-cover aspect-video" />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/40 via-transparent to-transparent" />
                <div className="absolute top-3 left-3">
                  <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-white bg-gradient-to-r ${f.color} shadow-lg`}>
                    <f.icon className="w-3 h-3" /> {f.title}
                  </span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </section>

      {/* ── EXTRAS GRID ── */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-16">
        <div className="rounded-3xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 p-8 md:p-10">
          <div className="text-center mb-10">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Et bien plus encore</h2>
            <p className="text-slate-600 dark:text-slate-400">Fonctionnalités transversales pour une adoption rapide et une gestion simplifiée.</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {extras.map((e, i) => (
              <div key={i} className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 hover:shadow-md transition-all hover:-translate-y-0.5">
                <div className="w-10 h-10 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 flex items-center justify-center text-indigo-600 dark:text-indigo-400 mb-3">
                  <e.icon className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-slate-900 dark:text-white text-sm mb-1.5">{e.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{e.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-20 text-center">
        <div className="relative rounded-3xl overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,rgba(255,255,255,0.12),transparent_60%)]" />
          <div className="relative py-14 px-8">
            <h2 className="text-2xl md:text-3xl font-bold text-white mb-4">Prêt à découvrir Skill4Nova ?</h2>
            <p className="text-indigo-100/90 text-lg max-w-xl mx-auto mb-8">Accédez à la démo complète et explorez chaque fonctionnalité sans limite.</p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link to="/login" className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-semibold bg-white text-indigo-700 hover:bg-indigo-50 shadow-lg transition-all hover:-translate-y-0.5">
                Accéder à la démo <ArrowRight className="w-4 h-4" />
              </Link>
              <Link to="/pricing" className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-semibold border-2 border-white/40 text-white hover:bg-white/10 transition-all">
                Voir les tarifs <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}