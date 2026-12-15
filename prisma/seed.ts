import "dotenv/config"
import { PrismaClient, Department, Category, PricingType } from "@prisma/client"
import { PrismaPg } from "@prisma/adapter-pg"
import { encodeTracked } from "@/lib/tourinsoft/tracked-fields"
import { falcSourceHash } from "@/lib/events/falc"

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL })
const prisma = new PrismaClient({ adapter })

const clearDatabase = async () => {
  await prisma.$executeRawUnsafe(`
    DO $$
    DECLARE r RECORD;
    BEGIN
      FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename != '_prisma_migrations')
      LOOP
        EXECUTE 'TRUNCATE TABLE "' || r.tablename || '" CASCADE';
      END LOOP;
    END $$;
  `)
  console.log("Database cleared.")
}

// Fixed so reseeding gives the same data whatever the day.
const SEEDED_AT = new Date("2026-11-15T09:00:00Z")

// Every cover needs its text alternative to be publishable (RGAA).
const COVER_ALTS: Record<string, string> = {
  "illumination-abbaye-aux-hommes":
    "Façade de l'Abbaye aux Hommes de Caen éclairée de nuit, ses deux flèches romanes en lumière dorée",
  "visite-nocturne-chateau-falaise":
    "Donjon du château de Falaise sur son éperon rocheux, éclairé à la tombée de la nuit",
  "son-lumiere-chateau-gaillard":
    "Ruines du Château Gaillard dominant la Seine aux Andelys, sous un ciel crépusculaire",
  "illumination-mont-saint-michel":
    "Le Mont-Saint-Michel illuminé la nuit, l'abbaye se reflétant dans la baie",
  "illumination-haras-du-pin":
    "Château du Haras national du Pin éclairé, vu depuis l'allée centrale",
  "illumination-abbatiale-fecamp":
    "Nef de l'abbatiale de la Trinité de Fécamp baignée de lumière colorée",
}

// The Millennium theme as the migrations leave it: the seed truncates every table,
// so it must recreate it (20261108010000_add_themes and later skin migrations).
const seedThemes = async () => {
  await prisma.theme.create({
    data: {
      id: "theme_millennium",
      slug: "millennium",
      nameFr: "Millénaire de Guillaume le Conquérant",
      nameEn: "William the Conqueror Millennium",
      descriptionFr:
        "1027–2027 : mille ans après la naissance de Guillaume à Falaise, les lieux qui racontent son histoire s'illuminent.",
      descriptionEn:
        "1027–2027: a thousand years after William's birth in Falaise, the places that tell his story light up.",
      color: "#d97706",
      markerImage: "/themes/millennium-marker.svg",
      years: [2027],
      skin: "millennium",
      skinLogo: "/themes/millennium-emblem.svg",
      showOnHome: true,
      order: 0,
      events: {
        connect: [
          { slug: "illumination-abbaye-aux-hommes" },
          { slug: "visite-nocturne-chateau-falaise" },
        ],
      },
    },
  })
  console.log("Millennium theme seeded.")
}

// 2026 was the previous edition; 2027 (highest year) is the current one.
const seedEditions = async () => {
  await prisma.edition.createMany({
    data: [
      { year: 2026, dateStart: new Date("2026-05-29"), dateEnd: new Date("2026-05-31") },
      { year: 2027, dateStart: new Date("2027-05-21"), dateEnd: new Date("2027-05-23") },
    ],
  })
  console.log("Editions 2026 and 2027 seeded.")
}

// Easy-to-read (FALC) versions, written by hand from the seeded French description.
const FALC_DESCRIPTIONS: Record<string, string> = {
  "illumination-abbaye-aux-hommes": [
    "<p>L'Abbaye aux Hommes est un très vieux bâtiment de Caen.</p>",
    "<p>Une abbaye est un lieu où vivaient des moines.</p>",
    "<p>Le soir, des lumières éclairent l'abbaye.</p>",
    "<p>Vous pouvez marcher dans les jardins et dans le cloître.</p>",
    "<p>Le cloître est une cour entourée de couloirs.</p>",
    "<p><strong>Informations pratiques</strong></p>",
    "<ul>",
    "<li><strong>Quand :</strong> du vendredi 21 mai 2027 au dimanche 23 mai 2027, de 20 h à minuit</li>",
    "<li><strong>Où :</strong> Abbaye aux Hommes, à Caen</li>",
    "<li><strong>Prix :</strong> gratuit</li>",
    "<li><strong>Accès :</strong> le lieu est accessible aux personnes en fauteuil roulant</li>",
    "</ul>",
  ].join(""),
}

