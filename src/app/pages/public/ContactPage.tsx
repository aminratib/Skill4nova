import { Mail, Send, Phone, MapPin, Clock, MessageSquare, ArrowRight, CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

const channels = [
  {
    icon: Mail,
    title: "Email",
    detail: "contact@skill4nova.app",
    sub: "Réponse sous 48h ouvrées",
    href: "mailto:contact@skill4nova.app",
    color: "text-indigo-600 dark:text-indigo-400",
    bg: "bg-indigo-50 dark:bg-indigo-900/20",
    border: "border-indigo-200 dark:border-indigo-800",
  },
  {
    icon: MessageSquare,
    title: "Démo personnalisée",
    detail: "Sur rendez-vous",
    sub: "Présentation 30 min adaptée",
    href: "#form",
    color: "text-violet-600 dark:text-violet-400",
    bg: "bg-violet-50 dark:bg-violet-900/20",
    border: "border-violet-200 dark:border-violet-800",
  },
  {
    icon: Clock,
    title: "Horaires support",
    detail: "Lun–Ven, 9h–18h",
    sub: "Fuseau Europe/Paris",
    href: null,
    color: "text-emerald-600 dark:text-emerald-400",
    bg: "bg-emerald-50 dark:bg-emerald-900/20",
    border: "border-emerald-200 dark:border-emerald-800",
  },
];

const subjects = [
  "Démo & présentation",
  "Tarification & offres",
  "Support technique",
  "Partenariat formateur",
  "Autre",
];

export default function ContactPage() {
  const [form, setForm] = useState({ name: "", email: "", subject: subjects[0], message: "" });
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  const onChange = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("sending");
    setErrorMsg("");
    try {
      const res = await fetch("http://localhost:5000/public/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur serveur");
      setStatus("success");
      setForm({ name: "", email: "", subject: subjects[0], message: "" });
    } catch (err: any) {
      setStatus("error");
      setErrorMsg(err.message || "Une erreur est survenue");
    }
  };

  return (
    <div className="overflow-hidden">

      {/* ── HERO ── */}
      <section className="relative">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_60%_40%_at_50%_0%,rgba(99,102,241,0.10),transparent)]" />
        <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-16 pb-10 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 text-xs font-semibold mb-6 border border-indigo-200 dark:border-indigo-800">
            <MessageSquare className="w-3.5 h-3.5" /> Contact & support
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-slate-900 dark:text-white mb-4">
            Parlons de vos{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-violet-600">besoins</span>
          </h1>
          <p className="text-lg text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
            Une question sur les offres, une demande de démo ou un partenariat ? Nous répondons sous 48h ouvrées.
          </p>
        </div>
      </section>

      {/* ── CHANNELS ── */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 pb-10">
        <div className="grid sm:grid-cols-3 gap-4">
          {channels.map((c, i) => (
            <div key={i} className={`rounded-2xl border ${c.border} ${c.bg} p-5`}>
              <div className={`w-10 h-10 rounded-xl bg-white dark:bg-slate-900/40 flex items-center justify-center mb-4 shadow-sm`}>
                <c.icon className={`w-5 h-5 ${c.color}`} />
              </div>
              <p className="font-semibold text-slate-900 dark:text-white text-sm mb-1">{c.title}</p>
              {c.href ? (
                <a href={c.href} className={`text-sm font-medium ${c.color} hover:underline`}>{c.detail}</a>
              ) : (
                <p className={`text-sm font-medium ${c.color}`}>{c.detail}</p>
              )}
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{c.sub}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── FORM + ASIDE ── */}
      <section id="form" className="max-w-5xl mx-auto px-4 sm:px-6 pb-20">
        <div className="grid lg:grid-cols-5 gap-10">
          {/* Form */}
          <div className="lg:col-span-3">
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-8">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-6">Envoyer un message</h2>

              {status === "success" ? (
                <div className="flex flex-col items-center gap-4 py-10 text-center">
                  <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
                    <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Message envoyé !</h3>
                  <p className="text-slate-600 dark:text-slate-400 text-sm max-w-xs">Nous reviendrons vers vous dans les 48h ouvrées.</p>
                  <button onClick={() => setStatus("idle")} className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline">Envoyer un autre message</button>
                </div>
              ) : (
                <form onSubmit={onSubmit} className="space-y-5">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 uppercase tracking-wide">Nom complet *</label>
                      <input value={form.name} onChange={e => onChange("name", e.target.value)} required
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                        placeholder="Votre nom" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 uppercase tracking-wide">Email professionnel *</label>
                      <input type="email" value={form.email} onChange={e => onChange("email", e.target.value)} required
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                        placeholder="vous@entreprise.com" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 uppercase tracking-wide">Sujet</label>
                    <select value={form.subject} onChange={e => onChange("subject", e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all">
                      {subjects.map(s => <option key={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 uppercase tracking-wide">Message *</label>
                    <textarea rows={5} value={form.message} onChange={e => onChange("message", e.target.value)} required
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none transition-all"
                      placeholder="Décrivez votre besoin, le contexte de votre entreprise, vos questions…" />
                  </div>
                  {status === "error" && (
                    <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-sm text-red-700 dark:text-red-300">
                      {errorMsg}
                    </div>
                  )}
                  <button type="submit" disabled={status === "sending"}
                    className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 shadow-md shadow-indigo-500/20 transition-all hover:-translate-y-0.5 disabled:opacity-60 disabled:hover:translate-y-0">
                    {status === "sending" ? (
                      <><div className="w-4 h-4 border-2 border-white/50 border-t-white rounded-full animate-spin" />Envoi…</>
                    ) : (
                      <><Send className="w-4 h-4" />Envoyer le message</>
                    )}
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Aside */}
          <div className="lg:col-span-2 space-y-5">
            {/* Office photo */}
            <div className="rounded-2xl overflow-hidden shadow-md ring-1 ring-slate-200 dark:ring-slate-700 aspect-video">
              <img src="https://images.unsplash.com/photo-1497366216548-37526070297c?w=600&h=400&fit=crop" alt="Espace de travail" className="w-full h-full object-cover" />
            </div>
            {/* Info card */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-6 space-y-4">
              <h3 className="font-bold text-slate-900 dark:text-white">Ce que vous pouvez demander</h3>
              <div className="space-y-3">
                {[
                  "Démo guidée de 30 minutes",
                  "Proposition commerciale sur mesure",
                  "Questions sur l'intégration API",
                  "Accès formateur à la marketplace",
                  "Support technique et onboarding",
                ].map((f, i) => (
                  <div key={i} className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                    <span className="text-sm text-slate-700 dark:text-slate-300">{f}</span>
                  </div>
                ))}
              </div>
            </div>
            {/* Quick demo CTA */}
            <div className="rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 p-5 text-white">
              <p className="font-bold mb-1">Accès démo immédiat</p>
              <p className="text-sm text-indigo-100/90 mb-4">Explorez la plateforme sans attendre avec un compte de démonstration.</p>
              <Link to="/login" className="inline-flex items-center gap-1.5 bg-white text-indigo-700 px-4 py-2 rounded-lg text-sm font-semibold hover:bg-indigo-50 transition-colors">
                Connexion démo <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}