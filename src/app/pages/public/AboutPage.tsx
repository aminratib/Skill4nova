import { Users, Zap, Shield, Globe, ArrowRight, CheckCircle2, Sparkles } from "lucide-react";
import { Link } from "react-router";

const values = [
  {
    icon: Zap,
    title: "Clarté avant tout",
    text: "Chaque décision produit est guidée par une question : est-ce que cela aide vraiment les équipes RH à prendre de meilleures décisions ?",
    color: "text-amber-600 dark:text-amber-400",
    bg: "bg-amber-50 dark:bg-amber-900/20",
    border: "border-amber-200 dark:border-amber-800",
  },
  {
    icon: Shield,
    title: "Données maîtrisées",
    text: "Architecture multi-tenant : les données de chaque entreprise sont strictement isolées, hébergées en Europe, conformes RGPD.",
    color: "text-emerald-600 dark:text-emerald-400",
    bg: "bg-emerald-50 dark:bg-emerald-900/20",
    border: "border-emerald-200 dark:border-emerald-800",
  },
  {
    icon: Globe,
    title: "Évolutivité native",
    text: "API REST documentée, rôles granulaires, webhooks, et hébergement cloud compatible avec les exigences des grands comptes.",
    color: "text-indigo-600 dark:text-indigo-400",
    bg: "bg-indigo-50 dark:bg-indigo-900/20",
    border: "border-indigo-200 dark:border-indigo-800",
  },
  {
    icon: Users,
    title: "Centré sur l'humain",
    text: "Derrière chaque score de compétences, il y a un collaborateur. Nous concevons des expériences qui valorisent, pas qui stigmatisent.",
    color: "text-violet-600 dark:text-violet-400",
    bg: "bg-violet-50 dark:bg-violet-900/20",
    border: "border-violet-200 dark:border-violet-800",
  },
];

const team = [
  { name: "Expertise RH",       icon: "🧑‍💼", desc: "10+ ans en gestion des talents et GPEC" },
  { name: "Ingénierie produit",  icon: "⚙️",  desc: "Architecture cloud, API et performance" },
  { name: "Design UX",          icon: "🎨",  desc: "Interfaces accessibles et expériences fluides" },
];

const milestones = [
  { year: "2022", event: "Premiers travaux de recherche sur les outils GPEC" },
  { year: "2023", event: "Lancement de la version alpha avec 5 entreprises pilotes" },
  { year: "2024", event: "Déploiement de la marketplace formateurs et du LMS intégré" },
  { year: "2025", event: "Analytics avancés et moteur de suggestions de formation" },
];

