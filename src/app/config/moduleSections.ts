/** Labels + descriptions for sidebar sub-routes (workspace pages). */

export type SectionCopy = {
  title: string;
  description: string;
  hints?: string[];
};

export const HR_SECTIONS: Record<string, SectionCopy> = {
  entreprise: {
    title: "Gestion entreprise",
    description: "Paramètres de l'organisation, filiales et politique RH.",
    hints: ["Importer l’organigramme", "Définir les politiques de formation"],
  },
  organigramme: {
    title: "Organigramme",
    description: "Visualisez la structure des équipes et les rattachements hiérarchiques.",
  },
  postes: {
    title: "Postes & fiches de mission",
    description: "Créez et maintenez les fiches de poste alignées sur vos compétences cibles.",
  },
  competences: {
    title: "Référentiel des compétences",
    description: "Gérez le catalogue métier et les niveaux attendus par poste.",
  },
  employes: {
    title: "Employés",
    description: "Liste des collaborateurs, affectations et accès à la plateforme.",
  },
  ecarts: {
    title: "Écarts de compétences",
    description: "Analyse détaillée des gaps par personne, équipe ou département.",
  },
  demandes: {
    title: "Demandes de formation",
    description: "Workflow des demandes : validation, budget et planification.",
  },
  analytics: {
    title: "Analytics RH",
    description: "Indicateurs, exports et tableaux de bord personnalisables.",
  },
};

export const EMPLOYEE_SECTIONS: Record<string, SectionCopy> = {
  profil: {
    title: "Mon profil",
    description: "Informations personnelles, préférences et préférences de formation.",
  },
  poste: {
    title: "Mon poste",
    description: "Fiche de poste actuelle et compétences attendues.",
  },
  competences: {
    title: "Mes compétences",
    description: "Auto-évaluation et historique des évaluations.",
  },
  formations: {
    title: "Formations",
    description: "Catalogue accessible et parcours recommandés selon vos écarts.",
  },
  progression: {
    title: "Progression",
    description: "Vue d’ensemble de vos objectifs et jalons de carrière.",
  },
  cours: {
    title: "Mes cours",
    description: "Accès rapide aux formations en cours et terminées.",
  },
};

export const TRAINER_SECTIONS: Record<string, SectionCopy> = {
  marketplace: {
    title: "Marketplace",
    description: "Opportunités publiées par les entreprises — manifestez votre intérêt.",
  },
  demandes: {
    title: "Demandes reçues",
    description: "Suivi des demandes qui vous sont assignées ou en attente de réponse.",
  },
  contenu: {
    title: "Créer du contenu",
    description: "Atelier de création : modules, vidéos, quiz et ressources.",
  },
  cours: {
    title: "Mes cours",
    description: "Publications, statistiques et apprenants inscrits.",
  },
  apprenants: {
    title: "Apprenants",
    description: "Suivi individuel, messages et rappels.",
  },
  evaluations: {
    title: "Évaluations",
    description: "Saisie des notes et feedbacks post-formation.",
  },
};

export const ADMIN_SECTIONS: Record<string, SectionCopy> = {
  utilisateurs: {
    title: "Utilisateurs",
    description: "Comptes, rôles et statuts sur toute la plateforme.",
  },
  entreprises: {
    title: "Entreprises",
    description: "Tenants, offres souscrites et facturation.",
  },
  activite: {
    title: "Activité système",
    description: "Journaux techniques, charge et intégrations.",
  },
  roles: {
    title: "Rôles & permissions",
    description: "Matrices de droits et politiques de sécurité.",
  },
  parametres: {
    title: "Paramètres plateforme",
    description: "Configuration globale, sauvegardes et environnements.",
  },
};