const seedEvents = async () => {
  const events = [
    // CALVADOS (3 events)
    {
      titleFr: "Illumination de l'Abbaye aux Hommes",
      titleEn: "Abbaye aux Hommes Illumination",
      slug: "illumination-abbaye-aux-hommes",
      descriptionFr:
        "Découvrez l'Abbaye aux Hommes de Caen sous un éclairage spectaculaire mettant en valeur son architecture romane et gothique. Un parcours lumineux vous guidera à travers les jardins et les cloîtres.",
      descriptionEn:
        "Discover the Abbaye aux Hommes in Caen under spectacular lighting that highlights its Romanesque and Gothic architecture. A luminous trail will guide you through the gardens and cloisters.",
      location: "Abbaye aux Hommes",
      city: "Caen",
      postalCode: "14000",
      department: Department.CALVADOS,
      category: Category.ILLUMINATIONS,
      dateStart: new Date("2027-05-21T20:00:00"),
      dateEnd: new Date("2027-05-23T23:59:00"),
      timeStart: "20:00",
      timeEnd: "00:00",
      pricingFr: "Gratuit",
      pricingEn: "Free",
      organizer: "Ville de Caen",
      email: "patrimoine@caen.fr",
      latitude: 49.1811,
      longitude: -0.3726,
      coverImage: "/images/seed/abbaye-hommes.jpg",
      featured: true,
      accessible: true,
    },
    {
      titleFr: "Visite nocturne du Château de Falaise",
      titleEn: "Château de Falaise by Night",
      slug: "visite-nocturne-chateau-falaise",
      descriptionFr:
        "Visitez le château natal de Guillaume le Conquérant à la lueur des torches. Des guides costumés vous raconteront l'histoire fascinante de cette forteresse médiévale.",
      descriptionEn:
        "Tour the birthplace of William the Conqueror by torchlight. Costumed guides will share the fascinating history of this medieval fortress.",
      location: "Château Guillaume-le-Conquérant",
      city: "Falaise",
      postalCode: "14700",
      department: Department.CALVADOS,
      category: Category.VISITES,
      dateStart: new Date("2027-05-21T21:00:00"),
      timeStart: "21:00",
      timeEnd: "23:30",
      pricingFr: "5€ adulte, gratuit -12 ans",
      pricingEn: "€5 adult, free under 12",
      organizer: "Office de Tourisme de Falaise",
      email: "contact@falaise-tourisme.fr",
      latitude: 48.8955,
      longitude: -0.1967,
      coverImage: "/images/seed/chateau-falaise.jpg",
      featured: true,
      accessible: false,
    },
    {
      titleFr: "Exposition 'Lumières sur le Bessin'",
      titleEn: "'Lights over the Bessin' Exhibition",
      slug: "exposition-lumieres-bessin",
      descriptionFr:
        "Exposition photographique en plein air sur le patrimoine du Bessin, installée sur les remparts de la cathédrale de Bayeux.",
      descriptionEn:
        "Open-air photo exhibition celebrating the heritage of the Bessin region, staged along the ramparts of Bayeux cathedral.",
      location: "Cathédrale Notre-Dame de Bayeux",
      city: "Bayeux",
      postalCode: "14400",
      department: Department.CALVADOS,
      category: Category.EXPOSITIONS,
      dateStart: new Date("2027-05-22T18:00:00"),
      dateEnd: new Date("2027-05-23T22:00:00"),
      timeStart: "18:00",
      timeEnd: "22:00",
      pricingFr: "Gratuit",
      pricingEn: "Free",
      organizer: "Association Patrimoine du Bessin",
      email: "patrimoine-bessin@example.fr",
      latitude: 49.2764,
      longitude: -0.7024,
      accessible: true,
    },

    // EURE (3 events)
    {
      titleFr: "Son et Lumière au Château Gaillard",
      titleEn: "Sound and Light Show at Château Gaillard",
      slug: "son-lumiere-chateau-gaillard",
      descriptionFr:
        "Spectacle son et lumière projeté sur les ruines du Château Gaillard, forteresse construite par Richard Cœur de Lion. Une plongée dans l'histoire médiévale normande.",
      descriptionEn:
        "Sound and light show projected onto the ruins of Château Gaillard, the fortress built by Richard the Lionheart. A journey into medieval Norman history.",
      location: "Château Gaillard",
      city: "Les Andelys",
      postalCode: "27700",
      department: Department.EURE,
      category: Category.ILLUMINATIONS,
      dateStart: new Date("2027-05-21T21:30:00"),
      dateEnd: new Date("2027-05-23T23:00:00"),
      timeStart: "21:30",
      timeEnd: "23:00",
      pricingFr: "Gratuit",
      pricingEn: "Free",
      organizer: "Communauté de communes des Andelys",
      email: "culture@andelys.fr",
      latitude: 49.2358,
      longitude: 1.3994,
      coverImage: "/images/seed/chateau-gaillard.jpg",
      featured: true,
      accessible: false,
    },
    {
      titleFr: "Animations médiévales à l'Abbaye du Bec-Hellouin",
      titleEn: "Medieval Activities at Bec-Hellouin Abbey",
      slug: "animations-medievales-bec-hellouin",
      descriptionFr:
        "Reconstitutions historiques, ateliers d'enluminure et de calligraphie dans le cadre exceptionnel de l'abbaye bénédictine du Bec-Hellouin.",
      descriptionEn:
        "Historical reenactments, illumination and calligraphy workshops in the remarkable setting of the Benedictine abbey of Bec-Hellouin.",
      location: "Abbaye du Bec-Hellouin",
      city: "Le Bec-Hellouin",
      postalCode: "27800",
      department: Department.EURE,
      category: Category.ANIMATIONS,
      dateStart: new Date("2027-05-22T14:00:00"),
      timeStart: "14:00",
      timeEnd: "22:00",
      pricingFr: "3€ adulte",
      pricingEn: "€3 adult",
      organizer: "Les Amis du Bec-Hellouin",
      email: "amis-bec@example.fr",
      latitude: 49.2311,
      longitude: 0.7236,
      accessible: true,
    },
    {
      titleFr: "Visite guidée du Moulin d'Andé",
      titleEn: "Guided Tour of the Moulin d'Andé",
      slug: "visite-guidee-moulin-ande",
      descriptionFr:
        "Découverte du moulin historique d'Andé, lieu de création artistique et cinématographique depuis les années 60.",
      descriptionEn:
        "Explore the historic mill of Andé, a hub of artistic and cinematic creation since the 1960s.",
      location: "Moulin d'Andé",
      city: "Andé",
      postalCode: "27430",
      department: Department.EURE,
      category: Category.VISITES,
      dateStart: new Date("2027-05-23T10:00:00"),
      timeStart: "10:00",
      timeEnd: "18:00",
      pricingFr: "Gratuit",
      pricingEn: "Free",
      organizer: "Fondation du Moulin d'Andé",
      email: "contact@moulinande.fr",
      latitude: 49.2547,
      longitude: 1.2217,
      accessible: true,
    },

    // MANCHE (3 events)
    {
      titleFr: "Illumination du Mont-Saint-Michel",
      titleEn: "Mont-Saint-Michel Illumination",
      slug: "illumination-mont-saint-michel",
      descriptionFr:
        "Le Mont-Saint-Michel s'illumine pour Pierres en Lumières. Un spectacle féerique sur la merveille de l'Occident avec mapping vidéo sur la façade de l'abbatiale.",
      descriptionEn:
        "Mont-Saint-Michel lights up for Pierres en Lumières. An enchanting show on the Wonder of the West, featuring video mapping on the abbey church's facade.",
      location: "Abbaye du Mont-Saint-Michel",
      city: "Le Mont-Saint-Michel",
      postalCode: "50170",
      department: Department.MANCHE,
      category: Category.ILLUMINATIONS,
      dateStart: new Date("2027-05-21T22:00:00"),
      dateEnd: new Date("2027-05-23T23:30:00"),
      timeStart: "22:00",
      timeEnd: "23:30",
      pricingFr: "Gratuit (accès abbaye payant)",
      pricingEn: "Free (abbey entry extra)",
      organizer: "Centre des monuments nationaux",
      email: "mont-saint-michel@monuments-nationaux.fr",
      latitude: 48.6361,
      longitude: -1.5115,
      coverImage: "/images/seed/mont-saint-michel.jpg",
      featured: true,
      accessible: false,
    },
    {
      titleFr: "Exposition 'Patrimoine Maritime' à Cherbourg",
      titleEn: "'Maritime Heritage' Exhibition in Cherbourg",
      slug: "exposition-patrimoine-maritime-cherbourg",
      descriptionFr:
        "Exposition immersive sur le patrimoine maritime du Cotentin à la Cité de la Mer. Maquettes, objets historiques et témoignages de marins.",
      descriptionEn:
        "Immersive exhibition on the maritime heritage of the Cotentin peninsula at the Cité de la Mer. Ship models, historical artefacts and sailors' accounts.",
      location: "Cité de la Mer",
      city: "Cherbourg-en-Cotentin",
      postalCode: "50100",
      department: Department.MANCHE,
      category: Category.EXPOSITIONS,
      dateStart: new Date("2027-05-21T10:00:00"),
      dateEnd: new Date("2027-05-23T19:00:00"),
      timeStart: "10:00",
      timeEnd: "19:00",
      pricingFr: "Tarif réduit : 10€",
      pricingEn: "Reduced rate: €10",
      organizer: "Cité de la Mer",
      email: "info@citedelamer.com",
      latitude: 49.6404,
      longitude: -1.6161,
      accessible: true,
    },
    {
      titleFr: "Animations au Château de Pirou",
      titleEn: "Activities at Château de Pirou",
      slug: "animations-chateau-pirou",
      descriptionFr:
        "Animations familiales au château fort de Pirou : tir à l'arc, forge, contes et légendes normandes autour du feu.",
      descriptionEn:
        "Family activities at the fortified castle of Pirou: archery, forge demonstrations, Norman tales and legends around the fire.",
      location: "Château de Pirou",
      city: "Pirou",
      postalCode: "50770",
      department: Department.MANCHE,
      category: Category.ANIMATIONS,
      dateStart: new Date("2027-05-22T14:00:00"),
      timeStart: "14:00",
      timeEnd: "21:00",
      pricingFr: "4€ adulte, 2€ enfant",
      pricingEn: "€4 adult, €2 child",
      organizer: "Association du Château de Pirou",
      email: "chateau.pirou@example.fr",
      latitude: 49.1636,
      longitude: -1.5631,
      accessible: false,
    },

    // ORNE (3 events)
    {
      titleFr: "Illumination du Haras du Pin",
      titleEn: "Haras du Pin Illumination",
      slug: "illumination-haras-du-pin",
      descriptionFr:
        "Le 'Versailles du cheval' s'illumine. Parcours lumineux dans les écuries royales et spectacle équestre nocturne dans la cour d'honneur.",
      descriptionEn:
        "The 'Versailles of the horse' comes alight. A luminous trail through the royal stables and a nighttime equestrian show in the main courtyard.",
      location: "Haras national du Pin",
      city: "Le Pin-au-Haras",
      postalCode: "61310",
      department: Department.ORNE,
      category: Category.ILLUMINATIONS,
      dateStart: new Date("2027-05-21T20:30:00"),
      dateEnd: new Date("2027-05-22T23:00:00"),
      timeStart: "20:30",
      timeEnd: "23:00",
      pricingFr: "8€ adulte, 4€ enfant",
      pricingEn: "€8 adult, €4 child",
      organizer: "IFCE - Haras du Pin",
      email: "haras-pin@ifce.fr",
      latitude: 48.7372,
      longitude: 0.1114,
      coverImage: "/images/seed/haras-du-pin.jpg",
      featured: true,
      accessible: true,
    },
    {
      titleFr: "Visite de la Maison d'Oze à Alençon",
      titleEn: "Visit of the Maison d'Ozé in Alençon",
      slug: "visite-maison-oze-alencon",
      descriptionFr:
        "Visite commentée de la Maison d'Ozé, joyau de l'architecture Renaissance alençonnaise, avec démonstration de dentelle au point d'Alençon.",
      descriptionEn:
        "Guided tour of the Maison d'Ozé, a gem of Alençon Renaissance architecture, featuring a demonstration of the famous Point d'Alençon lace.",
      location: "Maison d'Ozé",
      city: "Alençon",
      postalCode: "61000",
      department: Department.ORNE,
      category: Category.VISITES,
      dateStart: new Date("2027-05-22T10:00:00"),
      timeStart: "10:00",
      timeEnd: "17:00",
      pricingFr: "Gratuit",
      pricingEn: "Free",
      organizer: "Office de Tourisme d'Alençon",
      email: "tourisme@alencon.fr",
      latitude: 48.4319,
      longitude: 0.0917,
      accessible: true,
    },
    {
      titleFr: "Exposition d'art sacré à Sées",
      titleEn: "Sacred Art Exhibition in Sées",
      slug: "exposition-art-sacre-sees",
      descriptionFr:
        "Exposition d'art sacré dans la cathédrale de Sées mettant en lumière les trésors de l'art religieux ornais du Moyen Âge au XIXe siècle.",
      descriptionEn:
        "Sacred art exhibition inside Sées cathedral, spotlighting the treasures of the Orne's religious art from the Middle Ages to the 19th century.",
      location: "Cathédrale Notre-Dame de Sées",
      city: "Sées",
      postalCode: "61500",
      department: Department.ORNE,
      category: Category.EXPOSITIONS,
      dateStart: new Date("2027-05-21T09:00:00"),
      dateEnd: new Date("2027-05-23T18:00:00"),
      timeStart: "09:00",
      timeEnd: "18:00",
      pricingFr: "Gratuit",
      pricingEn: "Free",
      organizer: "Diocèse de Sées",
      email: "cathedrale.sees@example.fr",
      latitude: 48.6039,
      longitude: 0.1717,
      accessible: true,
    },

    // SEINE-MARITIME (4 events)
    {
      titleFr: "Illumination de l'Abbatiale de Fécamp",
      titleEn: "Illumination of Fécamp Abbey Church",
      slug: "illumination-abbatiale-fecamp",
      descriptionFr:
        "L'abbatiale de la Trinité de Fécamp, l'une des plus grandes églises de France, se pare de lumières. Mapping vidéo sur la façade et concert de carillons.",
      descriptionEn:
        "The Abbey Church of the Trinity in Fécamp, one of the largest churches in France, dresses in light. Video mapping on the facade and a carillon concert.",
      location: "Abbatiale de la Trinité",
      city: "Fécamp",
      postalCode: "76400",
      department: Department.SEINE_MARITIME,
      category: Category.ILLUMINATIONS,
      dateStart: new Date("2027-05-21T21:00:00"),
      dateEnd: new Date("2027-05-23T23:00:00"),
      timeStart: "21:00",
      timeEnd: "23:00",
      pricingFr: "Gratuit",
      pricingEn: "Free",
      organizer: "Ville de Fécamp",
      email: "culture@ville-fecamp.fr",
      latitude: 49.7583,
      longitude: 0.3767,
      coverImage: "/images/seed/abbatiale-fecamp.jpg",
      featured: true,
      accessible: true,
    },
    {
      titleFr: "Visite nocturne de la Cathédrale de Rouen",
      titleEn: "Rouen Cathedral by Night",
      slug: "visite-nocturne-cathedrale-rouen",
      descriptionFr:
        "Visite exceptionnelle de la cathédrale Notre-Dame de Rouen de nuit, avec accès aux parties habituellement fermées au public et projection lumineuse intérieure.",
      descriptionEn:
        "Exceptional nighttime visit of Rouen's Notre-Dame cathedral, with access to areas normally closed to the public and an indoor light projection.",
      location: "Cathédrale Notre-Dame de Rouen",
      city: "Rouen",
      postalCode: "76000",
      department: Department.SEINE_MARITIME,
      category: Category.VISITES,
      dateStart: new Date("2027-05-21T21:00:00"),
      dateEnd: new Date("2027-05-23T23:30:00"),
      timeStart: "21:00",
      timeEnd: "23:30",
      pricingFr: "Gratuit",
      pricingEn: "Free",
      organizer: "Archevêché de Rouen",
      email: "cathedrale@rouen.fr",
      latitude: 49.4401,
      longitude: 1.0936,
      featured: true,
      accessible: true,
    },
    {
      titleFr: "Animations au Château de Dieppe",
      titleEn: "Activities at Château de Dieppe",
      slug: "animations-chateau-dieppe",
      descriptionFr:
        "Le château-musée de Dieppe propose des animations pour toute la famille : ateliers de sculpture sur ivoire, contes de pirates et dégustations de produits locaux.",
      descriptionEn:
        "The castle-museum of Dieppe offers family activities: ivory-carving workshops, pirate tales and tastings of local produce.",
      location: "Château-Musée de Dieppe",
      city: "Dieppe",
      postalCode: "76200",
      department: Department.SEINE_MARITIME,
      category: Category.ANIMATIONS,
      dateStart: new Date("2027-05-22T10:00:00"),
      timeStart: "10:00",
      timeEnd: "22:00",
      pricingFr: "Gratuit",
      pricingEn: "Free",
      organizer: "Ville de Dieppe",
      email: "musees@mairie-dieppe.fr",
      latitude: 49.9256,
      longitude: 1.0694,
      accessible: false,
    },
    {
      titleFr: "Exposition 'Impressionnisme et Patrimoine' à Étretat",
      titleEn: "'Impressionism and Heritage' Exhibition in Étretat",
      slug: "exposition-impressionnisme-patrimoine-etretat",
      descriptionFr:
        "Exposition en plein air reproduisant les tableaux impressionnistes sur les lieux mêmes où ils furent peints. Un dialogue entre art et paysage.",
      descriptionEn:
        "Open-air exhibition reproducing Impressionist paintings on the very spots where they were painted. A dialogue between art and landscape.",
      location: "Jardins d'Étretat",
      city: "Étretat",
      postalCode: "76790",
      department: Department.SEINE_MARITIME,
      category: Category.EXPOSITIONS,
      dateStart: new Date("2027-05-21T10:00:00"),
      dateEnd: new Date("2027-05-23T19:00:00"),
      timeStart: "10:00",
      timeEnd: "19:00",
      pricingFr: "Inclus dans l'entrée des jardins",
      pricingEn: "Included with garden admission",
      organizer: "Les Jardins d'Étretat",
      email: "contact@etretatgarden.fr",
      latitude: 49.7072,
      longitude: 0.2042,
      accessible: true,
    },
  ]

  for (const event of events) {
    await prisma.event.create({
      data: {
        ...event,
        coverImageAltFr: event.coverImage ? COVER_ALTS[event.slug] : null,
        ...(FALC_DESCRIPTIONS[event.slug]
          ? {
              descriptionFalc: FALC_DESCRIPTIONS[event.slug],
              descriptionFalcSourceHash: falcSourceHash(event.descriptionFr),
            }
          : {}),
        published: true,
        publishedAt: SEEDED_AT,
      },
    })
  }
  console.log(`${events.length} current-edition events seeded.`)
}

