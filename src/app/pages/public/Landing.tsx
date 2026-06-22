import { Link } from "react-router";
import {
  ArrowRight, BarChart3, GraduationCap, Target, Users, Sparkles,
  Shield, Zap, Quote, PlayCircle, CheckCircle2, ChevronRight,
  Brain, TrendingUp, Star
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext";
import logoLight from "../../../assets/logo11.svg";
import logoDark from "../../../assets/logo-b11.svg";

const stats = [
  { value: "120+", label: "Entreprises", icon: "🏢" },
  { value: "48k",  label: "Collaborateurs", icon: "👥" },
  { value: "92%",  label: "Satisfaction", icon: "⭐" },
  { value: "24/7", label: "Disponibilité", icon: "☁️" },
];

const pillars = [
  {
    icon: Target,
    title: "Skill Gap Engine",
    text: "Identifiez automatiquement les écarts entre compétences actuelles et requises.",
    color: "from-violet-500 to-indigo-600",
    bg: "bg-violet-50 dark:bg-violet-900/20",
    border: "border-violet-200 dark:border-violet-800",
    iconBg: "bg-violet-100 dark:bg-violet-900/40 text-violet-600 dark:text-violet-400",
  },
  {
    icon: GraduationCap,
    title: "LMS Intégré",
    text: "Vidéos, PDF, quiz et certification dans une expérience d'apprentissage unifiée.",
    color: "from-indigo-500 to-cyan-500",
    bg: "bg-indigo-50 dark:bg-indigo-900/20",
    border: "border-indigo-200 dark:border-indigo-800",
    iconBg: "bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400",
  },
  {
    icon: Users,
    title: "Marketplace",
    text: "Connectez vos besoins de formation aux bons formateurs sans friction.",
    color: "from-fuchsia-500 to-violet-500",
    bg: "bg-fuchsia-50 dark:bg-fuchsia-900/20",
    border: "border-fuchsia-200 dark:border-fuchsia-800",
    iconBg: "bg-fuchsia-100 dark:bg-fuchsia-900/40 text-fuchsia-600 dark:text-fuchsia-400",
  },
  {
    icon: BarChart3,
    title: "Analytics RH",
    text: "Tableaux de bord en temps réel pour piloter la montée en compétences.",
    color: "from-emerald-500 to-teal-500",
    bg: "bg-emerald-50 dark:bg-emerald-900/20",
    border: "border-emerald-200 dark:border-emerald-800",
    iconBg: "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400",
  },
];

const features = [
  "Tableaux de bord par rôle (RH, employé, formateur, admin)",
  "Exports et indicateurs pour les comités de direction",
  "Parcours personnalisés à partir du moteur d'écarts",
  "Ressources multimédia : vidéo, PDF, quiz, liens",
  "Certification et suivi de progression individuel",
  "API REST et hébergement cloud multi-tenant",
];

const testimonials = [
  {
    quote: "Nous avons enfin un langage commun : les compétences attendues, les écarts mesurables, et les formations qui suivent.",
    author: "Directrice RH",
    role: "Secteur services, 800 collaborateurs",
    avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=96&h=96&fit=crop&crop=face",
    stars: 5,
  },
  {
    quote: "La vue analytics m'a permis de convaincre la direction en 10 minutes. Les données étaient là, claires et actionnables.",
    author: "DRH Transformation",
    role: "Industrie, 1200 collaborateurs",
    avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=96&h=96&fit=crop&crop=face",
    stars: 5,
  },
];

// ─── SVG Illustrations ───────────────────────────────────────────────────────

function DashboardIllustration() {
  return (
    <div className="relative rounded-2xl border border-slate-200/80 dark:border-slate-600 bg-white/95 dark:bg-slate-800/95 backdrop-blur-xl shadow-2xl shadow-slate-900/15 dark:shadow-black/50 overflow-hidden">
      {/* Window bar */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-100 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/60">
        <div className="flex gap-1.5">
          <span className="w-3 h-3 rounded-full bg-red-400" />
          <span className="w-3 h-3 rounded-full bg-amber-400" />
          <span className="w-3 h-3 rounded-full bg-emerald-400" />
        </div>
        <div className="flex-1 mx-4">
          <div className="bg-white dark:bg-slate-700 rounded-md px-3 py-1 text-xs text-slate-400 font-mono flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-400" />
            app.skill4nova.io/hr/analytics
          </div>
        </div>
      </div>
      {/* Mock dashboard */}
      <div className="p-4 space-y-3">
        {/* Header bar */}
        <div className="flex items-center justify-between mb-1">
          <div className="h-4 w-28 bg-slate-200 dark:bg-slate-700 rounded-md" />
          <div className="flex gap-2">
            <div className="h-6 w-16 bg-indigo-100 dark:bg-indigo-900/40 rounded-md" />
            <div className="h-6 w-10 bg-slate-100 dark:bg-slate-700 rounded-md" />
          </div>
        </div>
        {/* KPI row */}
        <div className="grid grid-cols-4 gap-2">
          {[
            { v: "78%", l: "Score moyen", c: "from-indigo-500 to-violet-600" },
            { v: "3",   l: "Alertes",     c: "from-rose-500 to-pink-500" },
            { v: "14",  l: "Conformes",   c: "from-emerald-500 to-teal-500" },
            { v: "28",  l: "Écarts",      c: "from-amber-500 to-orange-500" },
          ].map((k, i) => (
            <div key={i} className="rounded-xl bg-slate-50 dark:bg-slate-700/60 p-2.5 border border-slate-100 dark:border-slate-600">
              <div className={`text-lg font-bold text-transparent bg-clip-text bg-gradient-to-r ${k.c}`}>{k.v}</div>
              <div className="text-[9px] text-slate-400 leading-tight">{k.l}</div>
            </div>
          ))}
        </div>
        {/* Chart area */}
        <div className="rounded-xl border border-slate-100 dark:border-slate-700 p-3 bg-white dark:bg-slate-800">
          <div className="h-2.5 w-24 bg-slate-200 dark:bg-slate-600 rounded mb-3" />
          <div className="flex items-end gap-1 h-16">
            {[55, 72, 48, 88, 65, 91, 70, 82].map((h, i) => (
              <div key={i} className="flex-1 rounded-t-sm"
                style={{ height: `${h}%`, background: `hsl(${240 + i * 8},70%,${55 + i * 2}%)`, opacity: 0.85 }} />
            ))}
          </div>
          <div className="flex justify-between mt-1.5">
            {["Jan","Fév","Mar","Avr","Mai","Juin","Juil","Aoû"].map(m => (
              <span key={m} className="text-[7px] text-slate-300 dark:text-slate-600">{m}</span>
            ))}
          </div>
        </div>
        {/* Employee mini list */}
        <div className="space-y-1.5">
          {[
            { name: "Amina Tahiri", job: "Dev Senior", score: 88, c: "bg-emerald-400" },
            { name: "Karim Benali", job: "Chef Projet", score: 62, c: "bg-amber-400" },
            { name: "Sara Moussaoui", job: "Designer UX", score: 45, c: "bg-rose-400" },
          ].map((e, i) => (
            <div key={i} className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-700/50">
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-indigo-400 to-violet-500 flex items-center justify-center text-white text-[8px] font-bold flex-shrink-0">
                {e.name.split(" ").map(n=>n[0]).join("")}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[9px] font-semibold text-slate-700 dark:text-slate-200 truncate">{e.name}</div>
                <div className="text-[8px] text-slate-400">{e.job}</div>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-10 h-1 bg-slate-200 dark:bg-slate-600 rounded-full overflow-hidden">
                  <div className={`h-full ${e.c} rounded-full`} style={{ width: `${e.score}%` }} />
                </div>
                <span className="text-[9px] font-bold text-slate-500">{e.score}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SkillRadarSVG() {
  return (
    <svg viewBox="0 0 200 200" className="w-full h-full opacity-90" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="rg1" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6366f1" stopOpacity="0.3"/>
          <stop offset="100%" stopColor="#a855f7" stopOpacity="0.1"/>
        </linearGradient>
        <linearGradient id="rg2" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#10b981" stopOpacity="0.5"/>
          <stop offset="100%" stopColor="#6366f1" stopOpacity="0.2"/>
        </linearGradient>
      </defs>
      {/* Grid hexagons */}
      {[0.25,0.5,0.75,1].map((s,i) => (
        <polygon key={i} points={[0,1,2,3,4,5].map(j=>{
          const a = (j/6)*Math.PI*2 - Math.PI/2;
          return `${100+80*s*Math.cos(a)},${100+80*s*Math.sin(a)}`;
        }).join(" ")} fill="none" stroke="#6366f1" strokeOpacity="0.12" strokeWidth="0.5"/>
      ))}
      {/* Axes */}
      {[0,1,2,3,4,5].map(j=>{
        const a = (j/6)*Math.PI*2 - Math.PI/2;
        return <line key={j} x1="100" y1="100" x2={100+80*Math.cos(a)} y2={100+80*Math.sin(a)} stroke="#6366f1" strokeOpacity="0.12" strokeWidth="0.5"/>
      })}
      {/* Required area */}
      <polygon points={[0.9,0.7,0.85,0.75,0.8,0.95].map((s,j)=>{
        const a = (j/6)*Math.PI*2 - Math.PI/2;
        return `${100+80*s*Math.cos(a)},${100+80*s*Math.sin(a)}`;
      }).join(" ")} fill="url(#rg1)" stroke="#6366f1" strokeOpacity="0.4" strokeWidth="1"/>
      {/* Current area */}
      <polygon points={[0.7,0.5,0.65,0.8,0.6,0.75].map((s,j)=>{
        const a = (j/6)*Math.PI*2 - Math.PI/2;
        return `${100+80*s*Math.cos(a)},${100+80*s*Math.sin(a)}`;
      }).join(" ")} fill="url(#rg2)" stroke="#10b981" strokeOpacity="0.6" strokeWidth="1.5"/>
      {/* Labels */}
      {["React","Python","Agile","SQL","Cloud","Design"].map((label,j)=>{
        const a = (j/6)*Math.PI*2 - Math.PI/2;
        return <text key={j} x={100+95*Math.cos(a)} y={100+95*Math.sin(a)} textAnchor="middle" dominantBaseline="middle" fontSize="7" fill="currentColor" className="text-slate-500" fillOpacity="0.7">{label}</text>
      })}
    </svg>
  );
}

export default function Landing() {
  const { theme } = useTheme();

  return (
    <div className="overflow-hidden">

      {/* ── HERO ── */}
      <section className="relative min-h-[90vh] flex items-center">
        {/* Background */}
        <div className="absolute inset-0 -z-10">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_90%_60%_at_50%_-10%,rgba(99,102,241,0.18),transparent)] dark:bg-[radial-gradient(ellipse_90%_60%_at_50%_-10%,rgba(99,102,241,0.12),transparent)]" />
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#8080800a_1px,transparent_1px),linear-gradient(to_bottom,#8080800a_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_0%,#000_60%,transparent_100%)]" />
          <div className="absolute top-20 left-1/4 w-64 h-64 bg-violet-400/10 dark:bg-violet-500/5 rounded-full blur-3xl" />
          <div className="absolute bottom-10 right-1/4 w-80 h-80 bg-indigo-400/10 dark:bg-indigo-500/5 rounded-full blur-3xl" />
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 w-full grid lg:grid-cols-2 gap-14 lg:gap-8 items-center">
          {/* Left */}
          <div className="space-y-7">
            {/* Logo + brand */}
            <div className="flex items-center gap-4">
              <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-br from-indigo-400/30 to-violet-500/20 blur-xl scale-125" />
                <img src={theme === "light" ? logoLight : logoDark} alt="Skill4Nova" className="relative h-16 w-auto" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-600 dark:text-indigo-400">Skill4Nova</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Plateforme RH & Formation</p>
              </div>
            </div>

            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-gradient-to-r from-indigo-100 to-violet-100 dark:from-indigo-900/50 dark:to-violet-900/50 text-indigo-700 dark:text-indigo-200 text-xs font-semibold border border-indigo-200/60 dark:border-indigo-700/50 shadow-sm">
              <Sparkles className="w-3.5 h-3.5" />
              RH · LMS · Skill Gap · Analytics
              <ChevronRight className="w-3.5 h-3.5 opacity-60" />
            </div>

            {/* Headline */}
            <h1 className="text-4xl sm:text-5xl xl:text-[3.4rem] font-bold text-slate-900 dark:text-white tracking-tight leading-[1.1]">
              Pilotez les{" "}
              <span className="relative inline-block">
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-500">compétences</span>
                <svg className="absolute -bottom-1 left-0 w-full" viewBox="0 0 200 8" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M0 6 Q50 0 100 4 Q150 8 200 3" stroke="url(#underline-grad)" strokeWidth="2" fill="none" strokeLinecap="round"/>
                  <defs><linearGradient id="underline-grad" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stopColor="#6366f1"/><stop offset="100%" stopColor="#a855f7"/></linearGradient></defs>
                </svg>
              </span>
              {" "}de vos équipes avec clarté
            </h1>

            {/* Sub */}
            <p className="text-lg text-slate-600 dark:text-slate-400 leading-relaxed max-w-lg">
              Du référentiel métier aux formations certifiantes — une seule plateforme pour
              mesurer, combler et valoriser les compétences de vos collaborateurs.
            </p>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row gap-3">
              <Link to="/login"
                className="group inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 shadow-lg shadow-indigo-500/25 dark:shadow-indigo-900/40 transition-all hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5">
                Accéder à la démo
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link to="/features"
                className="group inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-semibold border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/80 hover:border-indigo-300 dark:hover:border-indigo-600 transition-all">
                <PlayCircle className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                Découvrir les modules
              </Link>
            </div>

            {/* Trust */}
            <div className="flex flex-wrap gap-5 text-sm text-slate-500 dark:text-slate-400 pt-1">
              <span className="inline-flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-emerald-500" />Données isolées par entreprise
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-amber-500" />API REST · Cloud
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-indigo-500" />RGPD compatible
              </span>
            </div>
          </div>

          {/* Right — dashboard mockup */}
          <div className="relative">
            <div className="absolute -inset-6 bg-gradient-to-tr from-indigo-500/15 via-violet-500/10 to-transparent rounded-3xl blur-3xl" />
            {/* Floating badge */}
            <div className="absolute -top-4 -right-2 sm:right-4 z-10 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xl px-3 py-2 flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Live analytics</span>
            </div>
            {/* Floating score badge */}
            <div className="absolute -bottom-4 -left-2 sm:left-2 z-10 bg-gradient-to-r from-indigo-600 to-violet-600 rounded-xl shadow-xl px-4 py-3 text-white">
              <p className="text-[10px] uppercase tracking-wide opacity-80">Score conformité</p>
              <p className="text-2xl font-bold">78%</p>
              <p className="text-[10px] opacity-70 flex items-center gap-0.5"><TrendingUp className="w-3 h-3" /> +6% ce mois</p>
            </div>
            <DashboardIllustration />
          </div>
        </div>
      </section>

      {/* ── STATS STRIP ── */}
      <section className="border-y border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/40">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-2 sm:grid-cols-4 gap-6 text-center">
          {stats.map((s, i) => (
            <div key={i} className="space-y-1">
              <div className="text-2xl">{s.icon}</div>
              <p className="text-2xl font-bold text-slate-900 dark:text-white">{s.value}</p>
              <p className="text-sm text-slate-500 dark:text-slate-400">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── PILLARS ── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-20 md:py-28">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-600 dark:text-indigo-400 mb-3">Plateforme tout-en-un</p>
          <h2 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white mb-4">
            Tout ce dont vos équipes ont besoin pour grandir
          </h2>
          <p className="text-slate-600 dark:text-slate-400 text-lg">
            Du diagnostic à la formation, une chaîne de valeur RH complète et mesurable.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {pillars.map((p, i) => (
            <div key={i} className={`group rounded-2xl border ${p.border} ${p.bg} p-6 hover:shadow-lg dark:hover:shadow-black/20 transition-all hover:-translate-y-1 cursor-default`}>
              <div className={`w-12 h-12 rounded-xl ${p.iconBg} flex items-center justify-center mb-5 transition-transform group-hover:scale-110`}>
                <p.icon className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-slate-900 dark:text-white mb-2">{p.title}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{p.text}</p>
              <div className={`mt-4 h-0.5 w-8 rounded-full bg-gradient-to-r ${p.color} transition-all group-hover:w-16`} />
            </div>
          ))}
        </div>
      </section>

      {/* ── FEATURES + RADAR ── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-20 md:pb-28">
        <div className="rounded-3xl bg-gradient-to-br from-slate-900 to-indigo-950 dark:from-slate-800 dark:to-slate-900 p-8 md:p-12 lg:p-16 overflow-hidden relative">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_50%,rgba(99,102,241,0.2),transparent_60%)]" />
          <div className="relative grid lg:grid-cols-2 gap-10 items-center">
            {/* Left: features */}
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-400 mb-4">Fonctionnalités clés</p>
              <h2 className="text-2xl md:text-3xl font-bold text-white mb-8">
                Une plateforme conçue pour les équipes RH ambitieuses
              </h2>
              <div className="space-y-3.5">
                {features.map((f, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <CheckCircle2 className="w-3 h-3 text-indigo-400" />
                    </div>
                    <p className="text-slate-300 text-sm leading-relaxed">{f}</p>
                  </div>
                ))}
              </div>
              <Link to="/pricing" className="inline-flex items-center gap-2 mt-8 text-indigo-400 hover:text-indigo-300 font-semibold text-sm transition-colors group">
                Voir les offres <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
            {/* Right: radar illustration */}
            <div className="relative">
              <div className="absolute inset-0 bg-indigo-500/5 rounded-2xl blur-2xl" />
              <div className="relative rounded-2xl border border-white/10 bg-white/5 backdrop-blur p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <p className="text-xs text-slate-400 uppercase tracking-wide">Profil compétences</p>
                    <p className="text-sm font-semibold text-white mt-0.5">Vue équipe — Q2 2025</p>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="flex items-center gap-1.5 text-indigo-400"><span className="w-2 h-2 rounded-full bg-indigo-500" />Requis</span>
                    <span className="flex items-center gap-1.5 text-emerald-400"><span className="w-2 h-2 rounded-full bg-emerald-500" />Actuel</span>
                  </div>
                </div>
                <div className="h-48"><SkillRadarSVG /></div>
                <div className="grid grid-cols-3 gap-2 mt-4">
                  {[{ l: "Technique", v: "71%", c: "text-indigo-400" }, { l: "Management", v: "58%", c: "text-amber-400" }, { l: "Soft Skills", v: "84%", c: "text-emerald-400" }].map((s, i) => (
                    <div key={i} className="text-center p-2 bg-white/5 rounded-lg">
                      <p className={`text-base font-bold ${s.c}`}>{s.v}</p>
                      <p className="text-[10px] text-slate-500">{s.l}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── SCREENSHOT SECTION ── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-20 md:pb-28">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <div className="order-2 lg:order-1">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-600 dark:text-indigo-400 mb-3">Suivi en temps réel</p>
            <h2 className="text-3xl font-bold text-slate-900 dark:text-white mb-5">
              Suivez la montée en compétences par équipe, par poste, par collaborateur
            </h2>
            <p className="text-slate-600 dark:text-slate-400 mb-6">
              Les responsables RH disposent d'une vue panoramique : scores de conformité, écarts critiques,
              et suggestions de formation générées automatiquement à partir de l'analyse des gaps.
            </p>
            <Link to="/login" className="group inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 shadow-md shadow-indigo-500/20 transition-all hover:-translate-y-0.5">
              Voir la démo <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
          <div className="order-1 lg:order-2 relative">
            <div className="absolute -inset-3 bg-gradient-to-tr from-indigo-500/10 to-violet-500/10 rounded-3xl blur-2xl" />
            <div className="relative rounded-2xl overflow-hidden shadow-2xl ring-1 ring-slate-200/80 dark:ring-slate-700">
              <img src="https://images.unsplash.com/photo-1552664730-d307ca884978?w=900&h=600&fit=crop" alt="Équipe RH en réunion" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 via-transparent to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 flex gap-3">
                <div className="flex-1 bg-white/95 dark:bg-slate-800/95 backdrop-blur rounded-xl p-3 shadow-lg">
                  <p className="text-xs font-bold text-indigo-600">+22% de conformité</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">en 3 mois avec Skill4Nova</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── TESTIMONIALS ── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-20 md:pb-28">
        <div className="text-center mb-12">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-600 dark:text-indigo-400 mb-3">Témoignages</p>
          <h2 className="text-3xl font-bold text-slate-900 dark:text-white">Ce que disent nos clients</h2>
        </div>
        <div className="grid md:grid-cols-2 gap-6">
          {testimonials.map((t, i) => (
            <div key={i} className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 p-8 hover:shadow-lg dark:hover:shadow-black/20 transition-all">
              <div className="flex gap-1 mb-5">
                {Array.from({ length: t.stars }).map((_, s) => (
                  <Star key={s} className="w-4 h-4 text-amber-400 fill-current" />
                ))}
              </div>
              <blockquote className="text-slate-700 dark:text-slate-200 text-base leading-relaxed mb-6">
                « {t.quote} »
              </blockquote>
              <div className="flex items-center gap-3">
                <img src={t.avatar} alt={t.author} className="w-11 h-11 rounded-full object-cover ring-2 ring-indigo-100 dark:ring-indigo-800" />
                <div>
                  <p className="font-semibold text-sm text-slate-900 dark:text-white">{t.author}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t.role}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-24">
        <div className="relative rounded-3xl overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_50%,rgba(255,255,255,0.15),transparent_50%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(255,255,255,0.1),transparent_50%)]" />
          {/* Grid pattern */}
          <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[size:32px_32px]" />
          <div className="relative px-8 py-16 md:px-14 md:py-20 text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/20 text-white text-xs font-semibold mb-6">
              <Sparkles className="w-3.5 h-3.5" /> Démo gratuite disponible
            </div>
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4 max-w-2xl mx-auto">
              Prêt à structurer votre politique de compétences ?
            </h2>
            <p className="text-indigo-100/90 text-lg max-w-xl mx-auto mb-10">
              Connectez-vous avec un compte démo ou contactez-nous pour une présentation personnalisée.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link to="/login" className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl font-semibold bg-white text-indigo-700 hover:bg-indigo-50 transition-all hover:-translate-y-0.5 shadow-lg">
                Se connecter <ArrowRight className="w-5 h-5" />
              </Link>
              <Link to="/contact" className="inline-flex items-center justify-center px-8 py-4 rounded-xl font-semibold border-2 border-white/40 text-white hover:bg-white/10 transition-all">
                Parler à l'équipe
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}