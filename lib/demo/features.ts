import { DEMO_REVIEW_EVENT_SLUG } from "@/lib/demo/site"

export type DemoLink = {
  label: string
  href: string
  /** Needs an account of the team. */
  account?: boolean
}

export type DemoFeature = {
  title: string
  /** What to look at or try. */
  text: string
  /** When it will happen on the real site. */
  when: string
  links: DemoLink[]
}

const COMPLETE_EVENT = "/evenement/demo-abbaye-de-valclair"
const REVIEW_EVENT = `/evenement/${DEMO_REVIEW_EVENT_SLUG}`
const SURVEY = "/questionnaire/demo-votre-soiree"
const PREVIEW_EVENT = "/evenement/concert-a-l-eglise-saint-brice"

/** The features visitors cannot see yet on the real site, with where to try each one. */
export const DEMO_FEATURES: DemoFeature[] = [
  {
    title: "Les avis des visiteurs",
    text: "Écris un avis comme si tu sortais de la visite, puis regarde ce qu'il devient : publié, refusé ou laissé à l'équipe.",
    when: "Dès le premier jour de chaque événement, et jusqu'à 30 jours après.",
    links: [
      { label: "Écrire un avis", href: REVIEW_EVENT },
      { label: "Voir ce que devient mon avis", href: "/demo/avis" },
      { label: "La page de tri de l'équipe", href: "/admin/reviews", account: true },
      {
        label: "Avant l'ouverture des avis",
        href: `${PREVIEW_EVENT}?apercu-avis=a-venir`,
        account: true,
      },
      { label: "Après leur fermeture", href: `${PREVIEW_EVENT}?apercu-avis=ferme`, account: true },
    ],
  },
  {
    title: "Le site pendant le festival",
    text: "L'accueil annonce que le festival est en cours et son bouton principal ouvre le programme du soir.",
    when: "Automatiquement les 21, 22 et 23 mai 2027.",
    links: [{ label: "L'accueil pendant le festival", href: "/demo/pendant" }],
  },
  {
    title: "Le site après le festival",
    text: "L'accueil invite à revivre l'édition, avec ses photos et les actualités.",
    when: "Automatiquement le 24 mai 2027.",
    links: [{ label: "L'accueil après le festival", href: "/demo/apres" }],
  },
  {
    title: "Retour en images",
    text: "Une galerie de photos par édition.",
    when: "Dès la première photo ajoutée et décrite.",
    links: [
      { label: "La galerie", href: "/retour-en-images" },
      { label: "Ajouter des photos", href: "/admin/gallery", account: true },
    ],
  },
  {
    title: "Le questionnaire de satisfaction",
    text: "Réponds au questionnaire, puis regarde sa version à imprimer avec son QR code.",
    when: "Quand l'équipe publie un questionnaire.",
    links: [
      { label: "Répondre au questionnaire", href: SURVEY },
      { label: "La version à imprimer", href: `${SURVEY}/imprimer` },
      { label: "Les résultats", href: "/admin/surveys", account: true },
    ],
  },
  {
    title: "Les lieux du Millénaire",
    text: "La page rassemble les événements liés à Guillaume le Conquérant.",
    when: "Dès le premier événement rattaché.",
    links: [{ label: "La page du Millénaire", href: "/thematique/millennium" }],
  },
  {
    title: "Le texte facile à lire",
    text: "Ouvre la fiche, puis choisis « Facile à lire » dans le panneau « Accessibilité », en haut du site.",
    when: "Fiche par fiche, quand l'équipe enregistre un texte.",
    links: [{ label: "Une fiche avec les deux textes", href: COMPLETE_EVENT }],
  },
  {
    title: "Prolonger la visite, suivre le lieu",
    text: "En bas de la fiche : l'histoire du lieu, la collecte de dons, les réseaux sociaux et les associations.",
    when: "Fiche par fiche, dès que l'information est remplie.",
    links: [{ label: "Une fiche complète", href: COMPLETE_EVENT }],
  },
  {
    title: "Le bandeau Pass Patrimoine",
    text: "Une bande discrète, que l'on peut fermer, en bas de la fiche.",
    when: "Quand l'équipe l'active.",
    links: [
      { label: "Une fiche avec le bandeau", href: REVIEW_EVENT },
      { label: "Le réglage du bandeau", href: "/admin/festival/reglages", account: true },
    ],
  },
  {
    title: "Les écrans de l'équipe",
    text: "Tout ce qui attend une décision, les fiches à corriger et les statistiques.",
    when: "Déjà en place sur le vrai site.",
    links: [
      { label: "À traiter", href: "/admin", account: true },
      { label: "Fiches à corriger", href: "/admin/qualite", account: true },
      { label: "Statistiques", href: "/admin/stats", account: true },
    ],
  },
]