type SeedEvent = {
  titleFr: string
  titleEn?: string
  slug: string
  descriptionFr: string
  descriptionEn?: string
  location: string
  city: string
  postalCode: string
  department: Department
  category: Category
  dateStart: Date
  dateEnd?: Date
  timeStart?: string
  timeEnd?: string
  pricingFr?: string
  pricingType?: PricingType
  organizer?: string
  latitude: number
  longitude: number
  coverImage?: string
  coverImageAltFr?: string
}

// Tracked values as the feed last gave them, the way the sync stores its snapshot.
const snapshotOf = (event: SeedEvent) =>
  encodeTracked({
    titleFr: event.titleFr,
    descriptionFr: event.descriptionFr,
    location: event.location,
    city: event.city,
    postalCode: event.postalCode,
    department: event.department,
    category: event.category,
    latitude: event.latitude,
    longitude: event.longitude,
    dateStart: event.dateStart,
    dateEnd: event.dateEnd ?? null,
    timeStart: event.timeStart ?? null,
    timeEnd: event.timeEnd ?? null,
    pricingFr: event.pricingFr ?? null,
    pricingType: event.pricingType ?? PricingType.UNKNOWN,
    childrenPricingType: PricingType.UNKNOWN,
    childrenPriceMin: null,
    childrenPriceMax: null,
    organizer: event.organizer ?? null,
    email: null,
    phone: null,
    website: null,
    photos: [],
  })

