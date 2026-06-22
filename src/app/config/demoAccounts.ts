/**
 * Comptes de démonstration — à des fins de test uniquement.
 * Ne jamais réutiliser ces mots de passe en production.
 */

export type DemoRole = "hr" | "admin" | "trainer" | "employee";

export type DemoAccount = {
  email: string;
  password: string;
  name: string;
  role: DemoRole;
  /** Route après connexion */
  redirectPath: string;
  description: string;
};

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    email: "rh@skill4nova.demo",
    password: "RhSkill2026!",
    name: "Claire Martin",
    role: "hr",
    redirectPath: "/hr",
    description: "Responsable RH — tableau de bord RH, demandes, analytics",
  },
  {
    email: "admin@skill4nova.demo",
    password: "AdminSkill2026!",
    name: "Thomas Leroy",
    role: "admin",
    redirectPath: "/admin",
    description: "Administrateur plateforme — utilisateurs, entreprises, logs",
  },
  {
    email: "formateur@skill4nova.demo",
    password: "Formateur2026!",
    name: "Sophie Bernard",
    role: "trainer",
    redirectPath: "/trainer",
    description: "Formatrice — marketplace, cours, apprenants",
  },
  {
    email: "employe@skill4nova.demo",
    password: "Employe2026!",
    name: "Lucas Petit",
    role: "employee",
    redirectPath: "/employee",
    description: "Employé — parcours, compétences, formations",
  },
];

export function findDemoAccount(
  email: string,
  password: string
): DemoAccount | undefined {
  const e = email.trim().toLowerCase();
  return DEMO_ACCOUNTS.find(
    (a) => a.email.toLowerCase() === e && a.password === password
  );
}

/** Tableau de bord principal selon le rôle (session). */
export function dashboardPathForRole(role: DemoRole): string {
  const map: Record<DemoRole, string> = {
    hr: "/hr",
    employee: "/employee",
    trainer: "/trainer",
    admin: "/admin",
  };
  return map[role];
}
