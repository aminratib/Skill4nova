import { Link } from "react-router";
import { Check, ArrowRight, Sparkles, Shield, Zap, Star, ChevronRight } from "lucide-react";

const plans = [
  {
    name: "Starter",
    tagline: "Idéal pour commencer",
    price: "Sur devis",
    desc: "PME — jusqu'à 50 collaborateurs",
    features: [
      "Skill gap analysis de base",
      "Catalogue de formations interne",
      "3 rôles (RH, employé, formateur)",
      "Export CSV",
      "Support email",
    ],
    cta: "Demander un devis",
    highlight: false,
    badge: null,
    gradient: "from-slate-100 to-slate-50 dark:from-slate-800 dark:to-slate-800/60",
    border: "border-slate-200 dark:border-slate-700",
  },
  {
    name: "Business",
    tagline: "La plus populaire",
    price: "Sur devis",
    desc: "Croissance — multi-sites",
    features: [
      "Tout ce qu'inclut Starter",
      "Marketplace formateurs complète",
      "Analytics avancés & dashboards",
      "API REST & intégrations SSO",
      "Rapports de conformité",
      "SLA 99,9% garanti",
    ],
    cta: "Démarrer avec Business",
    highlight: true,
    badge: "Recommandé",
    gradient: "from-indigo-600 to-violet-600",
    border: "border-transparent",
  },
  {
    name: "Enterprise",
    tagline: "Pour les grands groupes",
    price: "Sur devis",
    desc: "Grand compte & organisations multi-entités",
    features: [
      "Tout ce qu'inclut Business",
      "Instance cloud dédiée",
      "RGPD & hébergement EU",
      "Customer success manager",
      "Formation des administrateurs",
      "Personnalisation complète",
    ],
    cta: "Contacter les ventes",
    highlight: false,
    badge: null,
    gradient: "from-slate-900 to-indigo-950",
    border: "border-slate-800 dark:border-slate-600",
  },
];

const faq = [
  {
    q: "Combien de temps pour déployer la plateforme ?",
    a: "La plateforme est disponible en quelques heures. L'onboarding guidé permet une adoption rapide sans formation technique préalable.",
  },
  {
    q: "Peut-on intégrer Skill4Nova à notre SIRH existant ?",
    a: "Oui, via notre API REST documentée. Les plans Business et Enterprise incluent le support d'intégration et les webhooks.",
  },
  {
    q: "Les données sont-elles isolées entre entreprises ?",
    a: "Absolument. Notre architecture multi-tenant garantit une isolation stricte des données de chaque organisation.",
  },
  {
    q: "Peut-on commencer avec le plan Starter et évoluer ?",
    a: "Oui, la migration entre plans est transparente. Vos données sont conservées et les nouvelles fonctionnalités activées immédiatement.",
  },
];