type PendingChange = { field: string; previousValue: string; upstreamValue: string }

type TourinsoftSeed = {
  tourinsoftId: string
  categories: string
  /** Raw feed title, before the AI correction kept in `titleFr`. */
  sourceTitleFr: string
  event: SeedEvent
  /** Fields the editor changed, with the feed's newer value waiting for a decision. */
  pending?: (PendingChange & { editorValue: string })[]
}

// Current-edition offers synced from Tourinsoft: two untouched, two waiting for an
// editor's choice between their own value and the feed's newer one.
const TOURINSOFT_EVENTS: TourinsoftSeed[] = [
  {
    tourinsoftId: "FMANOR014V5SEED01",
    categories: "Visite guidée, Illuminations",
    sourceTitleFr: "CHATEAU DE VENDEUVRE AUX FLAMBEAUX",
    event: {
      titleFr: "Château de Vendeuvre aux flambeaux",
      titleEn: "Château de Vendeuvre by Torchlight",
      slug: "chateau-vendeuvre-aux-flambeaux",
      descriptionFr:
        "Le château de Vendeuvre et ses jardins d'eau se découvrent à la lueur de centaines de flambeaux. Visite libre du parc et des salons meublés.",
      descriptionEn:
        "Vendeuvre castle and its water gardens are revealed by the light of hundreds of torches. Free tour of the park and furnished rooms.",
      location: "Château de Vendeuvre",
      city: "Vendeuvre",
      postalCode: "14170",
      department: Department.CALVADOS,
      category: Category.ILLUMINATIONS,
      dateStart: new Date("2027-05-22T21:00:00"),
      timeStart: "21:00",
      timeEnd: "23:30",
      pricingFr: "8 €, gratuit pour les moins de 12 ans",
      pricingType: PricingType.PAID,
      organizer: "Château de Vendeuvre",
      latitude: 48.9867,
      longitude: -0.0619,
    },
  },
  {
    tourinsoftId: "FMANOR014V5SEED02",
    categories: "Jardins, Animations",
    sourceTitleFr: "JARDINS DU CHATEAU DE CANON ILLUMINES",
    event: {
      titleFr: "Les jardins du château de Canon illuminés",
      titleEn: "Château de Canon Gardens Lit Up",
      slug: "jardins-chateau-canon-illumines",
      descriptionFr:
        "Les chartreuses et le jardin anglo-chinois du château de Canon s'animent de lumières et de musique baroque.",
      descriptionEn:
        "The walled gardens and Anglo-Chinese park of Château de Canon come alive with lights and baroque music.",
      location: "Château de Canon",
      city: "Mézidon Vallée d'Auge",
      postalCode: "14270",
      department: Department.CALVADOS,
      category: Category.ANIMATIONS,
      dateStart: new Date("2027-05-21T20:30:00"),
      dateEnd: new Date("2027-05-22T23:00:00"),
      timeStart: "20:30",
      timeEnd: "23:00",
      pricingFr: "Gratuit",
      pricingType: PricingType.FREE,
      organizer: "Château de Canon",
      latitude: 49.0717,
      longitude: -0.0647,
    },
    pending: [
      {
        field: "timeStart",
        previousValue: "20:30",
        editorValue: "20:30",
        upstreamValue: "21:00",
      },
    ],
  },
  {
    tourinsoftId: "FMANOR050V5SEED03",
    categories: "Patrimoine religieux, Illuminations",
    sourceTitleFr: "NUIT DES LANTERNES A L ABBAYE DE HAMBYE",
    event: {
      titleFr: "Nuit des lanternes à l'abbaye de Hambye",
      titleEn: "Lantern Night at Hambye Abbey",
      slug: "nuit-lanternes-abbaye-hambye",
      descriptionFr:
        "Les ruines de l'abbaye cistercienne de Hambye se parent de lanternes le temps d'une nuit, au son d'un chœur grégorien.",
      descriptionEn:
        "The ruins of Hambye's Cistercian abbey are dressed in lanterns for one night, to the sound of a Gregorian choir.",
      location: "Abbaye de Hambye",
      city: "Hambye",
      postalCode: "50450",
      department: Department.MANCHE,
      category: Category.ILLUMINATIONS,
      dateStart: new Date("2027-05-23T21:30:00"),
      timeStart: "21:30",
      timeEnd: "00:00",
      pricingFr: "5 €",
      pricingType: PricingType.PAID,
      organizer: "Abbaye de Hambye",
      latitude: 48.9481,
      longitude: -1.2597,
    },
  },
  {
    tourinsoftId: "FMANOR061V5SEED04",
    categories: "Visite guidée",
    sourceTitleFr: "EGLISE SAINT GERMAIN D ARGENTAN EN LUMIERE",
    event: {
      titleFr: "L'église Saint-Germain d'Argentan en lumière",
      titleEn: "Saint-Germain Church of Argentan in Light",
      slug: "eglise-saint-germain-argentan-lumiere",
      descriptionFr:
        "Visite commentée de l'église Saint-Germain, chef-d'œuvre du gothique flamboyant, éclairée de l'intérieur pour révéler ses vitraux.",
      descriptionEn:
        "Guided tour of Saint-Germain church, a masterpiece of Flamboyant Gothic, lit from within to reveal its stained glass.",
      location: "Église Saint-Germain",
      city: "Argentan",
      postalCode: "61200",
      department: Department.ORNE,
      category: Category.VISITES,
      dateStart: new Date("2027-05-21T21:00:00"),
      timeStart: "21:00",
      timeEnd: "22:30",
      pricingFr: "Gratuit",
      pricingType: PricingType.FREE,
      organizer: "Ville d'Argentan",
      latitude: 48.7445,
      longitude: -0.0201,
    },
    pending: [
      {
        field: "location",
        previousValue: "Église Saint-Germain",
        editorValue: "Église Saint-Germain",
        upstreamValue: "Église Saint-Germain d'Argentan",
      },
    ],
  },
]

const seedTourinsoftEvents = async () => {
  for (const { tourinsoftId, categories, sourceTitleFr, event, pending } of TOURINSOFT_EVENTS) {
    const edited = pending?.map(({ field }) => field) ?? []
    await prisma.event.create({
      data: {
        ...event,
        tourinsoftId,
        tourinsoftCategories: categories,
        tourinsoftUpdatedAt: SEEDED_AT,
        sourceTitleFr,
        sourceDescriptionFr: event.descriptionFr,
        textsCorrectedAt: SEEDED_AT,
        tourinsoftSnapshot: snapshotOf(event),
        editorEditedFields: edited,
        humanActionAt: edited.length ? SEEDED_AT : null,
        published: true,
        publishedAt: SEEDED_AT,
        tourinsoftChanges: pending ? { create: pending } : undefined,
      },
    })
  }
  const waiting = TOURINSOFT_EVENTS.flatMap(({ pending }) => pending ?? []).length
  console.log(`${TOURINSOFT_EVENTS.length} Tourinsoft events seeded (${waiting} pending changes).`)
}