export default function AboutPage() {
  return (
    <div className="overflow-hidden">

      {/* ── HERO ── */}
      <section className="relative">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_60%_40%_at_50%_0%,rgba(99,102,241,0.12),transparent)]" />
        <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-16 pb-12 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 text-xs font-semibold mb-6 border border-indigo-200 dark:border-indigo-800">
            <Sparkles className="w-3.5 h-3.5" /> Notre histoire
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-slate-900 dark:text-white mb-6 leading-tight">
            Aligner les compétences réelles{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-violet-600">
              sur les ambitions
            </span>
          </h1>
          <p className="text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto leading-relaxed">
            Skill4Nova est né d'un constat simple : les entreprises peinent à mesurer l'écart entre les
            compétences réelles de leurs équipes et les objectifs métiers — et à proposer des formations
            vraiment adaptées pour le combler.
          </p>
        </div>
      </section>

      {/* ── PHOTO + TEXT ── */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-16">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <div className="relative">
            <div className="absolute -inset-3 bg-gradient-to-tr from-indigo-500/10 to-violet-500/10 rounded-3xl blur-2xl" />
            <div className="relative rounded-2xl overflow-hidden shadow-xl ring-1 ring-slate-200 dark:ring-slate-700">
              <img src="https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=800&h=550&fit=crop"
                alt="Équipe collaborative" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900/50 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5">
                <div className="inline-flex items-center gap-2 bg-white/95 dark:bg-slate-800/95 backdrop-blur rounded-xl px-4 py-2.5 shadow-lg">
                  <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-sm font-semibold text-slate-800 dark:text-white">Équipe pluridisciplinaire</span>
                </div>
              </div>
            </div>
          </div>
          <div className="space-y-5">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Une vision produit ancrée dans la réalité RH</h2>
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
              Notre équipe combine expertise RH, ingénierie logicielle et design produit pour livrer
              une expérience unifiée — du référentiel de compétences au suivi des formations en ligne,
              en passant par la mise en relation avec des formateurs qualifiés.
            </p>
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
              Chaque fonctionnalité est pensée pour être opérationnelle dès le premier jour, sans
              nécessiter des mois de paramétrage. La plateforme s'adapte à votre réalité métier, pas
              l'inverse.
            </p>
            <div className="space-y-3 pt-2">
              {["Interface intuitive, adoption en quelques heures", "Données en temps réel, décisions éclairées", "Support dédié et onboarding accompagné"].map((f, i) => (
                <div key={i} className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500 flex-shrink-0" />
                  <span className="text-slate-700 dark:text-slate-300 text-sm">{f}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── VALUES ── */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-16">
        <div className="text-center mb-10">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-600 dark:text-indigo-400 mb-2">Nos valeurs</p>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Ce qui guide chaque décision</h2>
        </div>
        <div className="grid sm:grid-cols-2 gap-5">
          {values.map((v, i) => (
            <div key={i} className={`rounded-2xl border ${v.border} ${v.bg} p-6 hover:shadow-md transition-all`}>
              <div className={`w-10 h-10 rounded-xl bg-white dark:bg-slate-900/40 flex items-center justify-center mb-4 shadow-sm`}>
                <v.icon className={`w-5 h-5 ${v.color}`} />
              </div>
              <h3 className="font-bold text-slate-900 dark:text-white mb-2">{v.title}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{v.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── TEAM EXPERTISE ── */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-16">
        <div className="rounded-3xl bg-gradient-to-br from-slate-900 to-indigo-950 p-8 md:p-12 relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(99,102,241,0.2),transparent_60%)]" />
          <div className="relative grid md:grid-cols-3 gap-6">
            {team.map((t, i) => (
              <div key={i} className="bg-white/5 border border-white/10 rounded-2xl p-6 text-center hover:bg-white/8 transition-colors">
                <div className="text-4xl mb-4">{t.icon}</div>
                <h3 className="font-bold text-white mb-2">{t.name}</h3>
                <p className="text-sm text-slate-400 leading-relaxed">{t.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── TIMELINE ── */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 pb-16">
        <div className="text-center mb-10">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-600 dark:text-indigo-400 mb-2">Jalons</p>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Notre parcours</h2>
        </div>
        <div className="relative">
          <div className="absolute left-6 top-0 bottom-0 w-px bg-gradient-to-b from-indigo-500 via-violet-500 to-transparent" />
          <div className="space-y-6">
            {milestones.map((m, i) => (
              <div key={i} className="flex gap-5 pl-14 relative">
                <div className="absolute left-0 w-12 h-12 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/20 flex-shrink-0">
                  <span className="text-white text-[10px] font-bold">{m.year}</span>
                </div>
                <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 flex-1 hover:shadow-md transition-shadow">
                  <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400 mb-0.5">{m.year}</p>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{m.event}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-20">
        <div className="rounded-3xl border border-indigo-200 dark:border-indigo-800 bg-gradient-to-br from-indigo-50 to-violet-50 dark:from-indigo-900/20 dark:to-violet-900/20 p-8 md:p-12 text-center">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-3">Envie d'en savoir plus ?</h2>
          <p className="text-slate-600 dark:text-slate-400 mb-6 max-w-md mx-auto">Explorez la plateforme avec un compte démo ou contactez notre équipe pour une présentation sur mesure.</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link to="/login" className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 shadow-md shadow-indigo-500/20 transition-all">
              Voir la démo <ArrowRight className="w-4 h-4" />
            </Link>
            <Link to="/contact" className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 transition-colors">
              Nous contacter
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}