export default function PricingPage() {
  return (
    <div className="overflow-hidden">

      {/* ── HERO ── */}
      <section className="relative">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_60%_40%_at_50%_0%,rgba(99,102,241,0.10),transparent)]" />
        <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-16 pb-12 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 text-xs font-semibold mb-6 border border-indigo-200 dark:border-indigo-800">
            <Sparkles className="w-3.5 h-3.5" /> Tarification transparente
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-slate-900 dark:text-white mb-5">
            Des offres adaptées à{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-violet-600">votre taille</span>
          </h1>
          <p className="text-lg text-slate-600 dark:text-slate-400">
            Contactez-nous pour une proposition personnalisée. Démo gratuite incluse.
          </p>
        </div>
      </section>

      {/* ── PLANS ── */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-16">
        <div className="grid md:grid-cols-3 gap-6 lg:gap-8 items-stretch">
          {plans.map((p, i) => (
            <div key={i} className={`relative rounded-2xl border overflow-hidden flex flex-col ${p.border} ${p.highlight ? "shadow-2xl shadow-indigo-500/20 scale-[1.02]" : "shadow-sm"} transition-all hover:shadow-lg`}>
              {p.highlight ? (
                <>
                  {/* Gradient background for Business */}
                  <div className={`absolute inset-0 bg-gradient-to-br ${p.gradient} opacity-100`} />
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.15),transparent_60%)]" />
                  <div className="relative flex flex-col flex-1 p-8 text-white">
                    {p.badge && (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/20 text-white text-xs font-bold mb-4 w-fit">
                        <Star className="w-3 h-3 fill-current" /> {p.badge}
                      </div>
                    )}
                    <h2 className="text-2xl font-bold text-white mb-1">{p.name}</h2>
                    <p className="text-indigo-200 text-sm mb-2">{p.tagline}</p>
                    <p className="text-sm text-indigo-200/80 mb-4">{p.desc}</p>
                    <p className="text-3xl font-bold text-white mb-6">{p.price}</p>
                    <ul className="space-y-3 mb-8 flex-1">
                      {p.features.map((f, j) => (
                        <li key={j} className="flex gap-2.5 text-sm text-indigo-100">
                          <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                            <Check className="w-3 h-3 text-white" />
                          </div>
                          {f}
                        </li>
                      ))}
                    </ul>
                    <Link to="/contact" className="block text-center py-3.5 rounded-xl font-semibold bg-white text-indigo-700 hover:bg-indigo-50 transition-all hover:-translate-y-0.5 shadow-md">
                      {p.cta}
                    </Link>
                  </div>
                </>
              ) : (
                <div className={`bg-gradient-to-br ${p.gradient} flex flex-col flex-1 p-8`}>
                  {p.badge && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-xs font-bold mb-4 w-fit">
                      <Star className="w-3 h-3" /> {p.badge}
                    </div>
                  )}
                  <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-1">{p.name}</h2>
                  <p className="text-slate-500 dark:text-slate-400 text-sm mb-2">{p.tagline}</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">{p.desc}</p>
                  <p className="text-3xl font-bold text-indigo-600 dark:text-indigo-400 mb-6">{p.price}</p>
                  <ul className="space-y-3 mb-8 flex-1">
                    {p.features.map((f, j) => (
                      <li key={j} className="flex gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                        <Check className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" /> {f}
                      </li>
                    ))}
                  </ul>
                  <Link to="/contact" className="block text-center py-3.5 rounded-xl font-semibold border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-700 transition-all">
                    {p.cta}
                  </Link>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Trust badges */}
        <div className="flex flex-wrap justify-center gap-6 mt-10 text-sm text-slate-500 dark:text-slate-400">
          {[
            { icon: Shield, text: "Sans engagement initial" },
            { icon: Zap,   text: "Déploiement en quelques heures" },
            { icon: Check, text: "Migration inter-plans incluse" },
          ].map((b, i) => (
            <span key={i} className="inline-flex items-center gap-1.5">
              <b.icon className="w-4 h-4 text-indigo-500" /> {b.text}
            </span>
          ))}
        </div>
      </section>

      {/* ── FEATURE COMPARISON ── */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 pb-16">
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-700">
            <h2 className="font-bold text-slate-900 dark:text-white">Comparaison détaillée</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 dark:bg-slate-700/30">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Fonctionnalité</th>
                  {plans.map(p => (
                    <th key={p.name} className="px-4 py-3 text-center text-xs font-semibold text-slate-500 uppercase tracking-wide">{p.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                {[
                  ["Skill Gap Engine",         true,  true,  true ],
                  ["LMS & formations",          true,  true,  true ],
                  ["Marketplace formateurs",    false, true,  true ],
                  ["Analytics avancés",         false, true,  true ],
                  ["API REST & SSO",            false, true,  true ],
                  ["Instance dédiée",           false, false, true ],
                  ["Customer success manager",  false, false, true ],
                ].map(([label, s, b, e], i) => (
                  <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-700/20 transition-colors">
                    <td className="px-6 py-3 text-sm text-slate-700 dark:text-slate-300 font-medium">{label as string}</td>
                    {[s, b, e].map((v, j) => (
                      <td key={j} className="px-4 py-3 text-center">
                        {v ? <Check className="w-4 h-4 text-emerald-500 mx-auto" /> : <span className="text-slate-300 dark:text-slate-600 text-lg">—</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 pb-16">
        <div className="text-center mb-10">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Questions fréquentes</h2>
          <p className="text-slate-600 dark:text-slate-400">Besoin d'une clarification ? <Link to="/contact" className="text-indigo-600 dark:text-indigo-400 hover:underline">Contactez-nous</Link></p>
        </div>
        <div className="space-y-4">
          {faq.map((item, i) => (
            <div key={i} className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 hover:shadow-sm transition-all">
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-indigo-100 dark:bg-indigo-900/40 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-indigo-600 dark:text-indigo-400 text-xs font-bold">Q</span>
                </div>
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white text-sm mb-2">{item.q}</p>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{item.a}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-20">
        <div className="rounded-3xl bg-gradient-to-br from-indigo-50 to-violet-50 dark:from-indigo-900/20 dark:to-violet-900/20 border border-indigo-200 dark:border-indigo-800 p-10 text-center">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-3">Pas encore convaincu ?</h2>
          <p className="text-slate-600 dark:text-slate-400 mb-6 max-w-md mx-auto">Testez la plateforme gratuitement avec un compte démo ou discutez de vos besoins avec notre équipe.</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link to="/login" className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 shadow-md shadow-indigo-500/20 transition-all">
              Essayer la démo <ArrowRight className="w-4 h-4" />
            </Link>
            <Link to="/contact" className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 transition-colors">
              Parler à un expert <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}