// The previous edition: a few hand-made events and some recovered from the v1 site
// (raw texts kept as their source, like the recovery import does).
const PAST_EVENTS: (SeedEvent & { legacyId?: string; sourceTitleFr?: string })[] = [
  {
    legacyId: "FMANOR014V1SEED01",
    sourceTitleFr: "ILLUMINATION DE L ABBAYE AUX DAMES",
    titleFr: "Illumination de l'Abbaye aux Dames",
    titleEn: "Abbaye aux Dames Illumination",
    slug: "illumination-abbaye-aux-dames-2026",
    descriptionFr:
      "L'abbatiale de la Trinité, fondée par la reine Mathilde, révélée par un jeu de lumières sur sa façade romane.",
    descriptionEn:
      "The Trinity abbey church, founded by Queen Matilda, revealed by a light show on its Romanesque façade.",
    location: "Abbaye aux Dames",
    city: "Caen",
    postalCode: "14000",
    department: Department.CALVADOS,
    category: Category.ILLUMINATIONS,
    dateStart: new Date("2026-05-29T21:30:00"),
    timeStart: "21:30",
    timeEnd: "00:00",
    pricingFr: "Gratuit",
    pricingType: PricingType.FREE,
    organizer: "Région Normandie",
    latitude: 49.1867,
    longitude: -0.3519,
    coverImage: "/images/seed/calvados-abbaye.jpg",
    coverImageAltFr: "Façade romane de l'Abbaye aux Dames de Caen éclairée en lumière chaude",
  },
  {
    legacyId: "FMANOR050V1SEED02",
    sourceTitleFr: "NUIT DES REMPARTS DE GRANVILLE",
    titleFr: "Nuit des remparts de Granville",
    titleEn: "Granville Ramparts Night",
    slug: "nuit-remparts-granville-2026",
    descriptionFr:
      "Balade aux flambeaux sur les remparts de la haute ville de Granville, avec contes de corsaires.",
    location: "Haute ville",
    city: "Granville",
    postalCode: "50400",
    department: Department.MANCHE,
    category: Category.VISITES,
    dateStart: new Date("2026-05-30T21:00:00"),
    timeStart: "21:00",
    timeEnd: "23:00",
    pricingFr: "Gratuit",
    pricingType: PricingType.FREE,
    latitude: 48.8366,
    longitude: -1.6022,
  },
  {
    titleFr: "Concert aux chandelles à Lyons-la-Forêt",
    slug: "concert-chandelles-lyons-la-foret-2026",
    descriptionFr:
      "Un ensemble baroque joue à la seule lumière des chandelles sous la charpente des halles de Lyons-la-Forêt.",
    location: "Halles",
    city: "Lyons-la-Forêt",
    postalCode: "27480",
    department: Department.EURE,
    category: Category.ANIMATIONS,
    dateStart: new Date("2026-05-30T20:30:00"),
    timeStart: "20:30",
    timeEnd: "22:00",
    pricingFr: "12 €",
    pricingType: PricingType.PAID,
    latitude: 49.3994,
    longitude: 1.4769,
  },
  {
    titleFr: "Veillée contée au château de Carrouges",
    slug: "veillee-contee-chateau-carrouges-2026",
    descriptionFr:
      "Contes et légendes du bocage normand au coin du feu, dans la grande salle du château de Carrouges.",
    location: "Château de Carrouges",
    city: "Carrouges",
    postalCode: "61320",
    department: Department.ORNE,
    category: Category.ANIMATIONS,
    dateStart: new Date("2026-05-31T20:00:00"),
    timeStart: "20:00",
    timeEnd: "22:00",
    pricingFr: "6 €",
    pricingType: PricingType.PAID,
    latitude: 48.5675,
    longitude: -0.1514,
  },
  {
    legacyId: "FMANOR076V1SEED03",
    sourceTitleFr: "LANTERNES AU MANOIR D ANGO",
    titleFr: "Lanternes au manoir d'Ango",
    slug: "lanternes-manoir-ango-2026",
    descriptionFr:
      "Le manoir d'Ango et son colombier monumental éclairés par des lanternes, avec visite libre de la cour Renaissance.",
    location: "Manoir d'Ango",
    city: "Varengeville-sur-Mer",
    postalCode: "76119",
    department: Department.SEINE_MARITIME,
    category: Category.ILLUMINATIONS,
    dateStart: new Date("2026-05-29T21:00:00"),
    timeStart: "21:00",
    timeEnd: "23:30",
    pricingFr: "7 €",
    pricingType: PricingType.PAID,
    latitude: 49.9006,
    longitude: 0.9939,
  },
]

const seedPastEvents = async () => {
  for (const { legacyId, sourceTitleFr, ...event } of PAST_EVENTS) {
    const legacy = legacyId
      ? {
          tourinsoftId: legacyId,
          sourceTitleFr,
          sourceDescriptionFr: event.descriptionFr,
          textsCorrectedAt: SEEDED_AT,
          tourinsoftSnapshot: snapshotOf(event),
        }
      : {}
    await prisma.event.create({
      data: {
        ...event,
        ...legacy,
        published: true,
        publishedAt: new Date("2026-04-15T09:00:00Z"),
      },
    })
  }
  const imported = PAST_EVENTS.filter(({ legacyId }) => legacyId).length
  console.log(`${PAST_EVENTS.length} 2026 events seeded (${imported} recovered from v1).`)
}

const seedNews = async () => {
  const articles = [
    {
      titleFr: "Pierres en Lumières 2026 : le programme dévoilé",
      titleEn: "Pierres en Lumières 2026: the programme unveiled",
      slug: "programme-2026-devoile",
      excerptFr:
        "Découvrez le programme complet de l'édition 2026 du festival Pierres en Lumières qui se tiendra les 29, 30 et 31 mai.",
      excerptEn:
        "Discover the full programme of the 2026 Pierres en Lumières festival, taking place on 29, 30 and 31 May.",
      contentFr: `# Pierres en Lumières 2026 : un programme exceptionnel

L'édition 2026 du festival **Pierres en Lumières** promet d'être la plus ambitieuse jamais organisée en Normandie.

## Plus de 500 sites ouverts

Cette année, plus de 500 sites patrimoniaux ouvriront leurs portes à travers les cinq départements normands. Des abbayes millénaires aux châteaux Renaissance, en passant par les manoirs à colombages, le patrimoine normand se dévoile sous un nouveau jour.

## Trois soirées de festivités

Le festival se déroulera sur trois soirées exceptionnelles :
- **Vendredi 29 mai** : soirée d'ouverture avec illuminations simultanées
- **Samedi 30 mai** : journée complète d'animations et visites
- **Dimanche 31 mai** : clôture en beauté

## Nouveautés 2026

Parmi les nouveautés, un parcours immersif en réalité augmentée sera proposé dans plusieurs sites majeurs, permettant de visualiser les monuments tels qu'ils étaient à l'époque de leur construction.`,
      contentEn: `# Pierres en Lumières 2026: an exceptional programme

The 2026 edition of the **Pierres en Lumières** festival promises to be the most ambitious ever organised in Normandy.

## More than 500 sites open

This year, over 500 heritage sites will open their doors across the five Norman départements. From thousand-year-old abbeys to Renaissance châteaux and half-timbered manor houses, Norman heritage reveals itself in a brand new light.

## Three evenings of festivities

The festival will take place over three exceptional evenings:
- **Friday 29 May**: opening night with simultaneous illuminations
- **Saturday 30 May**: a full day of activities and visits
- **Sunday 31 May**: a stunning finale

## What's new in 2026

Among the highlights, an immersive augmented-reality trail will be offered at several major sites, letting visitors see monuments as they looked when first built.`,
      coverImage: "/images/seed/news-programme.jpg",
      publishedAt: new Date("2026-02-15T10:00:00"),
    },
    {
      titleFr: "Les bénévoles au cœur du festival",
      titleEn: "Volunteers at the heart of the festival",
      slug: "benevoles-coeur-festival",
      excerptFr: "Rencontre avec les bénévoles qui font vivre Pierres en Lumières chaque année.",
      excerptEn: "Meet the volunteers who bring Pierres en Lumières to life every year.",
      contentFr: `# Les bénévoles, piliers de Pierres en Lumières

Chaque année, plus de **2 000 bénévoles** se mobilisent pour faire vivre le festival Pierres en Lumières. Portrait de ces passionnés du patrimoine.

## Marie, guide à l'Abbaye de Jumièges

"Je participe depuis la première édition. Voir les yeux des visiteurs s'illuminer quand ils découvrent l'abbaye de nuit, c'est magique."

## Pierre, technicien lumière à Rouen

"Éclairer la cathédrale, c'est un défi technique incroyable. Chaque pierre a sa propre couleur, sa propre texture. Il faut respecter le monument tout en le magnifiant."

## Rejoignez l'aventure

Les inscriptions pour les bénévoles de l'édition 2026 sont ouvertes. [Inscrivez-vous ici](/inscription).`,
      contentEn: `# Volunteers, the pillars of Pierres en Lumières

Every year, more than **2,000 volunteers** come together to bring the Pierres en Lumières festival to life. Portraits of these heritage enthusiasts.

## Marie, guide at Jumièges Abbey

"I've taken part since the very first edition. Seeing visitors' eyes light up when they discover the abbey at night — it's pure magic."

## Pierre, lighting technician in Rouen

"Lighting the cathedral is an incredible technical challenge. Every stone has its own colour, its own texture. You have to respect the monument while making it shine."

## Join the adventure

Registrations for 2026 volunteers are now open. [Sign up here](/inscription).`,
      coverImage: "/images/seed/news-benevoles.jpg",
      publishedAt: new Date("2026-03-01T14:00:00"),
    },
    {
      titleFr: "Accessibilité : un festival pour tous",
      titleEn: "Accessibility: a festival for everyone",
      slug: "accessibilite-festival-pour-tous",
      excerptFr:
        "Le festival renforce son engagement en faveur de l'accessibilité avec de nouvelles initiatives pour l'édition 2026.",
      excerptEn:
        "The festival reinforces its commitment to accessibility with new initiatives for the 2026 edition.",
      contentFr: `# Un festival accessible à tous

Pierres en Lumières 2026 renforce son engagement pour l'**accessibilité universelle**.

## Parcours PMR

De nombreux sites proposent désormais des parcours adaptés aux personnes à mobilité réduite. Repérez-les grâce au pictogramme dédié sur notre carte interactive.

## Audiodescription

Pour la première fois, des parcours en audiodescription seront disponibles dans 50 sites, permettant aux personnes malvoyantes de profiter pleinement de l'expérience.

## Langue des signes

Des visites en langue des signes française (LSF) seront proposées dans les sites majeurs de chaque département.

Consultez la liste complète des sites accessibles sur notre [page événements](/evenements?accessible=true).`,
      contentEn: `# A festival accessible to all

Pierres en Lumières 2026 strengthens its commitment to **universal accessibility**.

## Wheelchair-friendly routes

Many sites now offer routes adapted for visitors with reduced mobility. Spot them with the dedicated icon on our interactive map.

## Audio description

For the first time, audio-described tours will be available at 50 sites, allowing visually impaired visitors to fully enjoy the experience.

## Sign language

Tours in French Sign Language (LSF) will be offered at major sites in each département.

See the full list of accessible sites on our [events page](/evenements?accessible=true).`,
      coverImage: "/images/seed/news-accessibilite.jpg",
      publishedAt: new Date("2026-03-10T09:00:00"),
    },
  ]

  for (const article of articles) {
    await prisma.news.create({ data: { ...article, published: true } })
  }
  console.log(`${articles.length} news articles seeded.`)
}

const seedPartners = async () => {
  const partners = [
    {
      nameFr: "Région Normandie",
      nameEn: "Normandy Region",
      logo: "/images/partners/normandie.png",
      website: "https://www.normandie.fr",
      order: 1,
    },
    {
      nameFr: "Fondation du Patrimoine",
      nameEn: "Fondation du Patrimoine",
      logo: "/images/partners/fondation-patrimoine.png",
      website: "https://www.fondation-patrimoine.org",
      order: 2,
    },
    {
      nameFr: "Département du Calvados",
      nameEn: "Calvados Department",
      logo: "/images/partners/calvados.png",
      website: "https://www.calvados.fr",
      order: 3,
    },
    {
      nameFr: "Département de l'Eure",
      nameEn: "Eure Department",
      logo: "/images/partners/eure.png",
      website: "https://www.eure.fr",
      order: 4,
    },
    {
      nameFr: "Département de la Manche",
      nameEn: "Manche Department",
      logo: "/images/partners/manche.png",
      website: "https://www.manche.fr",
      order: 5,
    },
    {
      nameFr: "Département de l'Orne",
      nameEn: "Orne Department",
      logo: "/images/partners/orne.png",
      website: "https://www.orne.fr",
      order: 6,
    },
  ]

  for (const partner of partners) {
    await prisma.partner.create({ data: partner })
  }
  console.log(`${partners.length} partners seeded.`)
}

const seedRegistrationLinks = async () => {
  // Links belong to the current edition: the latest saved one, or the code default.
  const editionYear = (await prisma.edition.findFirst({ orderBy: { year: "desc" } }))?.year ?? 2027
  const links = [
    {
      department: Department.CALVADOS,
      url: "https://www.calvados.fr/inscriptions-pierres-en-lumieres-2027",
      order: 0,
    },
    {
      department: Department.MANCHE,
      url: "https://cdt50.tourinsoft.com/questionnaire-web/f99a548f-d81d-4b85-88d7-19bb1890be46/880db0de-035c-4a72-b624-3c59583d89b5/add.aspx",
      order: 1,
    },
    {
      department: Department.SEINE_MARITIME,
      url: "https://cdt76.tourinsoft.com/questionnaire-web/5a3bd788-7a26-4c5d-a43b-84aa0601d079/bee7ea8f-7919-44a0-8e18-0587dd501e1a/add.aspx",
      order: 2,
    },
    {
      department: Department.EURE,
      url: "https://cdt27.tourinsoft.com/questionnaire-web/1e94fd18-0214-4957-a60c-774f4fd8b96a/e0f9b87b-c144-40ae-b8fd-b507aa482e86/add.aspx",
      order: 3,
    },
    {
      department: Department.ORNE,
      url: "https://cdt61.tourinsoft.com/questionnaire-web/5f158b44-ccd9-47a4-8417-69b46f0c9ee4/9c7ace09-7dee-4bc2-b872-4590a6e46213/add.aspx",
      order: 4,
    },
  ]

  for (const link of links) {
    await prisma.registrationLink.upsert({
      where: { editionYear_department: { editionYear, department: link.department } },
      update: { url: link.url, order: link.order },
      create: { ...link, editionYear },
    })
  }
  console.log(`${links.length} registration links seeded.`)
}

const seedPages = async () => {
  const pages = [
    {
      titleFr: "Le Festival Pierres en Lumières",
      titleEn: "The Pierres en Lumières Festival",
      slug: "festival",
      contentFr: `# Le Festival Pierres en Lumières

Pierres en Lumières est un événement festif et culturel, gratuit et ouvert à tous, qui met en valeur le patrimoine normand à travers des illuminations, animations, visites et expositions.

Né en 2009 en Orne, le festival s'est progressivement étendu à tous les départements normands depuis 2015. Chaque année, les 29, 30 et 31 mai, plus de 500 sites patrimoniaux ouvrent leurs portes gratuitement pour faire découvrir la richesse du patrimoine normand. Des châteaux illuminés aux abbayes en fête, des manoirs aux sites industriels, c'est toute la Normandie qui se met en lumière.

L'événement est organisé par la Région Normandie en partenariat avec les cinq départements normands et la Fondation du Patrimoine.

## Le Calvados

Le département du Calvados participe activement à Pierres en Lumières avec de nombreux sites ouverts chaque année. Des plages du Débarquement à la campagne du Pays d'Auge, le patrimoine calvadosien se révèle sous un nouveau jour.

Les visiteurs peuvent découvrir des sites emblématiques comme l'Abbaye de Grandouet, le château de Falaise ou encore les manoirs du Pays d'Auge, tous illuminés et animés pour l'occasion.

**Contact :** pierresenlumieres@calvados.fr

![Abbaye de Grandouet illuminée lors de Pierres en Lumières](https://pierresenlumieres.fr/backend/assets/a62f7bb3-4811-4140-9fab-23bcac8ce0d4?key=webp&width=1600&format=webp&quality=70)

## L'Eure

L'Eure, terre d'impressionnisme et de patrimoine médiéval, propose un parcours riche entre châteaux, abbayes et jardins remarquables.

Le département met en lumière ses trésors architecturaux : la Bibliothèque de Verneuil, l'abbaye du Bec-Hellouin, la collégiale de Vernon et bien d'autres sites d'exception.

**Contact :** patrimoines@eure.fr

![Bibliothèque de Verneuil illuminée](https://pierresenlumieres.fr/backend/assets/f656191a-c2d3-4852-b431-d371ead98a42?key=webp&width=1600&format=webp&quality=70)

## La Manche

Du Mont-Saint-Michel aux ports du Cotentin, la Manche offre un patrimoine maritime et religieux exceptionnel.

Le département propose des parcours nocturnes à travers ses sites les plus remarquables : le Château de Pirou, les forts Vauban, le phare de Gatteville et les charmants villages du Val de Saire.

**Contact :** patrimoine@manche.fr

![Château de Pirou illuminé de nuit](https://pierresenlumieres.fr/backend/assets/e23a2c17-3cd1-433d-b7c5-3c8ae778f671?key=webp&width=1600&format=webp&quality=70)

## L'Orne

Le département de l'Orne, avec ses haras, ses forêts et ses manoirs, propose une immersion dans la Normandie authentique.

Le Domaine de Prestal, le Haras du Pin surnommé le "Versailles du cheval", et les nombreux manoirs du Perche sont autant de sites qui participent chaque année à cette grande fête du patrimoine.

**Contact :** jamet.juliette@orne.fr - Tél : 02 33 81 23 00

![Domaine de Prestal illuminé lors de Pierres en Lumières](https://pierresenlumieres.fr/backend/assets/fe2a25b5-1c4e-450d-8a59-ae76bdbca036?key=webp&width=1600&format=webp&quality=70)

## La Seine-Maritime

De Rouen au pays de Caux, la Seine-Maritime dévoile un patrimoine industriel, religieux et maritime d'une richesse incomparable.

La cathédrale de Rouen, l'abbaye de Jumièges, le palais Bénédictine de Fécamp et les falaises d'Étretat font partie des sites incontournables de cette édition.

**Contact :** patrimoine@seinemaritime.fr

![Patrimoine de la Seine-Maritime](https://pierresenlumieres.fr/backend/assets/5a954400-7309-49e2-b0f1-d5994d61a362?key=webp&width=1600&format=webp&quality=70)

## La Fondation du Patrimoine

La [Fondation du Patrimoine](https://www.fondation-patrimoine.org/fondation-du-patrimoine/normandie/presentation) est partenaire historique de Pierres en Lumières. Elle contribue à la sauvegarde et à la valorisation du patrimoine de proximité partout en France.

Grâce à son réseau de bénévoles et de mécènes, la Fondation soutient chaque année des centaines de projets de restauration en Normandie. Elle accompagne les propriétaires de monuments historiques et de patrimoine vernaculaire dans leurs démarches de préservation.`,
      contentEn: `# The Pierres en Lumières Festival

Pierres en Lumières is a festive and cultural event, free and open to all, celebrating Norman heritage through illuminations, activities, tours and exhibitions.

Born in 2009 in the Orne département, the festival has gradually expanded to every Norman département since 2015. Each year, on 29, 30 and 31 May, more than 500 heritage sites open their doors free of charge to showcase the richness of Norman heritage. From illuminated châteaux to abbeys in celebration, from manor houses to industrial sites, all of Normandy lights up.

The event is organised by the Normandy Region in partnership with the five Norman départements and the Fondation du Patrimoine.

## Calvados

The Calvados département takes an active part in Pierres en Lumières, with many sites open each year. From the D-Day beaches to the rolling countryside of the Pays d'Auge, Calvados heritage appears in a whole new light.

Visitors can discover iconic sites such as the Abbaye de Grandouet, the château of Falaise and the manors of the Pays d'Auge, all illuminated and brought to life for the occasion.

**Contact:** pierresenlumieres@calvados.fr

![Abbaye de Grandouet illuminated during Pierres en Lumières](https://pierresenlumieres.fr/backend/assets/a62f7bb3-4811-4140-9fab-23bcac8ce0d4?key=webp&width=1600&format=webp&quality=70)

## Eure

The Eure, land of Impressionism and medieval heritage, offers a rich journey between châteaux, abbeys and remarkable gardens.

The département highlights its architectural treasures: the Verneuil Library, the Abbey of Bec-Hellouin, the Collegiate Church of Vernon and many other exceptional sites.

**Contact:** patrimoines@eure.fr

![Verneuil Library illuminated](https://pierresenlumieres.fr/backend/assets/f656191a-c2d3-4852-b431-d371ead98a42?key=webp&width=1600&format=webp&quality=70)

## Manche

From Mont-Saint-Michel to the ports of the Cotentin, the Manche offers outstanding maritime and religious heritage.

The département proposes nighttime trails through its most remarkable sites: the Château de Pirou, the Vauban forts, the Gatteville lighthouse and the charming villages of the Val de Saire.

**Contact:** patrimoine@manche.fr

![Château de Pirou illuminated at night](https://pierresenlumieres.fr/backend/assets/e23a2c17-3cd1-433d-b7c5-3c8ae778f671?key=webp&width=1600&format=webp&quality=70)

## Orne

The Orne département — with its stud farms, forests and manor houses — offers an immersion in authentic Normandy.

The Domaine de Prestal, the Haras du Pin (nicknamed "the Versailles of the horse"), and the many manors of the Perche are among the sites that take part each year in this great heritage celebration.

**Contact:** jamet.juliette@orne.fr — Tel: +33 2 33 81 23 00

![Domaine de Prestal illuminated during Pierres en Lumières](https://pierresenlumieres.fr/backend/assets/fe2a25b5-1c4e-450d-8a59-ae76bdbca036?key=webp&width=1600&format=webp&quality=70)

## Seine-Maritime

From Rouen to the Pays de Caux, Seine-Maritime reveals industrial, religious and maritime heritage of unparalleled richness.

Rouen Cathedral, Jumièges Abbey, the Bénédictine Palace in Fécamp and the cliffs of Étretat are among the must-see sites of this edition.

**Contact:** patrimoine@seinemaritime.fr

![Seine-Maritime heritage](https://pierresenlumieres.fr/backend/assets/5a954400-7309-49e2-b0f1-d5994d61a362?key=webp&width=1600&format=webp&quality=70)

## The Fondation du Patrimoine

The [Fondation du Patrimoine](https://www.fondation-patrimoine.org/fondation-du-patrimoine/normandie/presentation) is a long-standing partner of Pierres en Lumières. It contributes to safeguarding and promoting local heritage throughout France.

Thanks to its network of volunteers and patrons, the Foundation supports hundreds of restoration projects in Normandy each year. It assists the owners of listed monuments and vernacular heritage in their preservation efforts.`,
    },
    {
      titleFr: "Inscrivez votre événement",
      titleEn: "Register your event",
      slug: "inscription",
      contentFr: `# Inscrivez votre événement

Vous êtes propriétaire ou gestionnaire d'un site patrimonial en Normandie ? Participez à Pierres en Lumières !

## Découvrez le festival en vidéo

[Pierres en Lumières 2025 - Retour en images](https://www.youtube.com/embed/AHnGhy1o0pA)

## Critères de participation

- Être un site patrimonial situé en Normandie
- Proposer au moins une animation, visite ou illumination pendant le festival
- S'engager à respecter la charte du festival
- Assurer la sécurité des visiteurs

## Dates limites

Chaque département fixe sa date limite d'inscription ; elle est indiquée sur son formulaire.`,
      contentEn: `# Register your event

Are you the owner or manager of a heritage site in Normandy? Take part in Pierres en Lumières!

## Discover the festival on video

[Pierres en Lumières 2025 — highlights](https://www.youtube.com/embed/AHnGhy1o0pA)

## Eligibility criteria

- Be a heritage site located in Normandy
- Offer at least one activity, tour or illumination during the festival
- Commit to following the festival's charter
- Ensure visitor safety

## Deadlines

Each département sets its own registration deadline, shown on its form.`,
    },
    {
      titleFr: "Mentions légales",
      titleEn: "Legal notice",
      slug: "mentions-legales",
      contentFr: `# Mentions légales

## Éditeur du site

Le site pierresenlumieres.fr est édité par la Région Normandie, en partenariat avec les cinq départements normands et la Fondation du Patrimoine.

**Région Normandie**
Abbaye aux Dames
Place Reine Mathilde
CS 50523
14035 Caen Cedex

## Hébergement

Ce site est hébergé par Vercel Inc., 340 S Lemon Ave #4133, Walnut, CA 91789, USA.

## Propriété intellectuelle

L'ensemble des contenus (textes, images, vidéos) présents sur ce site sont protégés par le droit d'auteur. Toute reproduction sans autorisation préalable est interdite.

## Données personnelles

Conformément au RGPD, vous disposez d'un droit d'accès, de rectification et de suppression de vos données personnelles. Pour exercer ce droit, contactez-nous à : rgpd@normandie.fr

## Cookies

Ce site utilise des cookies techniques nécessaires à son fonctionnement. Aucun cookie publicitaire n'est utilisé.`,
      contentEn: `# Legal notice

## Website publisher

The website pierresenlumieres.fr is published by the Normandy Region, in partnership with the five Norman départements and the Fondation du Patrimoine.

**Région Normandie**
Abbaye aux Dames
Place Reine Mathilde
CS 50523
14035 Caen Cedex, France

## Hosting

This website is hosted by Vercel Inc., 340 S Lemon Ave #4133, Walnut, CA 91789, USA.

## Intellectual property

All content (text, images, videos) published on this website is protected by copyright. Any reproduction without prior authorisation is prohibited.

## Personal data

In accordance with GDPR, you have the right to access, rectify and erase your personal data. To exercise this right, contact us at: rgpd@normandie.fr

## Cookies

This website uses technical cookies required for its operation. No advertising cookies are used.`,
    },
    {
      titleFr: "Déclaration d'accessibilité",
      titleEn: "Accessibility statement",
      slug: "accessibilite",
      contentFr: `# Déclaration d'accessibilité

Pierres en Lumières s'engage à rendre son site internet accessible conformément à l'article 47 de la loi n° 2005-102 du 11 février 2005.

## État de conformité

Ce site est **non conforme** avec le référentiel général d'amélioration de l'accessibilité (RGAA), version 4.1. Aucun audit de conformité n'a encore été réalisé.

## Contenus non accessibles

- Certaines images importées depuis des sources externes peuvent ne pas disposer d'alternatives textuelles optimales.
- La carte interactive dispose d'une accessibilité limitée pour les utilisateurs de lecteurs d'écran.

## Mesures d'accessibilité mises en œuvre

- Lien d'évitement vers le contenu principal
- Navigation complète au clavier
- Hiérarchie de titres cohérente
- Zones de navigation identifiées (landmarks ARIA)
- Ratios de contraste conformes (minimum 4.5:1)
- Alternatives textuelles sur les images
- Formulaires avec étiquettes associées
- Fil d'Ariane sur les pages de détail
- Respect du paramètre prefers-reduced-motion

## Retour d'information et contact

Si vous n'arrivez pas à accéder à un contenu ou à un service, vous pouvez contacter le responsable du site pour être orienté vers une alternative accessible ou obtenir le contenu sous une autre forme. Contactez-nous via notre [formulaire de contact](/fr/contact).

## Voies de recours

Si vous constatez un défaut d'accessibilité vous empêchant d'accéder à un contenu ou une fonctionnalité du site, que vous nous le signalez et que vous ne parvenez pas à obtenir une réponse de notre part, vous êtes en droit de faire parvenir vos doléances ou une demande de saisine au Défenseur des droits.

Dernière mise à jour : mars 2026`,
      contentEn: `# Accessibility statement

Pierres en Lumières is committed to making its website accessible in accordance with Article 47 of French Law No. 2005-102 of 11 February 2005.

## Conformity status

This website is **non-conformant** with the General Reference for Digital Accessibility Improvement (RGAA), version 4.1. No conformity audit has been conducted yet.

## Non-accessible content

- Some externally sourced images may lack optimal text alternatives.
- The interactive map has limited accessibility for screen reader users.

## Accessibility measures implemented

- Skip link to main content
- Complete keyboard navigation
- Consistent heading hierarchy
- Identified navigation zones (ARIA landmarks)
- Compliant contrast ratios (minimum 4.5:1)
- Text alternatives for images
- Forms with associated labels
- Breadcrumbs on detail pages
- Respect for prefers-reduced-motion setting

## Feedback and contact

If you are unable to access content or a service, you can contact the site administrator to be directed to an accessible alternative or to obtain the content in another format. Contact us via our [contact form](/en/contact).

## Legal recourse

If you encounter an accessibility problem preventing you from accessing content or a site feature, report it to us, and you are unable to obtain a response, you have the right to file a complaint with the Defender of Rights (Défenseur des droits).

Last updated: March 2026`,
    },
  ]

  for (const page of pages) {
    await prisma.page.create({ data: page })
  }
  console.log(`${pages.length} pages seeded.`)
}

const seedAdminUser = async () => {
  const adminEmail = "admin@pierresenlumieres.fr"
  const adminName = "Admin Pierres en Lumières"

  // Create admin whitelist entry
  await prisma.adminUser.create({
    data: { email: adminEmail, name: adminName },
  })

  // Create corresponding Better Auth user for magic link login
  await prisma.user.create({
    data: {
      email: adminEmail,
      name: adminName,
      emailVerified: true,
    },
  })

  console.log("Admin user seeded.")
}

// Everything off until an editor opens /admin/festival/reglages.
const seedSiteSettings = async () => {
  await prisma.siteSetting.upsert({
    where: { key: "pass-patrimoine" },
    update: {},
    create: { key: "pass-patrimoine", value: { passEnabled: false, bannerEnabled: false } },
  })
  console.log("Site settings seeded.")
}

const main = async () => {
  console.log("Starting seed...")
  await clearDatabase()
  await seedEditions()
  await seedEvents()
  await seedTourinsoftEvents()
  await seedPastEvents()
  await seedThemes()
  await seedNews()
  await seedPartners()
  await seedRegistrationLinks()
  await seedPages()
  await seedAdminUser()
  await seedSiteSettings()
  console.log("Seed complete.")
}

main()
  .catch((e) => {
    console.error("Seed failed:", e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
