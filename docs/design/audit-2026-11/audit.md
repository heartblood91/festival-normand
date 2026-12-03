# Audit design — site public Pierres en Lumières

Novembre 2026 · branche `audit/design-2026-11` · code audité : commit `7ba81b1` · données : copie de la production (18ᵉ édition, 21–23 mai 2027 ; accueil en mode « à venir », six mois avant l'édition)

**Pour qui ?** Cédric lit §0, §2 et §6 (les décisions). L'agent qui implémente lit §3 (fondations), §4 (constats page par page) et §5 (tickets). Les numéros de ligne valent pour le commit `7ba81b1`. Après la phase A de la spec de la page événement, chercher par classe plutôt que par numéro.

## Sommaire

0. [L'essentiel](#0-lessentiel)
1. [Contexte, méthode, limites](#1-contexte-méthode-limites)
2. [Pourquoi le site paraît encombré](#2-pourquoi-le-site-paraît-encombré)
3. [Fondations](#3-fondations) : typographie, couleurs, espacement, composants, mouvement, densité, mobile, RGAA
4. [Page par page](#4-page-par-page)
5. [Backlog priorisé](#5-backlog-priorisé)
6. [Questions pour Cédric](#6-questions-pour-cédric)

Annexes : [A — Index des captures](#annexe-a--index-des-captures) · [B — Commandes de vérification](#annexe-b--commandes-de-vérification)

---

## 0. L'essentiel

L'identité visuelle est forte et doit rester : la nuit bleu encre, l'ambre, les titres en Fraunces, la frise de Bayeux, le ruban du Millénaire, la comète « 1066 ». Aucune page n'est ratée ; le problème est l'empilement.

- **Le haut de page est lourd.** Sur un portable (1366×768), le visiteur traverse 249 px de bandeaux avant le premier contenu : ruban, barre utilitaire, barre de navigation, frise.
- **Chaque section empile des couches.** Un repère « ¶ 0N », un grand titre italique, un ou deux filets, des boîtes, un halo et une animation.
- **Les informations utiles sont les moins lisibles.** Le lieu, la date et l'heure sont écrits en Cormorant italique léger ou en petites capitales mono de 12 px.

Trois leviers, dans la ligne de la spec de la page événement (branche `design/event-page-v2`), étendus à tout le site public :

1. **Lire.**
   - Inter pour tout texte de lecture et toute donnée : 13 px minimum, sans capitales forcées.
   - Fraunces pour les titres.
   - Cormorant seulement dans les habillages (le ruban).

   C'est la question Q5 de la spec (étendre ses règles à tout le site) : je recommande oui.
2. **Respirer.**
   - Un en-tête de 65 px une fois collé.
   - Un seul conteneur et un en-tête de page compact.
   - Un seul filet par section et des listes sans boîtes.
   - Un accueil ramené de 7,8 à 4 écrans.
3. **Se calmer.** Le mouvement ne sert plus qu'à confirmer une action. La comète et la frise restent telles quelles.

Avant tout le reste, un **bloquant** d'accessibilité se corrige en une heure : les liens d'évitement n'apparaissent jamais (CHR-01).

### Les 10 constats principaux

| # | Sévérité | Constat | Détail |
|---|---|---|---|
| 1 | Bloquant | Les liens d'évitement restent invisibles au clavier, sur toutes les pages, admin compris. La classe `.sr-only` maison ajoute `clip: rect(0,0,0,0)`, que `focus:not-sr-only` ne retire pas. Les tests e2e passent quand même. | CHR-01 |
| 2 | Majeur | 249 px d'en-tête et de bandeaux à 1366 px (214 px à 390 px). Une fois collé, l'en-tête garde 132 px et masque titres et focus. | CHR-02 |
| 3 | Majeur | La lecture et les données sont en Cormorant italique léger ou en mono 12 px capitales : 49 `font-serif` dans 31 fichiers, 47 textes de moins de 13 px sur l'accueil. | §3.1 |
| 4 | Majeur | L'accueil fait 5 997 px (7,8 écrans) pour 4 événements : 4 chemins vers le programme, une citation, des repères « ¶ 0N ». | ACC-01 |
| 5 | Majeur | Programme : aucun événement visible sans défiler, deux champs de recherche, une barre de filtres en boîte dont l'effet « collant » ne fonctionne pas. | PRG-01 à PRG-03 |
| 6 | Majeur | Focus : 90 `outline-none` remplacent le contour global par des anneaux à ≈2,8:1 ; bordures de champs à ≈2:1. | §3.2, T02 |
| 7 | Majeur | Des boîtes partout, et sept effets animés : halo, soulèvement, apparition décalée, révélation au défilement, fondu de page, compteurs qui défilent, pastille qui pulse. | §3.4, §3.5 |
| 8 | Majeur | Les menus de filtres et les suggestions de ville ne se pilotent ni aux flèches ni avec Échap. | PRG-03, PRG-04 |
| 9 | Majeur | Le menu mobile, les fenêtres et les cookies sortent de la palette du site (ambre `#f59e0b`, ardoise, Playfair), avec « Close » en anglais. Le bandeau cookies couvre 52 % d'un écran mobile. | CHR-06, BAN-02 |
| 10 | Majeur | Le lien du ruban mène à une page Millénaire sans événement ni explication. Contenus périmés : dates 2026 sur la page Le festival, date d'inscription 2025. | THE-01, PAG-02 |

### À garder absolument

- **Les signatures visuelles.**
  - Le ruban du Millénaire, la frise de Bayeux et son titulus, la comète « 1066 » (CHR-07).
  - La palette nuit et ambre : texte crème à 16:1, ambre à 7,9:1.
  - Fraunces pour les titres ; le h1 de l'accueil avec « Lumières » en italique ambre.
- **Les acquis d'accessibilité.**
  - Le mode contraste renforcé et le respect de `prefers-reduced-motion`.
  - Le bandeau Pass Patrimoine qui rend le focus quand on le ferme.
  - Les filtres en `aria-pressed` et le compteur de résultats en `aria-live`.
  - Le schéma « champ obligatoire » du questionnaire.
  - Les alternatives textuelles de la carte.
  - Les cibles de 44 px sur écran tactile (`globals.css:169–198`).
  - Le style de focus du lien du ruban.

### Ordre de mise en œuvre

1. **Prérequis :** la phase A de la spec événement, étapes A1 à A4 (jetons, en-tête de 65 px, `lib/utils.ts`, `lib/ui/classes.ts`).
2. **Lot 1** (T01–T07, T35) : accessibilité et fondations transverses. C'est le plus gros gain pour le moins d'effort.
3. **Lot 2** (T08–T12) : composants partagés.
4. **Lot 3** (T13–T34) : page par page.

---

## 1. Contexte, méthode, limites

### Ce qui a été vu

- **Code :** commit `7ba81b1`.
- **Données :** copie de la production servie en local, en lecture seule.
  - 4 événements publiés pour 2027, tous dans le Calvados, dont un doublon à Pontécoulant.
  - 409 événements d'éditions passées.
- **Fenêtres :** 1920×1080, 1366×768 et 390×844 dans Chromium sans interface.
- **Contrôles complémentaires :** un parcours entièrement au clavier et un rendu avec `prefers-reduced-motion: reduce`.

### Limites

- **Vus seulement dans le code** (impossibles à reproduire avec ces données) : les modes « bilan » et « en cours » de l'accueil, le questionnaire et la galerie.
- **Reconstitutions.** Les bandeaux Pass Patrimoine (désactivé) et cookies sont rendus d'après le code ; les captures `30-reconstitution-*` sont signalées comme telles.
- **Vidéo de l'accueil.** La source est vide dans ces données, on voit l'affiche. Le constat ACC-11 est donc conditionnel.
- **Mouvement réduit.** Le rendu final est identique à `01-home-1366-fold`, d'où l'absence de capture dédiée.
- **Hors périmètre :** la page événement et « Mon parcours » (carnet), en refonte par un autre agent.
  - Fichiers à ne pas toucher depuis ce backlog :
    - `app/[locale]/(public)/evenement/[slug]/page.tsx` et `components/event-detail/*` ;
    - `components/travel-book/favorite-button.tsx` ;
    - `components/media/lightbox.tsx` et `lib/ui/use-swipe.ts` ;
    - `components/gallery/gallery-grid.tsx` ;
    - `lib/map/markers.ts`, `lib/geo/*` et `components/events/nearby-button.tsx` (étape A6) ;
    - les encarts `fundraising-callout.tsx` et `pass-patrimoine-callout.tsx` ;
    - `components/news/markdown-content.tsx` : la spec y ajoute une variante de lecture, le rendu par défaut ne change pas ;
    - `components/home/editorial/home-travel-book.tsx`, les pages carnet et parcours, `admin/preview/event`.
  - Pendant la phase A : `components/layout/header.tsx`, `components/events/filter-bar.tsx:281`, `app/globals.css`, `lib/utils.ts`, `lib/ui/classes.ts`.
- **Audit précédent :** `docs/reports/design-audit.md` (D1, 10 novembre 2026, code `6b2ae78`), captures dans `docs/screenshots/design/before/`. Celui-ci le prolonge après les ajouts de novembre (Millénaire, Pass Patrimoine, thématiques).

### Sévérités

- **Bloquant :** empêche une partie des visiteurs d'accomplir une tâche, ou non-conformité RGAA nette sur un parcours principal.
- **Majeur :** gêne réelle pour tous, ou non-conformité RGAA hors parcours principal.
- **Mineur :** incohérence ou finition.

Chaque constat suit le format `#### ID · Sévérité · Titre`, puis **Capture**, **Constat**, **Pourquoi ça gêne** et **Correctif**. Les captures sont dans [`screenshots/`](screenshots/).

### Notes pour la spec de la page événement

À transmettre au responsable de la branche `design/event-page-v2` :

1. **Lien d'évitement.** La §9 le dit « inchangé », mais il est invisible (CHR-01). La correction touche `globals.css` (le bloc `.sr-only` maison) et `skip-nav.tsx`. Elle est indépendante de la phase A et peut passer avant.
2. **Barre de filtres collante.** L'étape A2 (`filter-bar.tsx:281` → `sticky top-(--header-offset)`) et le test « Filter bar flush » (§11.3) échoueront tels quels.
   - L'élément collant est l'enfant d'un conteneur à peine plus haut que lui (`filter-bar.tsx:279`, lui-même dans `div.mb-6` à `evenements/page.tsx:220–230`) : il n'a aucune course.
   - Voir PRG-03, option A (retirer le collant) ou option B (restructurer).
3. **Fil d'Ariane.** Celui de la §5.2 devient un composant partagé, `components/editorial/breadcrumb.tsx`, utilisé aussi par l'actualité, les pages classiques et la thématique.
4. **Sections.** Le composant `Section` (§3.3) généralise `EventSection` avec un chapô et une action. On peut fusionner les deux si la spec le préfère.
5. **Texte riche.** La spec interdit de modifier le rendu par défaut de `MarkdownContent` pendant son chantier. Une fois l'étape C5 livrée, ce document le fait évoluer vers les règles de la variante de lecture, avec des titres h2 et h3 (ART-02, T11). Ses seuls utilisateurs restants sont l'actualité, les pages classiques, la thématique et l'aperçu admin des actualités.
6. **Questions ouvertes.** Q5 (étendre au site) : ce document répond oui et détaille l'extension. Q7 (ruban sur mobile) : proposition en CHR-02.
7. **`lib/ui/classes.ts`.** Ce document y ajoute `CONTAINER`, `CHIP` et `CHIP_SELECTED`.
8. **Aperçu du programme de l'accueil.** `programme-teaser.tsx` disparaît (ACC-03). La ligne du §6.2 de la spec qui le cite devient sans objet ; les cartes de l'accueil reprennent `EventListCard`, donc le bouton `icon` du parcours.
9. **Langue perdue.** `nearby-button.tsx:74` et `:90` poussent `/evenements?…` sans la langue, comme les autres contrôles du programme (PRG-04). L'étape A6 touche ce fichier : y importer `useRouter` de `@/lib/i18n/routing` au passage.
10. **Bulle de la carte.** L'étape A8 déplace `popupHtml` tel quel dans `lib/map/markers.ts`, avec `#1e293b` et `#f59e0b`. La bulle du programme est restylée localement (PRG-06) ; la spec peut aligner celle de la page événement sur les mêmes valeurs. Les marqueurs de la page événement gardent aussi l'ancien ambre : `#f59e0b` et `rgba(245,158,11,0.55)` dans `event-map.tsx:112` et `:117`, et le contour et le halo de `.pel-map-target` (`globals.css:230–246`), dont `event-map.tsx:52` est le seul utilisateur. A8 peut les passer à `#f0904a` ; ce backlog n'y touche pas.

---

## 2. Pourquoi le site paraît encombré

Cédric le résume ainsi : « trop de choses empilées les unes sur les autres ». Les mesures le confirment.

### Mesures, aujourd'hui et cible

| Mesure | Aujourd'hui | Cible |
|---|---|---|
| Hauteur des bandeaux au chargement, 1366×768 | 249 px (ruban 61 + barre utilitaire 55 + barre de navigation 77 + frise 56) | ≈234 px |
| Hauteur de l'en-tête collé en défilant, 1366 | 132 px | 65 px |
| Hauteur des bandeaux au chargement, 390×844 | 214 px (ruban sur deux lignes 97 + barre 73 + frise 44) | ≈150 px (ruban sur une ligne, CHR-02) |
| Hauteur de l'accueil, 1366 | 5 997 px, soit 7,8 écrans | ≤ 3 000 px |
| Textes de moins de 13 px sur l'accueil | 47 | 0 |
| Textes en capitales forcées sur l'accueil | 40 | 0 |
| `font-serif` (donc Cormorant) dans le périmètre | 49 occurrences, 31 fichiers | 0 hors habillages |
| `italic` dans le périmètre | 59 occurrences, 31 fichiers | les h1 seulement |
| `uppercase` dans le périmètre | 66 occurrences, 31 fichiers | 0 hors habillages |
| `outline-none` dans le périmètre | 90 occurrences, 39 fichiers | seulement sur les cibles en `tabIndex={-1}` et la recherche de l'en-tête (T02) |
| Familles de caractères visibles | 4 (Fraunces, Cormorant, Inter, DM Mono), plus Playfair dans les fenêtres | 3 (Fraunces, Inter, DM Mono pour les compteurs), plus Cormorant dans le ruban |
| Bords gauches différents sur une même page | jusqu'à 3 (page thématique : 43, 299 et 67 px à 1366) | 1 |

Le périmètre compté est celui de l'annexe B : les 71 fichiers `.tsx` du site public que ce backlog peut modifier. Il exclut la page événement, le carnet, l'admin, les habillages (`components/skins`), les primitives `components/ui` partagées avec l'admin et les fichiers réservés à la spec (§1). `markdown-content.tsx` (3 `font-serif`) est traité à part, en T11.

### Six causes

1. **Un haut de page lourd, et une information répétée.**
   - Quatre bandes se suivent : ruban du Millénaire, barre utilitaire (réseaux, contraste, langue, recherche), barre de navigation, frise.
   - La mention « 18ᵉ édition · 21 — 23 mai 2027 » apparaît deux fois au premier écran : sous le logo (`header.tsx:108`) et au-dessus du titre de l'accueil (`hero.tsx:62–69`).
   - Une fois collé, l'en-tête garde la barre utilitaire et occupe 132 px, soit 17 % d'un écran de portable.
2. **Cinq couches par titre de section.** On empile :
   - le filet haut de la section (`border-t`) ;
   - le repère « ¶ 03 — ACTUALITÉS » en mono capitales ;
   - le titre italique de 48 px ;
   - un chapô en Cormorant italique ;
   - le filet bas de `SectionHeading` (`primitives.tsx:59`).

   Deux filets encadrent ainsi chaque titre. S'y ajoutent des fonds alternés (`bg-background` / `bg-ed-bg-deep`) et 80 à 96 px de marge interne en haut et en bas.
3. **Des boîtes partout, avec un halo.** Cartes d'événements, d'actualités et de coups de cœur, nuits, logos de partenaires, barre de filtres, messages : chaque information est encadrée, sur fond `bg-ed-bg-soft`, avec un halo au survol (`ed-halo`). Quand tout est encadré, rien ne ressort.
4. **Quatre voix typographiques, et la plus fragile porte l'essentiel.**
   - Fraunces pour les titres.
   - Cormorant italique léger pour les chapôs, les lieux et les paragraphes.
   - DM Mono en capitales espacées de 12 px pour les dates, les catégories et les repères.
   - Inter pour les boutons.

   Le visiteur cherche un lieu, une date, une heure : ce sont justement les textes en Cormorant italique ou en mono de 12 px.
5. **Tout bouge.**
   - Chaque section apparaît au défilement (`Reveal`, 11 fois sur l'accueil) et chaque page entre en fondu (`template.tsx`).
   - Les cartes arrivent en décalé et se soulèvent au survol.
   - Les chiffres défilent, une pastille pulse, les flèches glissent.

   La comète et la frise, elles, sont discrètes et voulues.
6. **Des répétitions.**
   - Deux champs de recherche sur la page Programme : l'en-tête et la page.
   - Deux titres « Nous écrire » sur la page Contact.
   - « Programme à venir » quatre fois dans la section Normandie.
   - Quatre chemins vers le programme sur l'accueil (deux boutons du héros, les trois nuits, l'aperçu), et deux cartes (Normandie et Programme).
   - La co-organisation dite trois fois : la citation, la note des partenaires et le pied de page.
   - « Trois nuits, c'est maintenant » affiché à J−176, ce qui est faux.

---

## 3. Fondations

Ces règles valent pour tout le site public. Elles reprennent les décisions de la spec de la page événement (§0 et §4) et les étendent. Prérequis : la phase A de la spec, étapes A1 à A4, est livrée. Elle apporte :

- les jetons `--text-ev-label|meta|button|data|body` dans `globals.css` ;
- `extendTailwindMerge` dans `lib/utils.ts` ;
- `lib/ui/classes.ts` (`BUTTON_PRIMARY`, `BUTTON_SECONDARY`, `BUTTON_QUIET`, `ICON_BUTTON`, `HEADING_2`, `HEADING_3`, `FIELD`) ;
- l'en-tête de 65 px avec `--header-offset` et `scroll-padding-top`.

### 3.1 Typographie

**Le problème.** La racine du site public est en Cormorant :

- `app/[locale]/(public)/layout.tsx:27` porte `editorial … font-serif` ;
- `globals.css:66–68` redéfinit `--font-serif` en Cormorant dans `.editorial`.

Tout texte sans classe de police explicite hérite donc d'un Cormorant romain ou italique, et 49 classes `font-serif` le demandent en plus.

**Étape 1, la bascule.**

- `app/[locale]/(public)/layout.tsx:27` : remplacer `font-serif` par `font-sans` et ajouter `data-public-layout` (utile en §3.2).
- `app/[locale]/admin/preview/page/[id]/page.tsx:29` : même remplacement.

Tout texte non classé passe ainsi en Inter.

**Étape 2, le balayage.** Remplacer les motifs du tableau ci-dessous dans les fichiers du périmètre (commande en annexe B). Le rendu cible :

| Rôle | Classes | Remarques |
|---|---|---|
| h1 de page | `text-foreground font-display text-[clamp(2rem,1.2rem+3.4vw,4rem)] leading-[1.05] font-normal tracking-[-0.02em] text-balance italic` | spec §4.2, via `PageHeader` (§3.3) |
| h1 de l'accueil | `text-foreground font-display text-[clamp(2.75rem,8vw,7rem)] leading-[0.95] font-normal tracking-[-0.025em] text-balance`, « Lumières » en `text-primary italic` | l'exception d'identité ; aujourd'hui `clamp(3rem,11vw,9.5rem)`, soit 150 px à 1366 |
| h2 | `HEADING_2` (Fraunces romain 500, 26 puis 32 px) | jamais italique |
| h3 | `HEADING_3` (Inter 600, 18 puis 20 px) | titres de cartes, d'étapes |
| chapô | `text-ed-bone text-ev-body text-pretty md:text-lg/[1.7]` | sous un h1 ou un h2, 65 caractères au plus |
| texte courant | `text-ev-body md:text-lg/[1.7]` | Inter 17 px, interligne 1,7 |
| donnée | `text-ev-data font-medium` | date, horaire, lieu dans un bloc d'information |
| méta | `text-ev-meta text-ed-bone` (ou `text-ed-mute` quand c'est secondaire) | lieu et date sur une carte, date d'article |
| bouton | `BUTTON_PRIMARY`, `BUTTON_SECONDARY`, `BUTTON_QUIET` | Inter 15 px demi-gras, casse normale |
| étiquette | `text-ev-label font-medium` | catégorie, fil d'Ariane, filtres ; 13 px |
| compteur | `font-mono text-[0.8125rem] tabular-nums` | J−176, numéros d'étapes ; DM Mono seulement ici |

**Table de remplacement** (dans le périmètre de l'annexe B) :

| Motif actuel | Remplacement |
|---|---|
| `font-serif text-lg font-light italic` (chapôs : `SectionHeading`, en-têtes de page, héros) | `text-ed-bone text-ev-body text-pretty md:text-lg/[1.7]` |
| `font-serif text-sm italic` (lieux : `event-list-card.tsx:73`…) | `text-ev-meta text-ed-bone` |
| `font-serif text-base` ou `font-serif` seul (paragraphes) | supprimer la classe : le texte hérite d'Inter |
| `font-mono text-xs tracking-[…] uppercase` (dates, méta, intitulés du pied de page) | `text-ev-meta text-ed-mute`, ou `text-ev-label font-medium` pour un intitulé |
| `font-display … italic` sur un h2 ou un h3 | `HEADING_2` ou `HEADING_3` |
| `font-sans text-xs … tracking-[0.14em] uppercase` sur un lien ou un bouton | la constante `BUTTON_*` qui correspond (§3.4) |
| `opacity-75`, `opacity-80`, `opacity-85` sur du texte | une couleur : `text-ed-bone` ou `text-ed-mute` |
| `text-xs` sur un texte lisible | `text-ev-label` (13 px) ou `text-ev-meta` (14 px) |

**Exceptions, à ne pas toucher :**

- `components/skins/**` : le ruban garde Cormorant (`ribbon.tsx:17`) et la frise son titulus ;
- le h1 de l'accueil, Fraunces avec « Lumières » en italique ;
- les compteurs en DM Mono.

**Recette.**

- La commande `grep` de l'annexe B ne renvoie plus `font-serif` ni `uppercase` hors `components/skins/`.
- `e2e/design-states.spec.ts:13` passe avec `MIN_FONT_PX = 13` (aujourd'hui 12). Dans `tinyTexts`, ignorer les éléments dans `[data-millennium-frieze]` : le titulus de la frise fait 12 px (`globals.css:302–318`), il appartient à l'habillage et reste tel quel.
- Aucun texte de moins de 13 px n'est rendu sur l'accueil, la page Programme et un article, à 390 et 1366 px.

### 3.2 Couleurs et contrastes

**Ce qui marche.** La palette nuit et ambre est saine :

| Couleur | Contraste sur `#0a1020` |
|---|---|
| crème `#f4ebd9` | 16:1 |
| os `#dcd4be` | 12,8:1 |
| gris bleu `#8a96b0` | 6,4:1 (5,8:1 sur `#121a30`) |
| ambre `#f0904a` | 7,9:1 |
| texte sur bouton ambre (`#06091a`) | 8,3:1 |

Le mode contraste renforcé (`globals.css:90`) passe tout en blanc, noir et jaune `#fbbf24`.

**Les problèmes :**

1. **Contours de focus.** 90 `outline-none` remplacent le contour global (`globals.css:165–168`, 2 px ambre) par `ring-primary/50`, à ≈2,8:1 contre le fond. C'est sous le seuil de 3:1 (WCAG 1.4.11, RGAA 3.3). Dans `24-kbd-home-tab14-1366`, `24-kbd-home-tab20-1366` et `25-kbd-programme-tab30-1366`, l'élément qui a le focus se voit à peine. Correctif en T02 :
   - retirer `focus-visible:outline-none`, `focus:outline-none`, `focus-visible:ring-*` et `focus:ring-*` des éléments interactifs ;
   - laisser jouer le contour global (spec §4.9) ;
   - garder `outline-none` seulement sur les cibles en `tabIndex={-1}` (`<main>`, le titre de remerciement du questionnaire, les blocs d'erreur) et sur le champ de la recherche de l'en-tête, dont le formulaire porte le contour (CHR-05) ;
   - si un parent en `overflow-hidden` coupe le contour, ajouter `p-1` au parent ou `-outline-offset-2` à l'élément.
2. **Bordures des champs.** Elles sont à `border-white/10` ou `border-primary/30`, soit environ 2:1 : le champ ne se distingue pas du fond. Utiliser `FIELD` (`border-primary/60`, ≈3,5:1).
3. **Opacité sur le texte.** `opacity-75` sur `text-ed-bone` donne une couleur imprévisible selon le fond. Utiliser les jetons `text-ed-bone` et `text-ed-mute`.
4. **Indications de saisie.** `placeholder:text-ed-bone/50` (≈4:1) ressemble à une valeur saisie. Utiliser `placeholder:text-ed-mute`, et ne jamais faire porter une consigne par l'indication de saisie.
5. **Fenêtres hors palette.** Le menu mobile, les fenêtres modales et les listes déroulantes sont rendus en portail, hors de la `div.editorial`. Ils retombent donc sur l'ancienne palette de `:root` :
   - ambre `#f59e0b` et bleu ardoise ;
   - titres en Playfair gras dans le bandeau cookies (`cookie-consent-ui.tsx:31`, `:135`).

   Correctif dans `app/globals.css` :
   - ligne 70, compléter le sélecteur : `html:not(.high-contrast) .editorial,\nhtml:not(.high-contrast):has([data-public-layout]) {` ;
   - ligne 90 : `.high-contrast .editorial,\nhtml.high-contrast:has([data-public-layout]) {`.

   Le bloc `.editorial` de la ligne 66, qui ne touche que la police, ne change pas. Les fenêtres héritent déjà d'Inter par `<body>` (`app/[locale]/layout.tsx:38`). Seuls les deux `font-serif` du bandeau cookies les font passer en Playfair, et le balayage de §3.1 les retire.

   Recette :
   - le menu mobile ouvert a un fond de la famille `#0a1020` et un contour de focus `#f0904a` ;
   - l'admin garde `#f59e0b`.
6. **Couleurs codées en dur.**
   - Carte : `#f59e0b` (`events-map.tsx:129`, `:161`), `#0f172a` (`:149`), et la bulle en `#1e293b`, `#e2e8f0`, `#94a3b8` (`:243–252`).
   - Cookies : `slate-950`, `emerald-500`, `slate-600`.
   - Options du formulaire de contact : `bg-slate-900`.
   - Vidéo YouTube intégrée (`youtube-embed.tsx:38`, `:40`) : l'ancien ambre en `rgba(245,158,11,…)`, en dégradé et en halo.

   Les remplacer par les jetons (`var(--primary)`, `var(--ed-bg-soft)`…). Le ruban garde sa palette propre.

### 3.3 Espacement et mise en page

**Un seul conteneur.** Deux motifs coexistent :

- motif A : marge interne sur la section et `max-w-7xl` à l'intérieur. Bord gauche à 43 px à 1366.
- motif B : `mx-auto max-w-7xl px-4 md:px-6` sur le même élément. Bord gauche à 67 px, aligné sur le logo de l'en-tête.

On garde le motif B partout, via `CONTAINER = "mx-auto w-full max-w-7xl px-4 md:px-6"`. Pour les pages de lecture (article, pages classiques, inscription), le texte prend `max-w-[65ch]` à l'intérieur du conteneur, aligné à gauche. On ne centre pas une colonne étroite dans la page.

**Rythme vertical** (spec §3.4) :

- section : `mx-auto mt-16 w-full max-w-7xl px-4 md:mt-20 md:px-6` ;
- contenu : `border-primary/15 border-t pt-10 md:pt-12` ;
- h2 puis contenu : `mt-6` ;
- sous-blocs : `mt-10`.

Un seul filet par section, en haut. Pas de fond alterné : le fond reste `bg-background` partout, sauf le héros.

**Nouveaux composants.**

`components/editorial/page-header.tsx` : l'en-tête de page compact, sans bandeau de couleur. Le surtitre facultatif (`kicker`) ne sert qu'à la page Thématique (THE-02).

```tsx
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { CONTAINER } from "@/lib/ui/classes"
import { Marker } from "@/components/editorial/primitives"

type PageHeaderProps = {
  title: ReactNode
  /** Short label above the title, only where the title alone is ambiguous (theme page). */
  kicker?: ReactNode
  lede?: ReactNode
  meta?: ReactNode
  children?: ReactNode
  className?: string
}

const PageHeader = ({ title, kicker, lede, meta, children, className }: PageHeaderProps) => (
  <header className={cn(CONTAINER, "pt-6 pb-8 md:pt-8 md:pb-10", className)}>
    {kicker ? <Marker className="mb-3">{kicker}</Marker> : null}
    <h1 className="text-foreground font-display max-w-4xl text-[clamp(2rem,1.2rem+3.4vw,4rem)] leading-[1.05] font-normal tracking-[-0.02em] text-balance italic">
      {title}
    </h1>
    {meta ? <p className="text-ed-bone text-ev-meta mt-3">{meta}</p> : null}
    {lede ? (
      <div className="text-ed-bone text-ev-body mt-4 max-w-[65ch] text-pretty md:text-lg/[1.7]">
        {lede}
      </div>
    ) : null}
    {children ? <div className="mt-6">{children}</div> : null}
  </header>
)

export { PageHeader }
```

`components/editorial/section.tsx` : une section de contenu avec un seul filet. C'est `EventSection` (spec §5.7) étendu d'un chapô et d'une action.

```tsx
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { HEADING_2 } from "@/lib/ui/classes"

type SectionProps = {
  id: string
  title: ReactNode
  lede?: ReactNode
  action?: ReactNode
  className?: string
  children: ReactNode
}

const Section = ({ id, title, lede, action, className, children }: SectionProps) => (
  <section
    aria-labelledby={id}
    className={cn("mx-auto mt-16 w-full max-w-7xl px-4 md:mt-20 md:px-6", className)}
  >
    <div className="border-primary/15 border-t pt-10 md:pt-12">
      <div className="md:flex md:items-end md:justify-between md:gap-8">
        <div>
          <h2 id={id} className={HEADING_2}>
            {title}
          </h2>
          {lede ? (
            <p className="text-ed-bone text-ev-body mt-3 max-w-[65ch] text-pretty">{lede}</p>
          ) : null}
        </div>
        {action ? <div className="mt-4 shrink-0 md:mt-0">{action}</div> : null}
      </div>
      <div className="mt-6">{children}</div>
    </div>
  </section>
)

export { Section }
```

`components/editorial/notice.tsx` : un message court sans boîte, signalé par un filet vertical.

- Props : `tone?: "info" | "error"` (par défaut `info`), `role?: "status" | "alert"`, `children`, `className`.
- Classes : `text-ev-meta border-l-2`, plus, selon le ton :
  - info : `text-ed-bone border-primary py-1 pl-4` ;
  - erreur : `border-red-400 bg-red-500/10 px-4 py-3 text-red-200`, comme le retour d'erreur du formulaire d'avis (spec §7.4).
- Icône facultative en tête (`size-4 shrink-0`, `aria-hidden`).

`components/editorial/breadcrumb.tsx` : le fil d'Ariane de la spec (§5.2), rendu partagé.

- Props : `items: { href?: string; label: string }[]`, le dernier élément étant la page courante.
- Balisage :
  - `nav` en `mx-auto max-w-7xl px-4 pt-5 font-sans md:px-6 md:pt-6`, avec `aria-label={t("a11y.breadcrumb")}` ;
  - `ol data-inline-links className="text-ed-mute text-ev-label flex min-w-0 items-center gap-2"` ;
  - liens en `hover:text-primary underline-offset-4 hover:underline` ;
  - séparateurs `li aria-hidden className="shrink-0"` contenant `ChevronRight className="size-3.5"` ;
  - élément courant `li className="min-w-0"` contenant `span aria-current="page" className="text-ed-bone block truncate"`.
- Le premier élément est « Accueil » / « Home » (`events.breadcrumbHome`).

**Ajouts à `lib/ui/classes.ts`**, après ceux de la spec :

```ts
export const CONTAINER = "mx-auto w-full max-w-7xl px-4 md:px-6"
export const CHIP =
  "border-primary/50 text-primary hover:bg-primary/10 text-ev-label inline-flex min-h-8 items-center gap-1.5 border px-3 font-medium transition-colors pointer-coarse:min-h-11"
export const CHIP_SELECTED = "bg-primary text-primary-foreground border-primary hover:bg-ed-amber-soft"
```

`CHIP` reprend la puce de la spec (§5.3). `CHIP_SELECTED` s'ajoute à `CHIP` via `cn()` quand `aria-pressed` est vrai. Une coche (`Check size-3.5`, `aria-hidden`) peut doubler l'état sélectionné, pour ne pas reposer sur la seule couleur.

### 3.4 Inventaire des composants : fusionner les doublons

| Famille | Aujourd'hui | Cible |
|---|---|---|
| Bouton principal | Au moins cinq écritures : le `Button` shadcn (`mobile-nav.tsx:65`) et des liens ambre en capitales `px-8 py-4 text-xs tracking-[0.14em] uppercase` (`hero.tsx:97`, `header.tsx:140`, `past-revive.tsx:38`, `not-found.tsx:24`, `error.tsx:42`, `contact/page.tsx:138`, envoi du contact et du questionnaire, acceptation des cookies) | `BUTTON_PRIMARY`, sauf « Inscrire un événement », qui s'adresse aux organisateurs : `BUTTON_SECONDARY` dans l'en-tête (CHR-03), le menu mobile (CHR-06) et la page Contact (CON-03) |
| Bouton secondaire | Contours crème, ambre ou blancs selon la page (`hero.tsx:103`, `past-revive.tsx:46` et `:53`, `not-found.tsx:30`, `error.tsx:49`, `pass-banner-view.tsx:93`, refus des cookies) | `BUTTON_SECONDARY` |
| Lien d'action « … → » | Lien souligné en capitales `border-b pb-1 text-xs uppercase` (`footer.tsx:117`, `actualites/page.tsx:118`, `evenements/page.tsx:298`, `LINK_CLASS` de la page thématique, actions des `SectionHeading`) | `BUTTON_QUIET`, suivi de `<ArrowRight className="size-4" aria-hidden="true" />`. Retirer « → » des messages (§4, EN). |
| Carte | Six cartes encadrées (`EventListCard`, `NewsCard`, cartes de `news-row`, `highlights`, `theme-spotlight`, nuits de `three-nights`) : fond `bg-ed-bg-soft`, bordure, halo, marge interne | Sans boîte : image, puis texte en dessous. En liste : `divide-y divide-primary/15`. |
| Puce de filtre | Dates en `rounded-full`, PMR et Pass en `rounded-lg`, thèmes, onglets d'édition en capitales, années de la galerie | `CHIP`, plus `CHIP_SELECTED` si `aria-pressed` |
| Badge posé sur une image | Catégorie en capitales sur fond flouté (`event-list-card.tsx:46`), pictogramme PMR (`:50–56`), collecte (`:59–66`) | Catégorie et PMR passent en texte sous l'image. Le badge de collecte reste le seul badge plein. |
| Encadré de message | Boîtes `border bg-primary/10 p-4` (`evenements/page.tsx:240–251`), états vides `bg-ed-bg-soft border py-20` (`evenements/page.tsx:290`, `actualites/page.tsx:64`), retours du formulaire de contact, repli d'édition (`evenements/page.tsx:203`) | `Notice`. Pour un état vide : un `Notice`, puis un `BUTTON_SECONDARY`. |
| Repère « ¶ » | `Marker` (33 usages), en mono capitales avec un index « 03 — » lu par les lecteurs d'écran | Restylé : `text-primary text-ev-label font-sans font-medium`, sans « ¶ » ni index. Gardé pour trois usages seulement : le surtitre « Thématique », la 404 et la page d'erreur. |
| Fil d'Ariane | En mono capitales sur un bandeau à part (`actualite/[slug]/page.tsx:69–100`), et celui de la spec pour la page événement | `Breadcrumb` (§3.3) |
| Champ de saisie | Quatre styles : contact, questionnaire, recherche du programme, recherche de l'en-tête | `FIELD` |
| Titre de section | `SectionHeading` et h2 ad hoc (`normandy-section.tsx:45`, `quote.tsx`, `past-revive.tsx:28`, `three-nights.tsx`) | `Section`. `SectionHeading` reste pour les usages hors section : sans filet ni marge basse, titre en `HEADING_2` avec un `id`, sans la prop `markerIndex`. La prop `marker` devient facultative : `home-travel-book.tsx`, réservé à la spec, la passe encore. |
| En-tête de page | Bandeaux `bg-ed-bg-deep border-b py-14 md:py-16`, centrés ou non (`evenements/page.tsx:167`, `actualites/page.tsx:53`, page thématique, Contact, Inscription, galerie, `ClassicPage`) | `PageHeader` |

### 3.5 Mouvement

Règle (spec §8) : le mouvement confirme une action, il ne décore pas. Les deux clins d'œil de l'habillage restent.

| Effet | Où | Décision |
|---|---|---|
| Comète « 1066 » | `components/skins/millennium/halley-comet.tsx` | Garder tel quel |
| Titulus de la frise au survol | `globals.css:302–360` | Garder tel quel |
| Transitions de couleur (150 ms) | partout | Garder |
| Caméra de la carte (zoom sur un groupe, recentrage) | `events-map.tsx` | Garder |
| Vidéo du héros | `hero-video-bg.tsx` | Garder, avec un bouton pause (ACC-11) |
| Révélation au défilement | `Reveal` (11 usages dans `app/[locale]/(public)/page.tsx`), `.ed-reveal` (`globals.css:269–278`) | Supprimer. Retirer les `<Reveal>` ; supprimer `components/motion/reveal.tsx` (avec `trash-put`) s'il n'a plus d'usage. |
| Halo au survol | `.ed-halo` (`globals.css:249–266`), 10 usages dans 9 fichiers | Supprimer la classe et ses usages |
| Apparition décalée des cartes | `animate-fade-in-up` (`event-list-card.tsx:31`), `--stagger-index` (`evenements/page.tsx:268–274`) | Supprimer |
| Fondu d'entrée de page | `app/[locale]/(public)/template.tsx` et `ed-page-enter` (`globals.css:281–291`) | Supprimer le fichier avec `trash-put` et retirer l'animation |
| Chiffres qui défilent | `AnimatedNumber` (`hero.tsx:37` et `:88`) | Nombre statique : `<span data-testid="hero-countdown" data-value={countdownDays}>{countdownDays}</span>`. Supprimer avec `trash-put` `components/motion/animated-number.tsx`, `lib/motion/tween.ts` et `lib/motion/tween.test.ts` : ils n'ont pas d'autre usage. |
| Pastille qui pulse | `animate-ed-pulse` (`hero.tsx:111`) | Supprimer la pastille |
| Flèches qui glissent | `group-hover:translate-x-1` (`news-row.tsx`, `programme-teaser.tsx`, `three-nights.tsx`, `news-card.tsx`) | Supprimer |
| Bouton « Près de moi » | `nearby-button.tsx` | Traité par la spec (A6) : `transition-colors`, `motion-safe:animate-spin` |

Tests à mettre à jour dans `e2e/motion.spec.ts` :

- « sections below the fold reveal on scroll… » : à supprimer ;
- « the countdown shows its final value at once » et « the countdown ticks down… » : `await expect(countdown).toHaveText(final ?? "")`, sans `[aria-hidden]` ni `.sr-only` ;
- « event cards glow amber… » : vérifier l'absence de `box-shadow` et le contour de focus.

### 3.6 Règles de densité

Huit règles pour ne pas réencombrer le site :

1. **Un seul filet par section**, en haut. Pas de filet sous un titre.
2. **Pas de boîte autour d'une information.** Les boîtes sont réservées aux champs, au cadre de la carte (`border-primary/20`), aux photos et à la visionneuse (spec §4.6).
3. **Pas de repère « ¶ » ni de numérotation des sections.**
4. **Un seul bouton principal par écran.** Les autres actions sont secondaires ou discrètes.
5. **Pas de fond alterné entre les sections.**
6. **Pas de répétition dans un même écran** : une seule recherche, un seul « Nous écrire », un seul rappel de la co-organisation.
7. **Une section de plus d'un écran et demi** se résume, avec un lien vers la page complète.
8. **Une section vide est masquée**, plutôt que de répéter « Programme à venir ».

### 3.7 Mobile

- **Bandeaux.** 214 px aujourd'hui à 390 px ; cible ≈150 px avec le ruban sur une ligne (CHR-02). La question Q7 de la spec est à trancher par Cédric (§6, question n° 2).
- **Champs en 16 px.** Sous 16 px, Safari sur iPhone zoome au focus. `events-search-bar.tsx:91` est en `text-sm` sous `md` : passer à `FIELD`, qui est en `text-base`.
- **Cibles tactiles.** Garder les 44 px sous `pointer: coarse` (`globals.css:169–198`) et `pointer-coarse:min-h-11` sur les puces.
- **Menu.** Pleine largeur, recherche en tête (aujourd'hui, aucune recherche n'est accessible sur mobile), liens de 48 px (CHR-06).
- **Filtres.** Sous `lg`, derrière un bouton « Filtres (n) » ; les dates restent visibles (PRG-03).
- **Pas d'indice au seul survol.** Toute information visible au survol doit l'être aussi sans.
- **Bandeau cookies.** 200 px au plus à 390 px (BAN-02).
- **Titre de l'accueil.** 44 px à 390 px (§3.1), pour que le bouton principal reste dans le premier écran.

### 3.8 Accessibilité (RGAA 4.1 et WCAG 2.2)

| Problème | Où | Critère | Sévérité | Réf. |
|---|---|---|---|---|
| Liens d'évitement jamais visibles au focus | toutes les pages, admin compris | RGAA 12.7, 10.7 | Bloquant | CHR-01 |
| Contours de focus à ≈2,8:1, et `outline-none` sur 90 éléments | partout | RGAA 10.7, 3.3 ; WCAG 2.4.7, 1.4.11 | Majeur | T02 |
| Focus masqué par l'en-tête collé de 132 px | toutes les pages longues, en navigation arrière (Maj+Tab) | WCAG 2.2 2.4.11 | Majeur | CHR-02 |
| Listes déroulantes « Département » et « Catégorie » annoncées en `listbox` mais sans flèches ni Échap | `filter-bar.tsx:284–410` | RGAA 7.1, 7.3 | Majeur | PRG-03 |
| Suggestions de ville en `combobox` sans flèches, sans Échap ni `aria-activedescendant`, avec `aria-selected` toujours faux | `events-search-bar.tsx:79–123` | RGAA 7.1, 7.3 | Majeur | PRG-04 |
| Bordures de champs à ≈2:1 | contact, questionnaire, recherches | RGAA 3.3 | Majeur | §3.2 |
| Astérisque des champs obligatoires non expliqué | formulaire de contact | RGAA 11.10 | Majeur | CON-02 |
| Vidéo du héros sans bouton pause (si une vidéo est configurée) | accueil | RGAA 13.8 ; WCAG 2.2.2 | Majeur | ACC-11 |
| Nom du bouton « Département » figé alors que l'intitulé visible devient « Calvados » | `filter-bar.tsx:293`, `:357` | RGAA 11.9 ; WCAG 2.5.3 | Mineur | PRG-03 |
| Sélecteur de langue : un bouton qui navigue (au lieu d'un lien) et perd les paramètres de l'adresse | `locale-switcher.tsx:15–46` | bonne pratique | Mineur | CHR-04 |
| Textes français sur les pages anglaises : pagination, bulle de la carte, pied de page, « Close » en anglais sur les pages françaises | `pagination.tsx:32–84`, `events-map.tsx:232`, `footer.tsx:128–129`, `sheet.tsx:68`, `dialog.tsx:98` | RGAA 8.7 | Mineur | EN-01 |
| Indications de saisie qui répètent l'étiquette | contact | bonne pratique | Mineur | CON-02 |
| Image de couverture d'article dont l'alternative répète le titre | `actualite/[slug]/page.tsx:122` | RGAA 1.3 | Mineur | ART-03 |
| Index des repères lu à voix haute (« zéro trois tiret actualités ») | `primitives.tsx:17` | bonne pratique | Mineur | T05 |
| Pictogramme PMR porté par un `aria-label` sur un `span` sans rôle, que les lecteurs d'écran ne restituent pas toujours | `event-list-card.tsx:50–56` | RGAA 1.1 | Mineur | PRG-05 |
| « → » lu dans le nom des liens (« Voir flèche droite ») | messages `editorial.viewAll`, `allNews`, `allPartners`, `threeNights.see`, `footer.contactCta` | RGAA 6.1 | Mineur | EN-02 |
| Recherche de l'en-tête sans bouton d'envoi ni étiquette visible | `header.tsx:30–44` | WCAG 3.3.2 | Mineur | CHR-05 |
| Texte alternatif de la carte qui parle de « vue grille », puis de « vue liste » | messages `a11y.mapSrOnly`, `a11y.mapDescription` | bonne pratique | Mineur | PRG-06 |
| Cartes des nuits : tout le contenu de la carte devient le nom du lien | `three-nights.tsx` | RGAA 6.1 | Mineur | ACC-03 |
| Bouton PMR nommé trois fois (`aria-label`, texte masqué, `title`) | `filter-bar.tsx:440–445` | bonne pratique | Mineur | PRG-03 |
| Deux titres « Nous écrire » sur la page Contact | `contact/page.tsx` | RGAA 9.1 | Mineur | CON-01 |
| Flèches désactivées de la pagination en `span aria-disabled` | `pagination.tsx:45`, `:90` | bonne pratique | Mineur | PRG-07 |
| Interrupteur des statistiques dont le nom change avec l'état | `cookie-consent-ui.tsx:159` | bonne pratique (APG) | Mineur | BAN-02 |

---

## 4. Page par page

Chaque page commence par ce qui marche (« À garder »), puis les constats du plus grave au plus léger. Les identifiants sont repris dans le backlog (§5).

| Préfixe | Périmètre |
|---|---|
| CHR | en-tête, menu, pied de page, habillage |
| ACC | accueil |
| PRG | programme : liste, carte, filtres |
| ACT, ART | actualités : liste et article |
| PAG | pages éditoriales : Le festival, mentions légales, accessibilité |
| INS | inscription |
| CON | contact |
| THE | thématique |
| GAL | retour en images |
| QST | questionnaire |
| ERR | 404 et erreur |
| BAN | bandeaux : Pass Patrimoine, cookies |
| EN | version anglaise |

Les correctifs supposent les fondations du §3 en place : jetons `text-ev-*`, classes `BUTTON_*`, `HEADING_*`, `FIELD`, `CONTAINER`, `CHIP`, composants `PageHeader`, `Section`, `Notice` et `Breadcrumb`.

### 4.1 En-tête, menu, pied de page et habillage

**À garder**

- Le ruban du Millénaire : rouge héraldique, emblème, lien souligné d'ambre et contour de focus crème bien visible (`23-kbd-tab3-ribbon-1366`). C'est le modèle de focus à suivre partout.
- La frise de Bayeux, son titulus au survol et la comète « 1066 » (CHR-07).
- Le logo lanterne et le nom en Fraunces.
- `aria-current="page"` sur le lien actif ; le bouton du menu mobile avec `aria-expanded` et `aria-controls`.
- Le pied de page en trois colonnes, avec `#footer-nav` comme seconde cible d'évitement.

#### CHR-01 · Bloquant · Les liens d'évitement n'apparaissent jamais

**Capture :** `23-kbd-skip1-1366` (premier Tab sur l'accueil : le lien « Aller au contenu principal » a le focus, rien n'est visible).

**Constat :**

- `components/layout/skip-nav.tsx:9` et `:15` utilisent `sr-only focus:not-sr-only`.
- Or `app/globals.css:485–495` redéfinit `.sr-only` dans `@layer utilities` et y ajoute `clip: rect(0, 0, 0, 0)` (`:492`). Le `not-sr-only` de Tailwind v4 remet `clip-path` à `none`, pas `clip` : le lien reste découpé, même avec le focus.
- Le second lien cumule `focus:top-4 focus:top-12` (`:15`).
- Le lien d'évitement de l'admin (`components/admin/layout/admin-shell.tsx:32–37`) a le même défaut.
- Les tests e2e passent quand même (`e2e/seo.spec.ts:95–109`, `e2e/layout.spec.ts:63–68`, `e2e/a11y-screen-reader.spec.ts:10–17`) : ils vérifient le focus, pas la surface visible.

**Pourquoi ça gêne :** au clavier, il faut traverser une quinzaine d'arrêts (ruban, barre utilitaire, logo, navigation, carnet, bouton d'inscription) avant le contenu, sur chaque page. Critères RGAA 12.7 (lien d'évitement) et 10.7 (focus visible).

**Correctif** (T01, S, indépendant de la phase A) :

1. Dans `app/globals.css`, supprimer seulement la règle `.sr-only { … }` (`:485–495`). Garder `@layer utilities` et `.scrollbar-hide`. Le `sr-only` de Tailwind suffit.
2. Donner la même chaîne de classes aux trois liens (`skip-nav.tsx:9`, `:15` et `admin-shell.tsx:34`) :

   ```
   sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:inline-flex focus:min-h-11 focus:items-center focus:bg-primary focus:px-4 focus:font-sans focus:text-base focus:font-semibold focus:text-primary-foreground
   ```

   Pas de `rounded`, pas de `outline-none` (le contour global s'applique), pas de `top-12` : les deux liens publics s'affichent l'un après l'autre au même endroit.
3. Test dans `e2e/layout.spec.ts`, à 1366×768 sur `/fr` :
   - après un Tab, la boîte du lien fait au moins 24 px de haut, et `document.elementFromPoint` au centre de cette boîte renvoie le lien ;
   - même chose au deuxième Tab pour le lien vers le pied de page ;
   - Entrée sur le premier lien met le focus sur `#main-content`.

**Recette :** au premier Tab, sur toutes les pages publiques et dans l'admin, un bouton ambre « Aller au contenu principal » apparaît en haut à gauche (8,3:1).

#### CHR-02 · Majeur · Quatre bandes en haut de page, et 132 px d'en-tête collé

**Captures :** `01-home-1366-fold`, `19-chrome-390-top`, `21-header-stuck-1920`, `02-home-1366-sec3`, `26-kbd-programme-shifttab-1366`.

**Constat :**

- À 1366 px, ruban (61 px), barre utilitaire (55 px), barre de navigation (77 px) et frise (56 px) : 249 px avant le contenu, un tiers d'un écran de 768 px. À 390 px : 214 px, dont 97 px de ruban sur deux lignes.
- Une fois collé, l'en-tête garde ses deux barres : 132 px, 17 % de la hauteur à 1366.
- Il n'y a pas de `scroll-padding-top`. Un titre atteint par une ancre ou une carte atteinte par Maj+Tab passe sous l'en-tête :
  - `02-home-1366-sec3` : le titre « Un aperçu du programme. » est coupé ;
  - `26-kbd-programme-shifttab-1366` : la carte qui a le focus est à moitié cachée.
- Sur l'accueil, l'édition et les dates sont dites deux fois : surtitre de l'en-tête (`header.tsx:107–112`) et surtitre du héros (`hero.tsx:62–69`).

**Pourquoi ça gêne :** à chaque page, le décor passe avant le contenu. Le focus masqué est une non-conformité WCAG 2.2 (2.4.11, focus non masqué).

**Correctif :**

1. **Étape A2 de la spec, telle quelle :** `header.tsx:60`, `:62`, `:63`, `:96`, `:116`, `:140` et `:147`, plus le CSS (`--header-offset`, `scroll-padding-top`, barre utilitaire qui remonte à partir de `md` sauf si elle contient le focus). L'en-tête collé passe à 65 px.
2. **T13 : surtitre de l'en-tête masqué sur l'accueil**, où le héros le dit déjà. Dans `header.tsx`, qui lit déjà `pathname` :
   - `const isHome = /^\/[a-z]{2}\/?$/.test(pathname)` ;
   - ne rendre le `<span>` du surtitre (`:107–112`) que si `!isHome`.

   Le test « No wrap » de la spec (§11.3) vérifie ce surtitre sur `/fr` et `/en` : le faire tourner sur `/fr/evenements` et `/en/evenements`.
3. **T24 : ruban sur une ligne sous `md`** (question Q7 de la spec, à valider par Cédric, §6, question n° 2). Rien ne change à partir de `md`. Dans `components/skins/millennium/ribbon.tsx` :
   - `:16` : `py-2` → `py-0 md:py-2` ;
   - `:17` : `flex` → `hidden md:flex` (emblème, titre et dates à partir de `md`) ;
   - `:36` : `{copy.cta}` → `<span className="md:hidden">{copy.title}</span><span className="hidden md:inline">{copy.cta}</span>`.

   Sous `md`, le ruban devient un seul lien de 45 px : « Millénaire de Guillaume le Conquérant → ».

**Recette :**

- Les tests de la spec (§4.7 et §11.3) passent : après un défilement de 400 px, l'en-tête mesure au plus 66 px à 1366 et 62 px à 390 ; Maj+Tab fait revenir la barre utilitaire ; aucun élément qui a le focus n'est sous l'en-tête.
- Au chargement : ≈234 px de bandeaux à 1366 (61 + 52 + 64 + 1 + 56), ≈150 px à 390 (45 + 61 + 44).
- À 390 px, le ruban tient sur une ligne en français et en anglais ; à 1366 px, il est inchangé.
- Sur l'accueil, l'édition et les dates n'apparaissent qu'une fois.

#### CHR-03 · Majeur · Une navigation en capitales de 12 px

**Capture :** `24-kbd-home-tab14-1366`.

**Constat :**

- Les liens (`header.tsx:125`) sont en `text-xs tracking-[0.16em] uppercase` : 12 px en capitales espacées. Le lien actif ne se distingue que par la couleur et un filet de 1 px.
- Le bouton « Inscrire un événement » (`:140`) est aussi en capitales de 12 px, et en ambre plein : c'est l'élément le plus visible de l'en-tête, alors qu'il s'adresse aux organisateurs.
- Le surtitre « 18ᵉ ÉDITION · 21 — 23 MAI 2027 » (`:107–112`) est en mono capitales de 12 px.
- Le focus est un anneau arrondi `ring-primary/50` (≈2,8:1), au lieu du contour global.
- Le message `nav.festival` vaut « Le Festival », avec une majuscule à l'anglaise que les capitales masquent aujourd'hui.

**Pourquoi ça gêne :** la navigation est le texte le plus lu du site, et l'un des plus petits. Le public du festival compte beaucoup de seniors ; des capitales espacées se lisent lettre à lettre.

**Correctif** (T25, après A2) :

- **Liens :** `text-ed-bone hover:text-primary text-ev-button inline-flex min-h-11 items-center font-sans font-medium transition-colors`.
- **Lien actif :** `text-foreground underline decoration-primary decoration-2 underline-offset-8`, en plus de `aria-current="page"` (déjà présent).
- **Bouton d'inscription :** `cn(BUTTON_SECONDARY, "hidden xl:inline-flex")`. Le seul bouton principal de l'écran reste celui du contenu (règle 4 du §3.6 ; à confirmer par Cédric, §6, question n° 11).
- **Surtitre :** `text-ed-mute text-ev-label mt-1 hidden font-sans sm:block`, en casse normale.
- **Focus :** retirer `rounded-sm`, `focus-visible:ring-*` et `focus-visible:outline-none` des liens, du logo (`:99`) et des icônes sociales (`:76`, `:85`). Le contour global prend le relais (T02).
- **Message :** `nav.festival` « Le festival » / « The festival ».
- Ne pas toucher `travel-book-link.tsx` (spec §6.7).

Ces styles sont plus étroits qu'aujourd'hui : la mesure de la spec (1 175 px en français) ne peut que baisser, et la bascule à `xl` reste valable.

**Recette :**

- Aucun texte de l'en-tête sous 13 px.
- À 1280 px, logo, navigation, carnet et bouton tiennent sur une ligne.
- Le lien actif reste identifiable en niveaux de gris (soulignement).

#### CHR-04 · Mineur · Barre utilitaire : bouton de contraste et choix de la langue

**Captures :** `24-kbd-home-tab14-1366`, `02-home-1366-sec3`.

**Constat :**

- Le bouton « Contraste » (`contrast-toggle.tsx:34–37`) est une petite boîte arrondie en `text-xs`, en `text-muted-foreground` de l'ancienne palette.
- Le choix de la langue (`locale-switcher.tsx:21–46`) affiche « FR EN » dans une pilule : on ne sait pas si c'est un état ou une action.
- C'est un bouton, pas un lien, et il perd les paramètres de l'adresse : depuis `/fr/evenements?dept=calvados`, il mène à `/en/evenements` (`:14–18`).
- Les icônes Facebook et Instagram (`header.tsx:71–90`), après un séparateur (`:70`), répètent celles du pied de page (`footer.tsx:39`, `:48`) et du menu mobile (`mobile-nav.tsx:73`, `:82`).

**Pourquoi ça gêne :** un visiteur qui passe en anglais perd ses filtres. Les deux pilules ajoutent deux cadres en haut de chaque page. Les icônes sociales ajoutent un séparateur et deux arrêts clavier à une barre déjà chargée, pour des liens présents ailleurs.

**Correctif** (T25) :

- **Contraste :** `text-ed-bone hover:text-primary text-ev-label inline-flex min-h-11 items-center gap-2 font-sans font-medium transition-colors`, état actif `text-primary`. Garder `aria-pressed` ; icône `Eye` en `size-4`.
- **Langue :** un lien.
  - Importer `Link`, `useRouter` et `usePathname` de `@/lib/i18n/routing`, plus de `next/navigation`.
  - `<Link href={pathname} locale={next} hrefLang={next} lang={next} onClick={keepQuery}>`.
  - `keepQuery` : si `window.location.search` n'est pas vide, `event.preventDefault()` puis `router.push(`${pathname}${window.location.search}`, { locale: next })`. Pas de `useSearchParams`, qui exigerait un `Suspense` dans le layout.
  - Texte visible : « English » sur les pages françaises, « Français » sur les pages anglaises, en `text-ev-label font-medium`, précédé de l'icône `Globe` en `size-4`. Le texte masqué `switchTo` devient inutile.
- **Icônes sociales :** si Cédric est d'accord (§6, question n° 3), supprimer de `header.tsx` le séparateur (`:70`) et le bloc `:71–90`, puis `Facebook` et `Instagram` de l'import `:7` et `SOCIAL_LINKS` de `:9`. Elles restent dans le pied de page et le menu mobile. Sinon, leur appliquer le correctif de focus de CHR-03 (`:76`, `:85`).
- **Test e2e :** depuis `/fr/evenements?dept=calvados`, le lien mène à `/en/evenements?dept=calvados`.

#### CHR-05 · Mineur · Recherche de l'en-tête

**Capture :** `22-header-search-1366`.

**Constat :**

- Le champ (`header.tsx:36–43`) est en Cormorant italique de 14 px.
- Le texte indicatif `ed-bone/50` est à ≈4:1 ; le cadre `border-primary/30` à ≈2:1 ; `outline-none` sans remplacement visible au clavier.
- Il n'y a pas de bouton d'envoi (il faut connaître la touche Entrée), et le formulaire `role="search"` n'a pas de nom.
- La croix d'effacement native du navigateur est bleue, hors palette.
- Deux libellés pour la même recherche : « Chercher une ville, un lieu… » dans l'en-tête, « Rechercher une ville... » sur la page Programme. Or la recherche porte aussi sur les titres (`EVENT_SEARCH_COLUMNS`, `lib/search.ts`).
- Sur `/evenements`, deux champs de recherche se suivent (PRG-02). Sur mobile, il n'y en a aucun hors de cette page (CHR-06).

**Pourquoi ça gêne :** c'est le raccourci le plus direct vers un événement, et il est petit, peu contrasté et ambigu.

**Correctif** (T25) :

- **Formulaire :** `aria-label={t("search.ariaLabel")}` et les classes `border-primary/60 has-[input:focus-visible]:outline-primary flex items-center border has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2`.
- **Champ :** `text-foreground placeholder:text-ed-mute text-ev-meta w-44 min-w-0 bg-transparent py-2 pl-3 font-sans outline-none xl:w-56 [&::-webkit-search-cancel-button]:appearance-none`. Le `outline-none` reste ici, car le formulaire porte le contour.
- **Bouton d'envoi,** à la place de l'icône (`:35`) :

  ```tsx
  <button type="submit" className="text-ed-bone hover:text-primary inline-flex size-10 items-center justify-center">
    <Search className="size-4" aria-hidden="true" />
    <span className="sr-only">{t("search.submit")}</span>
  </button>
  ```

- **Messages :**
  - un seul texte indicatif, `editorial.searchPlaceholder` : « Ville, lieu ou événement » / « Town, place or event » ;
  - supprimer `search.placeholder` : la recherche du programme (`events-search-bar.tsx:90`) prend aussi `editorial.searchPlaceholder` ;
  - `search.ariaLabel` : « Rechercher un événement par ville » devient « Rechercher un événement » / « Search for an event ». Le test `e2e/home.spec.ts:28–33` (`/Rechercher un événement/i`) passe toujours.
- **Une seule recherche :** ne pas afficher celle de l'en-tête quand `pathname` se termine par `/evenements`. Le champ de la page suffit.

**Recette :** au clavier, le cadre du formulaire prend un contour ambre de 2 px ; la croix native a disparu ; le texte indicatif est à 6,4:1 ; une seule recherche sur `/evenements`.

#### CHR-06 · Majeur · Menu mobile et fenêtres hors de la palette

**Capture :** `20-mobile-nav-390`.

**Constat :**

- Le menu (`mobile-nav.tsx`) et les fenêtres (`components/ui/sheet.tsx`, `components/ui/dialog.tsx`) sont rendus dans un portail, hors du `div.editorial`. Ils reprennent la palette par défaut (ambre `#f59e0b`, ardoise, Playfair), sur un fond flouté.
- `w-full` (`mobile-nav.tsx:26–31`) perd contre `data-[side=right]:w-3/4` (`sheet.tsx:56`) : le menu fait 292 px sur 390.
- Le lien actif est dans une boîte arrondie ; les liens inactifs sont en `text-muted-foreground`.
- Il n'y a pas de recherche dans le menu : sur mobile, la recherche n'existe que sur la page Programme.
- Le bouton d'inscription est un `Button asChild` ; les icônes sociales sont arrondies.
- La croix de fermeture, en taille `icon-sm`, s'appelle « Close » en anglais sur le site français (`sheet.tsx:68`). Dans `dialog.tsx`, « Fermer » (`:65`) et « Close » (`:98`) sont écrits en dur.

**Pourquoi ça gêne :** sur mobile, le menu est le premier écran de navigation, et il ressemble à un autre site. La croix de fermeture est petite et nommée dans la mauvaise langue (RGAA 8.7).

**Correctif :**

- **T03, fenêtres dans la palette :**
  - les sélecteurs de palette du §3.2 (point 5), pour que les portails reçoivent la palette publique ;
  - `color-scheme: dark` dans les deux blocs de palette publique ;
  - une prop `closeLabel?: string` sur `SheetContent`, `DialogContent` et `DialogFooter`. Sa valeur par défaut est lue dans le composant lui-même avec `useTranslations("a11y")` : nouvelle clé `a11y.close`, « Fermer » / « Close ». Les trois composants sont des composants client, sous le `NextIntlClientProvider` de `app/[locale]/layout.tsx:39`. Les 18 fenêtres de l'admin, qui existe en français et en anglais, n'ont donc rien à passer. Le menu mobile, seul utilisateur public, passe `t("a11y.closeMenu")` (« Fermer le menu », clé existante).
- **T24, menu :**
  - `SheetContent` : `bg-ed-bg-deep border-primary/25 data-[side=right]:w-full data-[side=right]:sm:max-w-sm`, sans flou ;
  - liens : `text-foreground hover:text-primary flex min-h-12 items-center border-b border-primary/15 font-sans text-lg font-medium` ; lien actif `text-primary`, avec `aria-current="page"` ;
  - le formulaire de recherche en tête du menu, en `FIELD` pleine largeur ;
  - bouton d'inscription : `cn(BUTTON_SECONDARY, "w-full")` sur un `Link`, sans `Button asChild` (même règle que CHR-03, §6, question n° 11) ;
  - icônes sociales en `ICON_BUTTON` ; contraste et langue comme en CHR-04.

**Recette :** à 390 px, le menu occupe toute la largeur, sur le fond `#0a1020`. Le focus a le contour `#f0904a`. La croix s'appelle « Fermer le menu » en français et « Close menu » en anglais. La recherche est présente.

#### CHR-07 · À garder · Ruban, frise, titulus, comète

**Captures :** `27-comet-1066-1366`, `28-frieze-titulus-1366`, `23-kbd-tab3-ribbon-1366`.

- Ne pas toucher `components/skins/**`, sauf le ruban sur mobile (CHR-02).
- Garder `.editorial { --font-serif: … }` (`globals.css:66–68`) : le ruban (`ribbon.tsx:17`) et le titulus (`.millennium-titulus`) en dépendent. Après la bascule en Inter (T04), Cormorant ne sert plus qu'à eux.
- Le titulus (12 px) est exclu du plancher de 13 px (`[data-millennium-frieze]`, §3.1).
- Déjà juste, à préserver : la comète ignore les frappes dans les champs et ne fait rien en mouvement réduit ; la frise est `aria-hidden` ; le ruban garde sa palette propre, en dur.

#### CHR-08 · Mineur · Pied de page

**Captures :** `01-home-1366-full` (bas de page), `04-programme-past-390-pagination` (pied de page à 390 px).

**Constat :**

- Titres de colonne en mono capitales de 12 px (`footer.tsx:61`, `:109`).
- Description et question en Cormorant léger, à 75–80 % d'opacité (`:34`, `:112`). Liens en `text-sm` à 80 % d'opacité.
- Nom de marque en italique (`:29`) ; « NOUS CONTACTER → » en capitales (`:117`) ; copyright en mono capitales (`:125–127`).
- « Départements de Normandie &amp; Fondation du Patrimoine » est écrit en dur (`:128–130`) : il reste en français sur les pages anglaises.

**Correctif** (T30) :

- Titres `:61` et `:109` : `text-foreground mb-4 font-sans text-ev-meta font-semibold`.
- `:34` et `:112` : `text-ed-bone text-ev-meta`, sans `font-serif`, `font-light` ni opacité.
- Liens : `text-ed-bone hover:text-primary text-ev-meta inline-flex min-h-8 items-center font-sans underline-offset-4 hover:underline`, sans opacité ni anneau.
- Icônes sociales en `ICON_BUTTON` ; nom de marque (`:29`) en romain, sans `italic`.
- `:117` : `BUTTON_QUIET`, suivi de `ArrowRight` (`size-4`, `aria-hidden`). Message `footer.contactCta` : « Nous contacter » / « Contact us », sans flèche dans le texte.
- `:125` : `text-ev-meta text-ed-mute`, en casse normale.
- `:128–130` : `t("footer.organizers")`, nouvelle clé « Départements de Normandie et Fondation du Patrimoine » / « Normandy departments and Fondation du Patrimoine ».
- Retirer `role="contentinfo"` (`:19`), redondant avec `<footer>`.

### 4.2 Accueil

**Captures :** `01-home-*`, `02-home-1366-sec0` à `sec5`, `16-en-home-1366-fold`, `30-reconstitution-bandeaux-home-390`.

**À garder**

- Le h1 « Pierres en Lumières » en Fraunces, avec « Lumières » en italique ambre : c'est la signature du site.
- La photo de nuit en fond (l'affiche quand il n'y a pas de vidéo), sous un voile qui garde le texte lisible.
- La ligne d'état du héros (« J − 176 jours · entrée libre »), qui change selon le moment de l'année.
- Deux actions claires dans le héros : le programme et la carte.
- La bascule automatique entre les modes « à venir », « en cours » et « bilan ».
- Le centrage de la dernière ligne de partenaires.

#### ACC-01 · Majeur · Sept sections pour quatre événements

**Captures :** `01-home-1366-full`, `01-home-390-full`.

**Constat :**

- 5 997 px à 1366 (7,8 écrans), pour 4 événements publiés.
- Quatre chemins mènent au même programme : les boutons du héros, les trois soirs, « Un aperçu du programme » et la carte.
- Chaque section empile un repère « ¶ 0N » numéroté (`markerCount`, `page.tsx:103–106`), un titre en italique, un ou deux filets, et une révélation au défilement (11 `<Reveal>` dans `page.tsx`).
- La co-organisation est rappelée trois fois : citation, partenaires, pied de page.

**Pourquoi ça gêne :** c'est exactement « trop de choses empilées ». Le visiteur qui veut savoir quoi faire le 21 mai défile longtemps, et voit les mêmes 4 événements sous trois formes.

**Correctif** (T05, T06, T14, T15 ; ordre à valider par Cédric, §6, question n° 9) : recomposer `app/[locale]/(public)/page.tsx`.

| Mode | Ordre des sections |
|---|---|
| À venir, en cours | Héros → `HomeTravelBook` (spec) → Au programme (ACC-03) → Actualités, si récentes (ACC-06) → La Normandie (ACC-07) → Partenaires (ACC-08) |
| Bilan | Héros → `HomeTravelBook` (spec) → Retour en images (`PastRevive`, puis `GalleryStrip`) → Bilan et presse, si récent (ACC-06) → La Normandie → Partenaires |

- Supprimer `markerCount` et `nextMarker` (`:103–106`), tous les `<Reveal>` et toutes les props `markerIndex`.
- En mode « à venir » et « en cours », retirer `{gallerySection()}` (`:203`) : la galerie ne reste qu'en mode bilan (`:168`). Le lien du pied de page vers `/retour-en-images` reste.
- La thématique mise en avant (`ThemeSpotlight`) devient une ligne dans « Au programme », seulement si la thématique a des événements publiés.
- Retirer de l'accueil `ThreeNights`, `Quote`, `ProgrammeTeaser` et `Highlights`. Les supprimer avec `trash-put` s'ils n'ont plus d'usage. Retirer aussi `getProgrammeTeaser` (`lib/queries/homepage.ts:52–86`) et son type `ProgrammeTeaserEvent` (`:198`) ; ils n'ont pas de test.

**Recette :** à 1366 px, en mode « à venir » et avec les données actuelles, l'accueil fait au plus 3 000 px (4 écrans). Aucune section n'est vide, ni cachée en attendant une animation.

#### ACC-02 · Majeur · Le héros cache ses actions sous la ligne de flottaison

**Captures :** `01-home-1366-fold`, `01-home-390-fold`, `16-en-home-1366-fold`, `30-reconstitution-bandeaux-home-390` (reconstitution).

**Constat :**

- De haut en bas :
  - un surtitre mono (`hero.tsx:62–69`) ;
  - un h1 en `clamp(3rem,11vw,9.5rem)` (`:71`) ;
  - un sous-titre en Cormorant italique léger (`:75–77`) ;
  - trois chiffres animés dans une boîte à filets (`:80–92`) ;
  - deux boutons en capitales de 12 px (`:94–106`) ;
  - une ligne d'état en mono, avec une pastille qui pulse (`:109–115`).
- À 1366×768, les deux boutons sont sous la ligne de flottaison ; à 1920×1080, ils restent visibles (`01-home-1920-fold`). À 390×844, « Découvrir le programme » tient tout juste en bas de l'écran et « Voir la carte » est coupé ; quand le bandeau des cookies est ouvert, il couvre le bouton principal.
- Les chiffres « 4 lieux illuminés · 5 départements · 3 nuits » répètent la section Normandie et les trois soirs. Affiché en grand six mois avant le festival, « 4 lieux » dessert l'événement.
- Le surtitre répète celui de l'en-tête (CHR-02).
- En anglais : « D − 176 days · free entry ». « D − » n'est pas une notation anglaise.

**Pourquoi ça gêne :** à 1366, le visiteur voit un titre et des chiffres, mais pas quoi faire : il doit défiler pour trouver le bouton du programme. À 390, ce bouton est collé au bas de l'écran, et caché tant que le bandeau des cookies est ouvert.

**Correctif** (T13), dans `components/home/editorial/hero.tsx` :

- **Section** (`:47`) : `relative isolate overflow-hidden px-4 pt-12 pb-14 text-center md:px-6 md:pt-16 md:pb-20 lg:pt-20 lg:pb-24`.
- **Le h1 en premier :** `text-foreground font-display text-[clamp(2.75rem,8vw,7rem)] leading-[0.95] font-normal tracking-[-0.025em] text-balance`.
- **Dates sous le h1 :** garder `data-testid="hero-kicker"` et `editionKicker(...)`, en `text-foreground mt-5 font-sans text-lg font-semibold md:text-2xl`, sans les deux filets décoratifs.
- **Sous-titre :** `text-ed-bone mx-auto mt-3 max-w-xl text-ev-body text-pretty md:text-lg/[1.7]`.
- **Chiffres :** supprimer `stats` (`:22–27`) et la liste `:80–92` (à confirmer par Cédric, §6, question n° 4).
- **Boutons :** conteneur `mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row`. « Découvrir le programme » en `BUTTON_PRIMARY` ; « Voir la carte » en `cn(BUTTON_SECONDARY, "bg-ed-bg-deep/70 backdrop-blur-sm")`, pour rester lisible sur la photo. Retirer `ed-halo`.
- **Ligne d'état :** `text-ed-bone mt-6 text-ev-meta`, sans pastille. Compte à rebours statique : `<span data-testid="hero-countdown" data-value={countdownDays}>{countdownDays}</span>` (T06).
- **Message anglais** `editorial.upcomingStatus` : « <n>{days}</n> {days, plural, one {day} other {days}} to go · free entry ».
- **« Entrée libre » :** si un événement peut être payant, retirer « · entrée libre » et « · free entry » des deux messages (§6, question n° 5).

**Recette :**

- À 1366×768 et à 390×844, sans défiler et bandeau cookies fermé, le bouton « Découvrir le programme » est entièrement visible.
- Les tests `e2e/home.spec.ts` (titre, sous-titre, deux boutons) et `e2e/design-states.spec.ts:79–89` (surtitre sur une ligne à 390 px) passent.

#### ACC-03 · Majeur · Deux sections pour une seule question : « qu'y a-t-il, et quand ? »

**Captures :** `02-home-1366-sec0`, `02-home-1366-sec3`.

**Constat :**

- **« Trois soirs, trois ambiances. »** (`three-nights.tsx`) : trois boîtes avec un grand chiffre en Fraunces italique, le jour et le mois en mono capitales, un rôle (« L'ouverture »), une description, un compteur et « VOIR → ».
  - Les descriptions promettent « Mappings monumentaux, balades aux flambeaux, créations lumière », quel que soit le programme réel.
  - Le 23 mai n'a aucun événement, mais sa boîte garde un lien « VOIR → » vers une liste vide.
  - Le repère « ¶ 01 — TROIS NUITS, C'EST MAINTENANT » est faux six mois avant le festival.
  - Chaque boîte entière est le lien : son nom est tout le contenu de la boîte (RGAA 6.1).
- **« Un aperçu du programme. »** (`programme-teaser.tsx`) liste ensuite les mêmes 4 événements : numérotés de 01 à 04, lieu en Cormorant italique, date en mono capitales, catégorie dans une boîte, flèche et bouton carnet dans une boîte.

**Pourquoi ça gêne :** deux sections répondent à la même question, avec un lien qui mène à une page vide et un texte qui promet ce que le programme n'a pas encore.

**Correctif** (T14) : une seule section, `components/home/editorial/programme-section.tsx`, qui remplace `three-nights.tsx` et `programme-teaser.tsx`.

- **Cadre :** `<Section id="programme" title={t("editorial.threeNights.title")} action={…}>`. L'action est un `BUTTON_QUIET` « Voir les {count} événements » (`editorial.viewAll`, sans flèche dans le texte ; « View all {count} events » en anglais), suivi de `ArrowRight` (`size-4`, `aria-hidden`).
- **Les soirs :** `<ul className="grid border-y border-primary/15 divide-y divide-primary/15 sm:grid-cols-3 sm:divide-x sm:divide-y-0">`. Pour chaque soir :
  - si `byNight[code] > 0`, un `Link` vers `/evenements?date=${code}`, en `hover:text-primary flex min-h-11 flex-col gap-1 py-4 sm:px-6 sm:first:pl-0` ; sinon un `div` avec les mêmes classes ;
  - la date en `text-ev-data font-semibold`, par exemple « Vendredi 21 mai » : ajouter un style `"full"` à `formatNight` (`lib/festival/edition.ts`), qui donne « Vendredi 21 mai » et « Friday, May 21 », avec ses cas dans `edition.test.ts` ;
  - une ligne de méta en `text-ev-meta text-ed-mute` : « L'ouverture · 2 événements » ;
  - en mode « en cours », `aria-current="date"` sur le soir du jour.
- **Messages :**
  - nouvelle clé `editorial.threeNights.count` : « {count, plural, =0 {programme à venir} one {# événement} other {# événements}} » / « {count, plural, =0 {programme coming soon} one {# event} other {# events}} » ;
  - supprimer `marker`, `see`, `nightsLabel` et les `roles.*.desc` (descriptions : à confirmer par Cédric, §6, question n° 6).
- **Les cartes,** après les soirs : `mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3`, avec au plus 6 `EventListCard` (le modèle sans boîte de T09).
  - Données : `getEvents({ edition: "current" }, locale)`, déjà triées par date.
  - Les événements « à la une » d'abord. Dans `getFeaturedEvents` (`lib/queries/homepage.ts:10–51`), remplacer le `select` par `EVENT_LIST_SELECT` (déjà exporté, `lib/queries/events.ts:48`) et reprendre la sérialisation de `getEvents` (titre et alternative localisés, dates en ISO). Passer la clé de cache de `"v3"` à `"v4"`, puisque la forme des données change. Fusionner les deux listes, dédoublonner par `id`, garder les 6 premiers.
  - Le `total` de `getEvents` alimente le compteur de l'action.
- Supprimer `three-nights.tsx` et `programme-teaser.tsx` avec `trash-put`, et `getProgrammeTeaser` avec son type (ACC-01).

**Recette :**

- À partir de `sm`, les trois soirs tiennent sur une ligne, sans boîte. Un soir sans événement n'est pas un lien.
- Au plus six cartes, identiques à celles du programme. « Voir les 4 événements » mène à `/evenements`.
- Le test `e2e/home.spec.ts:55–71` (les cartes mènent à une fiche événement) passe.

#### ACC-04 · Mineur · Une section entière pour une citation

**Capture :** `02-home-1366-sec1`.

**Constat :** `quote.tsx` occupe une bande sombre à filets (`py-20 md:py-28`), avec un repère « ¶ 02 — LE FESTIVAL », un guillemet décoratif en 6xl et cinq lignes de Fraunces italique en très grand corps. Le texte est juste et utile : il dit ce qu'est le festival et où il a lieu.

**Pourquoi ça gêne :** un écran entier pour une phrase, entre deux sections de programme.

**Correctif** (T15) : retirer la section de l'accueil et faire de son texte le chapô de la section Normandie (ACC-07). Remplacer la valeur de `editorial.mapSection.text` par celle de `editorial.quote.text` (FR et EN), puis supprimer `editorial.quote`. Le test `e2e/home.spec.ts:35–38` (« comme métaphore, comme métier ») passe toujours.

Si Cédric préfère garder la citation (§6, question n° 7) : `py-12 md:py-16`, ni repère ni bande sombre, Fraunces romain `text-2xl leading-snug text-balance md:text-3xl`, attribution en `text-ev-meta text-ed-mute`.

#### ACC-05 · Mineur · La co-organisation dite trois fois

**Captures :** `02-home-1366-sec1`, `02-home-1366-sec5`, `01-home-1366-full`.

**Constat :** l'attribution de la citation (« — Co-organisé par les Départements de Normandie & la Fondation du Patrimoine »), la note des partenaires et le pied de page disent la même chose, à un écran d'intervalle.

**Correctif** (T15) : garder la note sous les logos des partenaires et le pied de page ; l'attribution disparaît avec la citation (ACC-04).

#### ACC-06 · Majeur · Une actualité de février 2025 en vitrine

**Capture :** `02-home-1366-sec2`.

**Constat :** « Les nouvelles du festival. » ne montre qu'une carte en boîte, datée du 11 février 2025 : 21 mois avant cet audit, pour une édition en mai 2027. Le lien « TOUTES LES ACTUALITÉS → » est en capitales de 12 px.

**Pourquoi ça gêne :** une actualité ancienne en page d'accueil fait croire que le site est abandonné.

**Correctif** (T15) :

- N'afficher la section que si la dernière actualité a moins de 9 mois (seuil à confirmer par Cédric, §6, question n° 8).
  - Fonction pure `isFreshNews(publishedAt, now)` dans `lib/news/freshness.ts`, avec `NEWS_FRESH_DAYS = 270` et ses tests unitaires à dates fixes.
  - Même règle en mode « bilan ».
- Rendu : `Section` avec au plus 3 actualités en lignes sans boîte (`divide-y divide-primary/15`, même modèle que la liste ACT-02). Action en `BUTTON_QUIET` : « Toutes les actualités » (message `editorial.allNews` sans flèche) suivi de `ArrowRight`.
- `e2e/home.spec.ts:40–43` (« displays a link to all news ») : les actualités de la graine datent de février et mars 2026, elles dépasseront le seuil. Rendre le test conditionnel, comme celui des cartes d'événements (« when present »).

#### ACC-07 · Majeur · La Normandie : une carte qui dit le contraire du texte

**Capture :** `02-home-1366-sec4`.

**Constat :**

- Le texte annonce « 4 illuminations à travers Manche, Calvados, Seine-Maritime, Orne et Eure », alors que les 4 sont dans le Calvados.
- La liste (`normandy-section.tsx:51–72`) donne « 50 · MANCHE » en mono capitales (`.toUpperCase()`, `:55`), puis « Programme à venir » en Cormorant italique, quatre fois sur cinq.
- La section est une bande sombre à filets (`:29`), avec un repère et un titre en italique.
- Les noms de la carte sont en anglais (« English Channel ») et le groupe de points est dans l'ambre de l'ancienne palette (PRG-06).

**Pourquoi ça gêne :** la section ne répond pas à la question qu'elle pose (« où ? ») et répète quatre fois une absence.

**Correctif** (T15) :

- Passer sur `Section` (titre `editorial.mapSection.title`, chapô = texte de l'ancienne citation, ACC-04), sans bande sombre. À l'intérieur : `grid items-start gap-10 lg:grid-cols-[1fr_22rem]`, la carte puis la liste.
- **Départements qui ont des événements :** `<ul className="divide-y divide-primary/15 border-y border-primary/15">`. Ajouter `param: d.enum.toLowerCase()` à l'objet construit en `:22–26` : le filtre du programme écrit ses valeurs en minuscules (`calvados`, `seine_maritime`), et avec une majuscule la liste filtre mais le menu n'affiche aucun choix. Chaque ligne est un `Link` vers `/evenements?dept=${d.param}`, en `hover:text-primary flex min-h-11 items-baseline justify-between gap-4 py-3` :
  - le nom en `text-ev-data font-medium`, sans `toUpperCase()` ni numéro ;
  - le nombre en `text-ev-meta text-ed-mute`, avec une nouvelle clé `editorial.mapSection.placesCount` : « {count, plural, one {# lieu} other {# lieux}} » / « {count, plural, one {# place} other {# places}} ».
- **Départements sans événement :** une seule phrase en `text-ev-meta text-ed-mute mt-4`, avec la nouvelle clé `editorial.mapSection.soonList` : « Programme à venir : {list}. » / « Programme coming soon: {list}. ». La liste est formatée avec `new Intl.ListFormat(locale, { type: "conjunction" })` : « Manche, Seine-Maritime, Orne et Eure ».
- Supprimer `marker`, `places` et `soon` de `editorial.mapSection`.
- Langue des noms de la carte et couleurs : PRG-06 (`events-map.tsx`, utilisé aussi par `home-map.tsx`).

**Recette :** avec les données actuelles, une ligne « Calvados · 4 lieux » qui mène au programme filtré, puis une phrase pour les quatre autres départements.

#### ACC-08 · Mineur · Partenaires : une grille de boîtes

**Capture :** `02-home-1366-sec5`.

**Constat :** chaque logo est dans une boîte à filet ; l'ensemble forme une grille de cadres, avec un repère « ¶ 06 — ILS NOUS SOUTIENNENT ». La note finale est en Cormorant italique.

**Correctif** (T15), dans `components/home/editorial/partners.tsx` :

- Liste (`:34`) : `flex flex-wrap items-center justify-center gap-x-12 gap-y-10`, sans bordures ni `pt-px pl-px`. Garder `data-testid="partner-list"` : le test de centrage (`e2e/design-states.spec.ts:91–110`) passe toujours.
- Logos : `h-16 w-36 object-contain`, sans cadre.
- Note (`:90`) : `text-ev-meta text-ed-bone`, en romain.
- Action « Tous les partenaires » en `BUTTON_QUIET`, sans flèche dans le texte.

#### ACC-09 · Mineur · Repères « ¶ 0N », doubles filets et bandes alternées

**Captures :** `02-home-1366-sec0` à `sec5`.

**Constat :** chaque section a un repère numéroté en mono, lu à voix haute (« zéro trois tiret actualités », `primitives.tsx:17`). Le filet sous le titre (`SectionHeading`, `primitives.tsx:59`) double celui de la section. Les bandes sombres (`bg-ed-bg-deep`) alternent sans raison.

**Correctif :** T05 (`Section` à la place de `Marker` et `SectionHeading`, un seul filet en haut ; §6, question n° 23). `Marker`, restylé sans « ¶ » ni numéro (§3.4), ne sert plus qu'au surtitre « Thématique » (THE-02), à la 404 et à la page d'erreur (ERR-01).

#### ACC-10 · Mineur · Sept effets animés sur une seule page

**Captures :** aucune (effets animés). Vérifié à l'écran et dans le code.

**Constat :** révélation au défilement (11 `<Reveal>`), halo sur les boutons du héros et les cartes, chiffres qui défilent, pastille qui pulse, flèches qui glissent, apparition décalée des cartes, fondu d'entrée de page.

**Correctif :** T06, selon le tableau du §3.5.

#### ACC-11 · Majeur (si une vidéo est configurée) · Vidéo du héros sans pause

**Capture :** aucune : la source vidéo est vide dans ces données, on voit l'affiche.

**Constat :** `hero-video-bg.tsx:38–53` lit la vidéo en boucle (`autoPlay muted loop`), sans moyen de l'arrêter. Elle s'affiche dès que `HERO_VIDEO_URL` est défini ou qu'un fichier `/videos/hero.mp4` est déployé (`lib/festival/hero-video.ts`).

**Pourquoi ça gêne :** une image animée de plus de 5 secondes, sans pause, gêne la lecture et les personnes sensibles au mouvement. RGAA 13.8 ; WCAG 2.2.2.

**Correctif** (T32) :

- Un bouton bascule en `cn(ICON_BUTTON, "absolute right-4 bottom-4 z-10")`, avec `Pause` et `Play` (`size-5`, `aria-hidden`) et un nom selon l'état.
- Nouvelles clés `a11y.pauseVideo` « Mettre la vidéo en pause » / « Pause the video » et `a11y.playVideo` « Lire la vidéo » / « Play the video ». Ne pas réutiliser les clés du carrousel.
- Garder le comportement actuel en mouvement réduit (vidéo à l'arrêt).

#### ACC-12 · Hors périmètre · Le carnet sur l'accueil

`components/home/editorial/home-travel-book.tsx` est refait par la spec (§6.8). Sa place ne change pas : juste après le héros, dans les deux modes (ACC-01). Ce backlog ne modifie pas le fichier.

#### Mode « en cours »

Pendant les trois soirs :

- la ligne d'état du héros reste statique, sans pastille ;
- le soir du jour porte `aria-current="date"` dans « Au programme » (ACC-03) ;
- « Voir le programme de ce soir » peut devenir le bouton principal du héros, vers `/evenements?date=${code}` (nouvelle clé `editorial.tonightProgramme` : « Voir le programme de ce soir » / « See tonight's programme » ; §6, question n° 10).

### 4.3 Programme

**Captures :** `03-programme-1366-fold`, `03-programme-1920-fold`, `03-programme-390-fold`, `03-programme-1366-scrolled`, `03-programme-390-scrolled`, `04-programme-past-1366-scrolled`, `04-programme-past-390-scrolled`, `05-filter-dept-open-1366`, `06-programme-map-1366`, `06-programme-map-390`, `17-en-programme-390-fold`, `25-kbd-programme-tab30-1366`, `26-kbd-programme-shifttab-1366`. Bandeaux Pass Patrimoine et cookies sur cette page : §4.13.

La spec de la page événement touche déjà trois points de cette page : la barre de filtres collante (étape A2, `filter-bar.tsx:281`), le bouton « Près de moi » (étape A6) et le bouton carnet des cartes (§6.2). Les correctifs ci-dessous s'y raccordent sans les refaire.

**À garder**

- Les soirs du festival en boutons `aria-pressed`, avec la date longue en `sr-only` (« Ven 21, vendredi 21 mai ») : le test des soirs combinés en dépend.
- Le compteur de résultats en `aria-live="polite"`.
- Le choix de l'édition avec `aria-current="page"`, et le repli « Chercher dans les éditions précédentes » quand l'édition en cours ne donne rien.
- Les filtres dans l'URL : une recherche filtrée se partage et survit au bouton Retour.
- Sur la carte : le regroupement des points et le zoom au clic.
- « Près de moi », avec un message clair quand rien n'est à moins de 50 km.
- Le bouton carnet posé à côté du lien de la carte, et non dedans.

#### PRG-01 · Majeur · Aucun événement visible à l'arrivée

**Captures :** `03-programme-1366-fold`, `03-programme-390-fold`, `17-en-programme-390-fold`.

**Constat :**

- À 1366×768, le premier contenu utile commence à 665 px.
  - En-tête et bandeaux occupent 0–248 px.
  - Vient ensuite une bande de 377 px (`evenements/page.tsx:167`) : un repère, un h1 italique de 88 px, un sous-titre en Cormorant italique et deux onglets en capitales.
  - La recherche occupe 665–712 px, les filtres commencent à 738 px : aucune carte sans défiler.
- À 390×844, la bande va jusqu'à 610 px, et les rangées de contrôles repoussent la première carte loin sous la ligne de flottaison.
- Le nombre d'événements est dit trois fois :
  - le repère « ¶ Programme — 4 événements » (`:168–170`) ;
  - le sous-titre « Découvrez les 4 événements du festival à travers la Normandie » (`:174–178`) ;
  - le compteur des filtres.
- `filters.eventCount` n'a pas de forme au singulier : un filtre qui garde un seul résultat affiche « 1 événements ».
- La page s'appelle « Programme » dans la navigation et le repère, mais « Événements » dans le h1 et le titre de l'onglet. En anglais : « Programme », puis « Events ».
- Le titre et la description des métadonnées sont écrits en dur dans le fichier, en français et en anglais (`:44–52`).

**Pourquoi ça gêne :** c'est la page la plus utile du site, et elle oblige à défiler avant de voir le moindre événement. Le nombre répété trois fois prend la place de l'essentiel. Un nom qui change entre le menu et la page brouille le repérage.

**Correctif** (T16) :

1. Dans `app/[locale]/(public)/evenements/page.tsx`, remplacer la bande `:166–207` par `PageHeader` (§3.3), sans surtitre ni chapô :

   ```tsx
   <PageHeader title={t("events.title")}>
     <nav aria-label={t("events.editionNav")} className="flex flex-wrap gap-x-6 gap-y-1">
       {editionLinks.map((link) => {
         const active = programmeEdition === link.key
         return (
           <Link
             key={link.key}
             href={link.href}
             aria-current={active ? "page" : undefined}
             className={cn(
               "text-ev-button inline-flex min-h-11 items-center font-sans font-medium transition-colors",
               active
                 ? "text-foreground decoration-primary underline decoration-2 underline-offset-8"
                 : "text-ed-bone hover:text-primary"
             )}
           >
             {link.label}
           </Link>
         )
       })}
     </nav>
     {editionFallback ? (
       <Notice role="status" className="mt-4">
         {t("events.editionFallback", { year: edition.year })}
       </Notice>
     ) : null}
   </PageHeader>
   ```

   Les onglets deviennent des liens soulignés, sans boîte ni capitales, et tiennent sur une ligne à 390 px.
2. Supprimer le repère et le sous-titre, puis les clés `events.subtitle` et `events.pastSubtitle` (fr et en), qui ne servent nulle part ailleurs. Le nombre d'événements ne s'affiche plus qu'une fois, dans la ligne de résultats (PRG-03).
3. Mettre `filters.eventCount` au pluriel ICU :
   - fr : `{count, plural, one {# événement} other {# événements}}` (le français met 0 et 1 au singulier) ;
   - en : `{count, plural, one {# event} other {# events}}`.
4. Conteneur (`:211`) : `cn(CONTAINER, "pb-16")` à la place de `mx-auto max-w-7xl px-4 py-8 md:px-6 md:py-10`. Le `PageHeader` donne déjà l'espace du haut.
5. Métadonnées :
   - `generateMetadata` lit `getTranslations({ locale })`, avec `title: t("events.title")` ;
   - nouvelle clé `events.metaDescription`, qui reprend mot pour mot les deux descriptions actuelles (`:46–49`) ;
   - supprimer `frenchTitle`, `englishTitle`, `frenchDesc`, `englishDesc` et les deux ternaires.

Faut-il un h1 « Programme » pour aligner la page sur le menu ? C'est une question pour Cédric (§6, question n° 12). Si oui :

- `events.title` devient « Programme » / « Programme » ;
- mettre à jour `e2e/events.spec.ts:6`, `:7` et `:116`, ainsi que `e2e/seo.spec.ts:67`, `:70` et `:136`.

**Recette :**

- Bandeau cookies fermé, le haut de la première carte est visible sans défiler :
  - `boundingBox().y` < 728 à 1366×768 et < 804 à 390×844, soit au moins 40 px de carte visibles ;
  - estimation après CHR-02 et PRG-03 : ≈ 690 px et ≈ 530 px.
- Le nombre d'événements n'apparaît qu'une fois ; « 1 événement » au singulier.
- Les deux liens d'édition tiennent sur une ligne à 390 px.
- `e2e/programme-edition.spec.ts` passe sans modification.

#### PRG-02 · Majeur · Deux champs de recherche qui ne se ressemblent pas

**Captures :** `03-programme-1366-fold`, `03-programme-390-fold`, `22-header-search-1366`.

**Constat :**

- À 1366 px, deux champs de recherche sont visibles en même temps :
  - celui de la barre utilitaire (« Chercher une ville, un lieu… », en Cormorant italique) ;
  - celui de la page (« Rechercher une ville... », avec trois points au lieu de « … »).

  Ils mènent au même endroit, avec deux textes différents.
- Le champ de la page (`events-search-bar.tsx:91`) :
  - bordure `border-white/10` à ≈ 1,3:1 ;
  - texte de 14 px sous `md` : Safari iOS zoome dans tout champ de moins de 16 px ;
  - anneau de focus `ring-primary/50` à ≈ 2,8:1 à la place du contour global ;
  - croix d'effacement grise native de WebKit.
- Le nom accessible « Rechercher un événement par ville » est trop étroit : la recherche porte aussi sur le titre et le lieu (`lib/search.ts`).

**Pourquoi ça gêne :** deux champs pour la même action font hésiter : lequel utiliser, et donnent-ils le même résultat ? Un champ qui se distingue mal du fond, avec un focus peu visible, gêne les personnes malvoyantes (RGAA 3.3 et 10.7).

**Correctif** (T16, avec CHR-05) :

- CHR-05 masque la recherche de l'en-tête sur `/evenements` : il ne reste qu'un champ sur la page.
- Champ (`events-search-bar.tsx:91`) :
  - classes : `cn(FIELD, "min-h-12 pl-10 placeholder:text-ed-mute [&::-webkit-search-cancel-button]:appearance-none")` ;
  - supprimer `h-10`, `md:h-12`, `rounded-lg`, `border-white/10`, `bg-white/5`, `text-sm`, `md:text-base`, ainsi que les classes `focus-visible:ring-*` et `focus-visible:outline-none` : le contour global s'applique (T02).
- Icône (`:75–78`) : `text-ed-mute pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2`.
- Messages, comme en CHR-05 :
  - texte indicatif : `editorial.searchPlaceholder`, qui devient « Ville, lieu ou événement » / « Town, place or event » ; supprimer `search.placeholder`, qui ne sert nulle part ailleurs ;
  - `search.ariaLabel` devient « Rechercher un événement » / « Search for an event ». La recherche de l'en-tête emploie la même clé (`header.tsx:41`). Les tests `e2e/events.spec.ts:26–28` et `e2e/home.spec.ts:28–33` (`/Rechercher un événement/i`) passent toujours.
- Garder le rôle `combobox` et `id="events-city-suggestions"` (PRG-04).

**Recette :**

- Un seul champ de recherche sur `/fr/evenements` à 1366 px.
- Bordure à 3:1 au moins ; texte de 16 px à 390 px.
- Contour ambre de 2 px au focus ; plus de croix grise.

#### PRG-03 · Majeur · La barre de filtres : une boîte, cinq styles, des menus inaccessibles

**Captures :** `03-programme-1366-fold`, `03-programme-390-fold`, `05-filter-dept-open-1366`, `25-kbd-programme-tab30-1366`.

**Constat :**

- **Une boîte qui ne colle pas.**
  - Tous les contrôles sont dans une boîte (`filter-bar.tsx:281`) : dégradé, flou, cadre arrondi à partir de `md`, `sticky top-16`.
  - Or l'élément collant est le seul enfant de la racine (`:279`), elle-même seule dans le `div.mb-6` de la page (`evenements/page.tsx:219–230`). Son parent n'est pas plus haut que lui : il n'a aucune course et défile avec la page (`25-kbd-programme-tab30-1366`). L'effet collant ne s'est jamais vu.
- **Cinq styles de contrôles :** menus déroulants arrondis, puces rondes pour les soirs, bouton PMR carré sans texte, puce Pass, compteur gris. Le texte est en Cormorant hérité de la page, de 12 à 14 px.
- **Menus déroulants maison** (`:284–409`) :
  - des `button role="option"` dans un `div role="listbox"`, sans flèches ni Échap ;
  - le menu ne se ferme qu'au clic extérieur : quitté par Tab, il reste ouvert par-dessus la liste ;
  - les départements sans événement restent cliquables (`opacity-50`, `:332`). Avec les données de 2027, c'est le cas de quatre départements sur cinq.
- **Noms accessibles faux.** Le bouton garde `aria-label="Département"` (`:293` ; `:357` pour la catégorie), alors qu'il affiche « Calvados » une fois le choix fait. Une commande vocale « cliquer Calvados » échoue, et le lecteur d'écran ne dit pas la valeur choisie (RGAA 11.9 ; WCAG 2.5.3).
- **PMR :** une icône seule (`:444`, sans `aria-hidden`) avec trois noms superposés : `title`, `aria-label` et un `span sr-only` (`:440–445`).
- **Puces des filtres actifs** (`:508–530`) : elles répètent ce que les contrôles montrent déjà. « Tout effacer » porte un `aria-label` identique à son texte (`:525`).
- À 390 px, les contrôles occupent cinq rangées avant les résultats (`03-programme-390-fold`).

**Pourquoi ça gêne :** c'est le cœur de la page.

- Au lecteur d'écran, les menus s'annoncent comme des listes mais ne se pilotent pas comme des listes (RGAA 7.1).
- À l'œil, cinq formes de boutons sur une seule rangée font du bruit.
- L'effet collant coûte un dégradé et un flou pour rien.

**Correctif** (T17 pour la structure, T18 pour les menus natifs et les puces) :

1. **Sans boîte.** Supprimer la boîte `:281` (dégradé, flou, cadre, `sticky`, marges négatives) et le `space-y-4` de la racine `:279`.
2. **Rangée des filtres**, en `flex flex-wrap items-end gap-3`, dans cet ordre :
   - **Les soirs**, dans `<div role="group" aria-label={t("filters.nights")} className="flex flex-wrap gap-2">`.
     - Nouvelle clé `filters.nights` : « Soirs du festival » / « Festival nights ».
     - Chaque puce en `cn(CHIP, pressed && CHIP_SELECTED)`, en gardant `{option.short}` et le `span sr-only` de la date longue.
   - **Sous `lg`, un bouton qui ouvre les autres filtres :**

     ```tsx
     <button
       type="button"
       aria-expanded={filtersOpen}
       aria-controls="programme-filters"
       onClick={() => setFiltersOpen((open) => !open)}
       className={cn(CHIP, "lg:hidden")}
     >
       <SlidersHorizontal className="size-4" aria-hidden="true" />
       {t("filters.toggle", { count: panelCount })}
     </button>
     ```

     - État : `const [filtersOpen, setFiltersOpen] = useState(false)`.
     - Nombre de filtres actifs dans le panneau : `const panelCount = [selectedDept, selectedCategory, selectedTheme].filter(Boolean).length + (pmrEnabled ? 1 : 0) + (passOnly ? 1 : 0)`.
     - Nouvelle clé `filters.toggle` : `{count, plural, =0 {Filtres} other {Filtres (#)}}` / `{count, plural, =0 {Filters} other {Filters (#)}}`.
   - **Le panneau** `<div id="programme-filters" className={cn("flex basis-full flex-wrap items-end gap-3 lg:basis-auto", !filtersOpen && "max-lg:hidden")}>`.
     - Il est toujours visible à partir de `lg`.
     - Il contient le département, la catégorie, PMR, Pass et les thématiques.
3. **Menus natifs** (T18). Le département et la catégorie deviennent des `select` :

   ```tsx
   <div className="flex flex-col gap-1">
     <label htmlFor="filter-dept" className="text-ed-bone text-ev-label font-sans font-medium">
       {t("filters.department")}
     </label>
     <div className="relative">
       <select
         id="filter-dept"
         value={selectedDept}
         onChange={(event) => handleDeptChange(event.target.value)}
         className={cn(FIELD, "min-h-11 appearance-none pr-10")}
       >
         <option value="">{t("filters.allDepartments")}</option>
         {DEPARTMENT_OPTIONS.map((option) => {
           const count = counts?.departments[option.value.toUpperCase()] ?? 0
           return (
             <option
               key={option.value}
               value={option.value}
               disabled={count === 0 && selectedDept !== option.value}
             >
               {t(`departments.${option.labelKey}`)} ({count})
             </option>
           )
         })}
       </select>
       <ChevronDown
         className="text-primary pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2"
         aria-hidden="true"
       />
     </div>
   </div>
   ```

   - `const handleDeptChange = (value: string) => { setSelectedDept(value); updateUrl(value, selectedCategory, selectedDates, pmrEnabled) }`.
   - Même chose pour la catégorie : `id="filter-category"`, première option `filters.allCategories`.
   - Nouvelles clés : `filters.allDepartments` « Tous les départements » / « All departments » ; `filters.allCategories` « Toutes les catégories » / « All categories ».
   - Supprimer `openDropdown`, `DropdownState`, `deptRef`, `categoryRef`, l'effet de clic extérieur (`:69–81`), `handleDeptSelect`, `handleCategorySelect` et les imports devenus inutiles (`useRef`, `useEffect`, `X`).
4. **PMR, Pass et thématiques en puces à texte visible** (T18) :
   - **PMR :**
     - classes : `cn(CHIP, pmrEnabled && CHIP_SELECTED)` ;
     - icône `Accessibility` en `size-4 aria-hidden`, texte `t("filters.pmr")` visible ;
     - supprimer `title`, `aria-label` et le `span sr-only`.
   - **Pass :**
     - classes : `cn(CHIP, passOnly && CHIP_SELECTED)` ;
     - le nombre en `tabular-nums`, sans `text-muted-foreground` ;
     - le nom reste « Sites du Pass Patrimoine (n) » : `e2e/pass-patrimoine.spec.ts:110` et `:119` le cherchent avec `/Sites du Pass Patrimoine/`.
   - **Thématiques** (`:475–506`) : mêmes puces ; la pastille de couleur garde `aria-hidden`.
5. **Plus de puces de filtres actifs** (à confirmer par Cédric, §6, question n° 14).
   - Supprimer le bloc `:508–530`, ainsi que `activeFilters`, `getFilterLabel` et `removeFilter`.
   - Supprimer les clés devenues inutiles : `filters.removeFilter`, `filters.filterBy` et `filters.theme`.
   - Les contrôles montrent déjà l'état ; « Tout effacer » passe dans la ligne de résultats.
6. **Ligne de résultats.**
   - `FilterBar` reçoit une prop `actions?: ReactNode`.
   - La page lui passe `NearbyButton` (dans son `Suspense`) et `ViewToggle`, et supprime sa propre rangée (`:232–238`).
   - Sous les filtres :

   ```tsx
   <div className="border-primary/15 mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b pb-3">
     <div className="flex items-center gap-x-6">
       <p aria-live="polite" aria-atomic="true" className="text-ev-meta text-ed-bone font-sans">
         {t("filters.eventCount", { count: total })}
       </p>
       {hasActiveFilters ? (
         <button type="button" onClick={clearAll} className={BUTTON_QUIET}>
           {t("filters.clearAll")}
         </button>
       ) : null}
     </div>
     {actions ? <div className="flex items-center gap-3">{actions}</div> : null}
   </div>
   ```

   Le compteur reste seul dans son élément : `e2e/programme-edition.spec.ts:36` et `:48` le cherchent avec `^${n} événements?$`.
7. **Effet collant : à décider (§6, question n° 13).**
   - **Option A, recommandée :** plus rien ne colle sous l'en-tête. Les filtres sont en haut d'une liste de 12 cartes par page (`lib/queries/events.ts:15`).
   - **Option B :** seule la ligne de résultats colle, opaque (`bg-background`), en `sticky top-(--header-offset) z-30`, 64 px au plus. Il faut alors sortir cette ligne de `FilterBar` et la poser dans le même parent que la grille, pour lui donner une course : une journée de plus.
   - Dans les deux cas, prévenir le responsable de la spec : le test « Filter bar flush » (§11.3, étape A2) suppose une barre collante. En option A, on le retire ; en option B, il vise la ligne de résultats.
8. **Tests :**
   - `e2e/events.spec.ts:47–59` : `await page.getByLabel("Catégorie").selectOption("illuminations")`, puis attendre `category=illuminations`.
   - `e2e/events.spec.ts:87–97` :
     - sur `/evenements?category=illuminations`, `getByLabel("Catégorie")` vaut `illuminations` ;
     - `selectOption("")`, ou un clic sur « Tout effacer », retire `category` de l'URL.
   - Nouveau test à 390×844 :
     - le panneau est masqué et « Filtres » porte `aria-expanded="false"` ;
     - un clic l'ouvre et fait apparaître « Département ».
   - `e2e/events.spec.ts:61–85` (soirs combinés) et `e2e/a11y-keyboard.spec.ts:36–50` passent sans changement.

**Recette :**

- Le département et la catégorie se pilotent comme tout `select` natif : flèches, Échap, première lettre.
- Le nom accessible de chaque contrôle reprend son texte visible.
- À 390 px, les soirs et « Filtres » tiennent sur une ligne, et le panneau s'ouvre en dessous.
- Plus de dégradé, de flou ni de cadre autour des filtres ; un seul compteur sur la page.

#### PRG-04 · Majeur · Suggestions de ville et langue perdue

**Captures :** aucune. Vu au clavier et dans le code.

**Constat :**

- Le champ de recherche est un `combobox` (`events-search-bar.tsx:79–98`), mais :
  - chaque option (`li role="option"`, `:108`) contient un `button` (`:109–119`), alors qu'une option ne doit pas contenir d'élément interactif ;
  - il n'a ni flèches, ni Échap, ni `aria-activedescendant`, et `aria-selected` vaut toujours `false` ;
  - la liste ne se ferme qu'au clic extérieur (`:55–63`) : quand on quitte le champ par Tab, elle reste ouverte par-dessus les filtres.
- Les contrôles du programme envoient des adresses sans la langue.
  - Ils importent le routeur de `next/navigation` :
    - `events-search-bar.tsx:4` (envoi en `:45`) ;
    - `filter-bar.tsx:4` (`:125`, `:173`, `:184`) ;
    - `view-toggle.tsx:3` (`:22`).
  - Le middleware redirige `/evenements?…` et redevine la langue : d'abord le cookie, sinon la langue du navigateur. Chaque filtre coûte une redirection, avec un risque de changer de langue en route.
  - `nearby-button.tsx:74` et `:90` ont le même défaut ; l'étape A6 de la spec le corrige (note 9 du §1).

**Pourquoi ça gêne :**

- Au clavier, on n'atteint une suggestion qu'en tabulant jusqu'à elle, au lieu des flèches qu'annonce le rôle `combobox`. Le lecteur d'écran ne dit pas l'option active (RGAA 7.1).
- Une liste restée ouverte cache les filtres.
- Un visiteur anglophone qui filtre peut se retrouver en français.

**Correctif** (T19) :

1. **Langue.**
   - Dans `events-search-bar.tsx`, `filter-bar.tsx` et `view-toggle.tsx`, importer `useRouter` de `@/lib/i18n/routing` au lieu de `next/navigation`. `useSearchParams` reste importé de `next/navigation`.
   - Les chemins avec paramètres (`/evenements?dept=calvados`) restent valides : la configuration n'a pas de `pathnames`, et le routeur ajoute la langue courante.
2. **Combobox** au modèle APG des suggestions :
   - **État :** `activeIndex`, qui vaut −1 au départ et à chaque frappe.
   - **Clavier :**
     - `ArrowDown` et `ArrowUp` ouvrent la liste et déplacent `activeIndex`, en boucle ;
     - `Enter` choisit l'option active s'il y en a une, sinon envoie la recherche ;
     - `Escape` ferme la liste.
   - **Champ :** `aria-activedescendant={activeIndex >= 0 ? `events-city-option-${activeIndex}` : undefined}`.
   - **Options :** `<li id={`events-city-option-${index}`} role="option" aria-selected={index === activeIndex} onMouseDown={(event) => event.preventDefault()} onClick={() => handleSelectCity(city)}>`, sans `button` à l'intérieur.
   - **Fermeture :** fermer la liste quand le champ perd le focus. Le `preventDefault` du `mousedown` préserve le clic sur une option.
   - **Classes :**
     - liste : `bg-ed-bg-soft border-primary/60 absolute top-full right-0 left-0 z-10 mt-1 border`, sans flou ni coins arrondis ;
     - option : `text-ev-meta min-h-11 cursor-pointer px-4 py-3` ;
     - option active : `bg-primary/15 text-foreground`.
   - Garder `id="events-city-suggestions"` (`e2e/events.spec.ts:33`).
3. **Tests** dans `e2e/events.spec.ts` :
   - taper « Ca », puis `ArrowDown` et `Enter` : l'URL contient `search=` suivi de la première suggestion ;
   - taper « Ca », puis `Escape` : `#events-city-suggestions` est masqué ;
   - sur `/en/evenements`, choisir un soir puis lancer une recherche : l'URL reste en `/en/` (`await expect(page).toHaveURL(/\/en\/evenements\?/)`).

**Recette :**

- On choisit une suggestion au clavier sans Tab, et Échap ferme la liste.
- Toutes les navigations du programme vont vers `/fr/…` ou `/en/…`, sans redirection 307 dans l'onglet Réseau.

#### PRG-05 · Majeur · Cartes en boîte, données en Cormorant et en mono

**Captures :** `03-programme-1366-scrolled`, `03-programme-390-scrolled`, `04-programme-past-1366-scrolled`, `04-programme-past-390-scrolled`, `25-kbd-programme-tab30-1366`, `26-kbd-programme-shifttab-1366`.

**Constat** (`components/events/event-list-card.tsx`) :

- **Une boîte animée.**
  - Chaque carte a un fond, une bordure, un halo au survol (`ed-halo`) et un anneau de focus `ring-primary/50` à ≈ 2,8:1 (`:32–35`). Dans `25-kbd-programme-tab30-1366`, la troisième carte a le focus, et cela ne se voit presque pas.
  - Les cartes entrent en glissant (`animate-fade-in-up`, `:31`), une à une (`evenements/page.tsx:265–274`).
- **L'image est chargée** : la catégorie en capitales espacées dans une boîte floutée (`:46–48`), le bouton carnet, parfois la pastille PMR et la collecte. Jusqu'à quatre éléments sur une photo.
- **Les données sont peu lisibles.**
  - Le lieu est en Cormorant italique de 14 px, à 85 % d'opacité (`:73–76`).
  - La date et l'heure sont en mono capitales de 12 px : « VEN. 21 MAI » (`:87–92`).
- **Les éditions passées n'ont pas d'année** : « SAM. 11 AVRIL » ne dit pas de quelle année il s'agit (`25-kbd-programme-tab30-1366`).
- **Les défauts de saisie se voient** :
  - « , VALOGNES » quand le lieu est vide ;
  - « Eglise , AMFREVILLE », avec une espace avant la virgule ;
  - des communes en capitales : « VIEUX », « MARDILLY », « CRESSEVEUILLE ».
- **PMR :** la pastille (`:49–57`) est un `span` avec `title` et `aria-label`. Un `aria-label` sur un `span` sans rôle n'est pas lu de façon fiable.

**Pourquoi ça gêne :**

- Le lieu, la date et l'heure sont ce que le visiteur cherche, et ce sont les textes les moins lisibles de la carte.
- Les boîtes alignées forment une grille de cadres qui ajoute au bruit (§2).
- Le focus presque invisible n'est pas conforme au RGAA 10.7.

**Correctif** (T09) :

1. **Carte sans boîte** (§3.4). Garder le `Link` qui englobe toute la carte, avec le `h3` dedans : `e2e/events.spec.ts:19–21` le cherche dans le lien.
   - Lien : `group flex h-full flex-col outline-offset-4`.
     - Supprimer `bg-ed-bg-soft`, `border`, `border-primary/20`, `hover:border-primary/50` et `ed-halo`.
     - Supprimer aussi les classes `focus-visible:ring-*` et `focus-visible:outline-none` : le contour global s'applique.
   - Racine (`:31`) : `cn("relative", className)`, sans `animate-fade-in-up`.
   - `EventThumb` (`:44`) : `aspect-[16/10] w-full`, sans bordure.
2. **Sur l'image, seulement la collecte.**
   - Pastille (`:58–66`) : `bg-primary text-primary-foreground text-ev-label absolute right-3 bottom-3 px-2 py-1 font-sans font-semibold`, sans capitales ni espacement.
   - Le texte « Collecte » ne change pas : `e2e/fundraising.spec.ts:104–105` le cherche.
   - Le bouton carnet reste en haut à droite (`:95`), inchangé (spec §6.2).
3. **Le texte sous l'image**, dans un `div` en `flex flex-col gap-1.5 pt-4` (`:69`) :
   - **Titre :** `cn(HEADING_3, "group-hover:text-primary transition-colors")`.
   - **Lieu :** `text-ev-meta text-ed-bone`, avec le texte `[event.location?.trim(), event.city?.trim()].filter(Boolean).join(", ")`.
   - **Date :** `text-ev-meta text-ed-mute first-letter:uppercase`, en romain et sur une ligne : « Ven. 22 mai · 21:00 ». L'heure suit la date, sans couleur ambre.
   - **Étiquettes :** une ligne en `text-ev-label text-primary flex flex-wrap gap-x-3 font-medium`, qui contient :
     - la catégorie, en texte simple, sans boîte ;
     - « Accessible PMR » en texte visible, après l'icône en `aria-hidden`. Ce texte remplace la pastille `:49–57`.
     - le badge Pass, en gardant `data-testid="pass-patrimoine-card-badge"` dans le lien (`e2e/pass-patrimoine.spec.ts:108–109` et `:117–118`).
4. **L'année pour les éditions passées.**
   - Nouvelle prop `showYear?: boolean`, que la page passe quand `programmeEdition === "past"`.
   - Avec `showYear`, la date passe par `formatFullDateRange(start, end, locale)` (étape A7 de la spec) : « samedi 11 avril 2026 · 18:00 ».
   - Livrer ce point après l'étape A7.
5. **Grille** (`evenements/page.tsx:263–278`) :
   - classes : `grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3` ;
   - rendre les cartes directement : supprimer les `div` intermédiaires et `--stagger-index`.
6. **Tests :**
   - `e2e/motion.spec.ts:83–93` cible `a.ed-halo` : le réécrire selon le §3.5.
   - `e2e/a11y-screen-reader.spec.ts:100–107` (images en `alt=""` dans le lien) passe sans changement.

Les communes en capitales viennent des données des éditions précédentes. Les deux imports actuels mettent déjà une majuscule initiale aux communes qu'ils créent (`toTitleCase`, `lib/tourinsoft/map.ts:96–105` et `lib/directus/map.ts:55`), sans rétablir les accents. Corriger les anciennes dans les données ou à l'affichage : c'est une question pour Cédric (§6, question n° 15). Si l'affichage est retenu, regrouper les deux copies de `toTitleCase` dans un module sans dépendance à Prisma (par exemple `lib/text/title-case.ts`, importé par `lib/tourinsoft/map.ts` et `lib/directus/map.ts`), avec un `formatCity(city)` qui ne l'applique que si `city === city.toLocaleUpperCase("fr")`. L'utiliser dans la carte d'événement (T09) et dans la bulle de la carte (T26).

**Recette :**

- À 1366 et 390 px, plus de cadre autour des cartes.
- Le lieu et la date sont en Inter de 14 px, sans capitales forcées.
- « , VALOGNES » devient « VALOGNES ».
- Les cartes des éditions passées affichent l'année.
- Le contour de focus de 2 px est visible autour de la carte entière.

#### PRG-06 · Mineur · La carte : noms anglais, ancienne palette, bulles minuscules

**Captures :** `06-programme-map-1366`, `06-programme-map-390`.

**Constat** (`components/events/events-map.tsx`) :

- **Ancienne palette.**
  - Les groupes et le halo de survol sont dans l'ambre de l'ancienne palette (`#f59e0b`, `:129` et `:161`), avec un contour blanc de 3 px (`:131`).
  - Les points seuls ont un contour blanc de 2,5 px (`:176`).
  - L'ensemble tranche avec l'ambre du site, `#f0904a`.
- **Noms en anglais** : « Channel », « Guernsey ». `mapboxLocale` (`lib/map/mapbox-locale.ts`) ne traduit que les boutons, et le constructeur (`:68–77`) ne passe pas l'option `language`.
- **La bulle** (`:243–256`) est du HTML écrit en dur :
  - fond ardoise `#1e293b`, coins arrondis ;
  - textes de 11 à 12 px ;
  - émojis « 📍 » et « 📅 », lus à voix haute ;
  - « Voir l'événement → » écrit dans un ternaire (`:232`) ;
  - une image dont l'`alt` répète le titre (`:231`).
- **Le cadre** est arrondi (`:48` ; `events-map-wrapper.tsx:21`), et le message « aucun point » (`:303–309`) est une boîte grise.
- **Les textes d'aide** parlent de « vue liste » et de « vue grille » (`a11y.mapDescription`, `a11y.mapSrOnly`), alors que le bouton s'appelle « Grille ».
- **À 390 px** (`06-programme-map-390`), le cadrage initial va de Londres à Nantes : la Normandie occupe un tiers de la carte.

**Pourquoi ça gêne :** des noms anglais sur la version française et une bulle en 11 px cassent la cohérence et la lecture. Les émojis ajoutent du bruit à l'écoute.

**Correctif** (T26) :

1. **Couleurs.**
   - Groupes et halo en `#f0904a`.
   - Texte des groupes en `#0f172a` (7,6:1).
   - Contour `#f4ebd9` de 2 px.
   - Rayons de 16, 20, 26 et 32 px aux mêmes paliers, au lieu de 22, 28, 36 et 44 px ; opacité 1.
   - Les points seuls gardent `pinColor`, avec le même contour `#f4ebd9` de 2 px.
2. **Langue.**
   - Ajouter `language: locale` au constructeur `mapboxgl.Map` (`:68–77`) : mapbox-gl 3 traduit alors les noms des styles Mapbox.
   - Si `dark-v11` ne suit pas, appliquer `["coalesce", ["get", `name_${locale}`], ["get", "name"]]` au `text-field` des couches de symboles, au chargement du style.
3. **Bulle :** réécrire le HTML d'`openPopup` (`:220–260`).
   - **Conteneur :** fond `#121a30`, bordure `1px solid rgba(240,144,74,.35)`, coins droits. Les règles globales de `globals.css:429–450` (coins de 8 px, pointe `#1e293b`) restent pour la carte de la page événement. Les surcharger seulement sous `.pel-popup`, la classe de cette bulle (`:238`) : `.pel-popup .mapboxgl-popup-content { border-radius: 0 }` et `.pel-popup .mapboxgl-popup-tip { border-top-color: #121a30 }`.
   - **Titre** en 15 px, graisse 600, `#f4ebd9`.
   - **Une ligne de méta** en 13 px, `#dcd4be` : catégorie · commune · date · heure, sans émoji.
   - **Lien :**
     - couleur `#f0904a`, 15 px ;
     - `display:inline-flex; align-items:center; min-height:44px` ;
     - texte tiré d'une nouvelle clé `events.viewEvent` (« Voir l'événement » / « View event »), passée au composant.
   - **Pas d'image** : la bulle reste courte (§6, question n° 16).
   - Ne pas reprendre tel quel le `popupHtml` de `lib/map/markers.ts`. L'étape A8 l'y déplace sans changement, donc avec l'ancienne palette (note 10 du §1).
4. **Cadre et attente.**
   - `events-map-wrapper.tsx:21` : `h-[500px] w-full border border-primary/20 md:h-[650px]`.
   - Espace réservé (`:12`) : `bg-ed-bg-soft`.
   - Supprimer `rounded-xl` de `events-map.tsx:48`.
   - Message « aucun point » (`:303–309`) : un `Notice`, avec un texte reformulé pour `a11y.noGpsEvents` : « Aucun de ces événements n'a de position sur la carte. » / « None of these events has a map position. »
5. **Cadrage sur mobile :** dans `fitBounds` (`:196–202`), `padding: 24` au lieu de 60 quand le conteneur fait moins de 640 px de large.
6. **Textes d'aide :**
   - `a11y.mapDescription` : « Carte des événements du festival en Normandie. » / « Map of the festival events in Normandy. »
   - `a11y.mapSrOnly` : « Les mêmes événements existent en grille : bouton « Grille », au-dessus de la carte. » / « The same events are available as a grid: "Grid" button, above the map. »

La carte de l'accueil (`home-map.tsx`) utilise le même composant et en profite. La carte du carnet en sort : la spec la réécrit (étape B6, `travel-book-map-canvas.tsx`).

**Recette :**

- Sur `/fr/evenements?view=map`, la Manche s'appelle « Manche » et Guernesey « Guernesey ».
- Plus aucun `#f59e0b` dans `events-map.tsx`.
- La bulle n'a aucun texte sous 13 px, ni émoji.
- À 390 px, la Normandie remplit la largeur de la carte.

#### PRG-07 · Mineur · Une pagination en français dans les deux langues

**Captures :** aucune. Vu dans le code.

**Constat** (`components/events/pagination.tsx`) :

- Les libellés sont en français et écrits en dur, y compris sur `/en` :
  - `aria-label="Pagination des événements"` (`:32`) ;
  - « Page précédente » (`:39`) et « Page suivante » (`:84`) ;
  - `Page ${p}` (`:70`).
- Les boutons sont des boîtes arrondies de l'ancienne palette (`:38`, `:83`), avec un anneau de focus `ring-primary/50`.
- Précédent et suivant désactivés sont des `span aria-disabled` (`:44–49`, `:89–94`) : annoncés, mais inutilisables.

**Pourquoi ça gêne :** sur la version anglaise, un lecteur d'écran lit ces libellés français avec une prononciation anglaise (RGAA 8.7). Les boîtes ajoutent une rangée de cadres sous la grille.

**Correctif** (T27) :

- **Messages :** nouvel espace `pagination`, avec :
  - `label` : « Pages de résultats » / « Result pages » ;
  - `previous` : « Page précédente » / « Previous page » ;
  - `next` : « Page suivante » / « Next page » ;
  - `page` : « Page {page} » / « Page {page} ».
- **Numéros :** `text-ed-bone hover:text-primary text-ev-button inline-flex size-11 items-center justify-center font-sans font-medium tabular-nums transition-colors`.
  - Page courante : `text-foreground decoration-primary underline decoration-2 underline-offset-8`.
  - `aria-current="page"` ne change pas.
- **Précédent et suivant :**
  - `BUTTON_QUIET`, icône en `aria-hidden` ;
  - texte dans `<span className="sr-only sm:not-sr-only">` (demande T01), sans `aria-label` ;
  - ne pas les afficher sur la première et la dernière page, au lieu d'un `span aria-disabled`.
- **Points de suspension** (`:53–59`) : en `aria-hidden`.
- `generatePageNumbers` (`:102–123`) ne change pas.

**Recette :** sur `/en/evenements?edition=past`, la pagination dit « Result pages », « Previous page » et « Page 2 », sans boîte autour des numéros.

#### PRG-08 · Mineur · Bascule grille/carte, message « Près de moi », état vide

**Captures :** `25-kbd-programme-tab30-1366`, `06-programme-map-390`.

**Constat :**

- **La bascule** (`components/events/view-toggle.tsx`) :
  - deux boîtes arrondies de l'ancienne palette (`:30`, `:45`), avec un anneau `focus:ring-primary/50` ;
  - des icônes sans `aria-hidden` (`:38`, `:53`) ;
  - sous `sm`, seules les icônes restent, et le nom vient d'un `aria-label` (`:36`, `:51`) ;
  - le routeur vient de `next/navigation` (PRG-04).
- **Le message de repli de « Près de moi »** (`evenements/page.tsx:240–251`) est une boîte ambrée en Cormorant de 14 px.
- **L'état vide** (`:289–304`) est une boîte de 160 px de marge intérieure, avec un titre en Fraunces italique, un conseil en Cormorant et un lien en capitales.

**Correctif** (T27) :

- **`ViewToggle` :**
  - classes : `cn(CHIP, pressed && CHIP_SELECTED)` ;
  - icônes en `aria-hidden` ;
  - texte dans `<span className="sr-only sm:not-sr-only">` (demande T01), sans `aria-label` ;
  - il passe dans la ligne de résultats via `actions` (PRG-03).
- **Message de repli :** `<Notice role="status">` avec l'icône `MapPin`, même texte (`events.nearbyFallback`), sans boîte. `nearby-button.tsx` reste du ressort de la spec (étape A6).
- **État vide**, selon le §3.4 : un `Notice`, puis un `BUTTON_SECONDARY` :

  ```tsx
  <div className="py-8">
    <Notice role="status">
      <p className="text-foreground font-medium">{t("events.noResults")}</p>
      <p>{t("events.noResultsHint")}</p>
    </Notice>
    {programmeEdition === "current" ? (
      <Link href={`/evenements?${pastSearch}`} className={cn(BUTTON_SECONDARY, "mt-6")}>
        {t("events.searchPast")}
      </Link>
    ) : null}
  </div>
  ```

  `e2e/events.spec.ts:99–102` (« Aucun événement trouvé ») et `e2e/programme-edition.spec.ts` (« Chercher dans les éditions précédentes ») passent sans changement.

**Recette :**

- À 390 px, les boutons « Grille » et « Carte » s'annoncent par leur texte.
- Le message de repli et l'état vide n'ont plus de boîte.

### 4.4 Actualités

**Captures :** `07-actualites-1366-fold`, `07-actualites-1366-full`, `07-actualites-390-fold`.

Les données de production ne contiennent qu'une actualité (« Des artistes proposent leurs services pour animer votre patrimoine ! », 11 février 2025). La grille des articles suivants (`NewsCard`) n'a été vue que dans le code.

**À garder**

- La dernière actualité mise en avant, avec une grande image.
- La vignette de repli quand un article n'a pas d'image (`data-testid="news-thumb-fallback"`).
- La date complète, avec l'année.
- Le titre en h2 à l'intérieur du lien : le lien a un nom court et exact.

#### ACT-01 · Mineur · Un en-tête de 670 px et un titre qui n'est pas celui de la page

**Captures :** `07-actualites-1366-fold`, `07-actualites-390-fold`.

**Constat** (`app/[locale]/(public)/actualites/page.tsx`) :

- La bande (`:53`, `py-14 md:py-16`) porte le repère « ¶ Actualités » (`:55`), puis un h1 qui reprend `news.subtitle` (« Les dernières nouvelles du festival Pierres en Lumières ») en `text-[clamp(2.5rem,7vw,5.5rem)]` italique (`:56–58`). À 1366, il tient sur trois lignes de 88 px et la bande se termine vers 668 px : l'article mis en avant commence sous la ligne de flottaison.
- Le nom de la page (« Actualités ») n'est qu'un repère en capitales ; le h1 est une phrase d'accroche.
- Deux bords gauches : la bande à 43 px, le contenu à 67 px.
- L'état vide (`:63–69`) est une boîte de `py-20`, avec un titre en Fraunces italique et un conseil en Cormorant.
- Le squelette de chargement (`actualites/loading.tsx` → `components/editorial/listing-skeleton.tsx`) recopie la bande (`:12`) et les cartes en boîte (`:22`).

**Pourquoi ça gêne :** le visiteur vient lire la dernière nouvelle et ne voit d'abord qu'un titre décoratif. Le lecteur d'écran annonce une phrase au lieu du nom de la page.

**Correctif** (T28) :

1. Remplacer `:52–60` par `<PageHeader title={t("news.title")} lede={t("news.subtitle")} />`.
2. Conteneur (`:62`) : `cn(CONTAINER, "pb-16")`.
3. État vide (`:63–69`) :

   ```tsx
   <Notice role="status">
     <p className="text-foreground font-medium">{t("news.noResults")}</p>
     <p>{t("news.noResultsHint")}</p>
   </Notice>
   ```

4. `ListingSkeleton` :
   - un en-tête compact `cn(CONTAINER, "pt-6 pb-8 md:pt-8 md:pb-10")` avec une barre à la place de la bande ;
   - retirer la prop `centered` : après T16, le programme est aligné à gauche lui aussi (mettre à jour `evenements/loading.tsx`) ;
   - nouvelle prop `variant?: "cards" | "rows"` : `rows` dessine des lignes `py-6` séparées par des filets, sans boîte. `actualites/loading.tsx` passe `variant="rows"`.

**Recette :**

- À 1366×768, bandeau cookies fermé, le titre de l'article mis en avant est visible sans défiler.
- Un seul bord gauche, à 67 px.
- `e2e/news.spec.ts:7–9` passe.

#### ACT-02 · Mineur · Des articles en boîte, un badge « À la une » sur une nouvelle de 2025

**Captures :** `07-actualites-1366-fold`, `07-actualites-1366-full`.

**Constat :**

- L'article mis en avant (`actualites/page.tsx:74–77`) est une boîte `bg-ed-bg-soft` à filet, avec `ed-halo` et un anneau de focus (`:76`).
- Le badge « À la une » est écrit en dur (`locale === "en" ? "Featured" : "À la une"`, `:101–103`), en capitales de 12 px sur fond ambre. Il s'affiche quel que soit l'âge de l'article : ici, 21 mois.
- La date est en mono capitales ambre (`:107`), le titre en Fraunces italique (`:112–114`), l'extrait en Cormorant léger (`:115–117`), suivi d'un faux lien « Lire l'article → » (`:118–120`).
- Les articles suivants (`:126–132`) sont des `NewsCard` en boîte (`components/news/news-card.tsx:22`), avec le même pied « Lire l'article → » (`:66–73`, ternaire en dur `:68`). L'accueil a sa propre variante, `components/home/editorial/news-row.tsx` (boîte `:42`, « → » `:65`).

**Pourquoi ça gêne :** une boîte par article, une date en capitales et un extrait en italique léger : trois obstacles pour une liste qui doit se parcourir d'un coup d'œil. Le badge annonce comme neuve une nouvelle vieille de deux ans.

**Correctif** (T28) :

1. Nouveau composant partagé `components/news/news-list-item.tsx`. Il remplace `news-card.tsx` et `news-row.tsx` (les supprimer avec `trash-put` s'ils n'ont plus d'usage).
   - Props : `article`, `headingLevel: "h2" | "h3"` (h2 sur la liste, h3 sur l'accueil), `priority`.
   - Lien : `group grid gap-4 py-6 md:grid-cols-[16rem_1fr] md:gap-8`.
   - Image en 16/10, `alt=""`, avec la vignette de repli et son `data-testid`.
   - Date (`<time>`) : `text-ed-mute text-ev-meta`.
   - Titre : `cn(HEADING_3, "group-hover:text-primary mt-1 transition-colors")`.
   - Extrait : `text-ed-bone text-ev-body mt-2 line-clamp-3`.
   - Ni pied « Lire l'article » ni flèche : le titre suffit.
   - Les éléments sont dans `<ul className="divide-primary/15 border-primary/15 divide-y border-y">`.
2. Article mis en avant, sans boîte : `group grid gap-6 md:grid-cols-[1.15fr_1fr] md:items-center md:gap-10`.
   - Libellé « À la une » seulement si `isFreshNews(article.publishedAt, now)` (ACC-06 ; créer la fonction ici si T28 passe avant T15), en `text-primary text-ev-label font-medium`. Nouvelle clé `news.featured` (« À la une » / « Featured ») à la place du ternaire de `:102`.
   - Date `text-ed-bone text-ev-meta` ; titre `cn(HEADING_2, "group-hover:text-primary transition-colors")` ; extrait `text-ed-bone text-ev-body`.
   - Action : `<span className={BUTTON_QUIET}>` avec `t("editorial.readArticle")` et `ArrowRight` (`size-4`, `aria-hidden`).
   - Retirer `ed-halo` et les classes d'anneau : le contour global s'applique (T02).

**Recette :**

- `e2e/news.spec.ts:12–36` passe : chaque lien `a[href*="/actualite/"]` contient un `h2` et un `time`.
- Ni boîte ni capitales sur `/fr/actualites`.
- Avec les données actuelles, pas de libellé « À la une ».

### 4.5 Article

**Captures :** `08-article-1366-fold`, `08-article-1366-full`, `08-article-390-fold`.

**À garder**

- La colonne de lecture étroite.
- L'image de couverture en 16/9.
- Le fil d'Ariane qui ramène à la liste.
- Les blocs riches : encadrés, boutons d'action, vidéos intégrées.

#### ART-01 · Mineur · Un fil d'Ariane et un en-tête à part

**Captures :** `08-article-1366-fold`, `08-article-390-fold`.

**Constat** (`app/[locale]/(public)/actualite/[slug]/page.tsx`) :

- Fil d'Ariane maison (`:69–100`) en mono capitales, avec ses propres clés `news.breadcrumbHome` (`:79`) et `news.breadcrumbNews` (`:90`). L'élément courant est en ambre (`:96`).
- Un repère « ¶ Actualités » (`:104`) au-dessus du h1, en `clamp(2.25rem,6vw,4.5rem)` italique (`:105–107`).
- La date en mono capitales (`:111`), au format long avec le jour de la semaine (`formatFullDate`, `:113`).

**Correctif** (T28) :

- Remplacer `:69–100` par le composant partagé :

  ```tsx
  <Breadcrumb
    items={[
      { href: "/", label: t("events.breadcrumbHome") },
      { href: "/actualites", label: t("news.breadcrumbNews") },
      { label: article.title },
    ]}
  />
  ```

  Supprimer la clé `news.breadcrumbHome`, qui n'a pas d'autre usage.
- Dans `<article>`, un `PageHeader` sans surtitre, à la place de `:103–116` :
  - `title={article.title}` ;
  - `meta={article.publishedAt ? <time dateTime={article.publishedAt}>{formatNewsDate(article.publishedAt, locale)}</time> : null}`, soit « 11 février 2025 ».
- Le repère `:104` disparaît avec l'ancien en-tête.

**Recette :** `e2e/news.spec.ts:55–57`, `:66–67` et `:89–93` passent : h1 dans `article header`, date visible, fil d'Ariane nommé « Fil d'Ariane » avec un lien « Actualités ».

#### ART-02 · Majeur · Le corps des textes en Cormorant léger

**Captures :** `08-article-1366-full`, `08-article-390-fold`, `09-festival-1366-full`.

**Constat** (`components/news/markdown-content.tsx`, rendu par défaut) :

- Paragraphes en Cormorant léger de 18 à 20 px (`:98`), listes idem (`:103–112`), citations en Fraunces léger italique (`:170–174`).
- Les h1 et h2 du texte deviennent des h2 en Fraunces italique, le second en ambre (`:61–70`) ; les h3 sont en italique (`:71–75`).
- Libellé des encadrés en mono capitales de 12 px (`:32–37`) ; bouton d'action en capitales de 12 px (`:50`).
- Anneau de focus sur les liens (`:137`).
- Titre par défaut des contenus intégrés écrit en dur, en français : `title || "Contenu intégré"` (`:151`).
- Images à filet (`:162`). La légende répète le texte alternatif en mono capitales (`:163–167`) : un lecteur d'écran lit deux fois la même chose.

**Pourquoi ça gêne :** ce sont les textes les plus longs du site, et les moins lisibles : graisse légère, petit œil, italique dans les titres. Ce composant sert aussi aux pages Le festival, mentions légales, accessibilité et inscription, et aux descriptions riches des thématiques (§4.6, §4.7, §4.9).

**Correctif** (T11, après l'étape C5 de la spec, qui interdit de toucher au rendu par défaut avant) : le rendu par défaut adopte les règles de la variante de lecture (spec §5.8).

- `p` : `text-ed-bone text-ev-body mb-5 font-sans text-pretty md:text-lg/[1.7]` (via `renderParagraph`, créé par la spec).
- `ul`, `ol` : `text-ed-bone text-ev-body marker:text-primary mb-5 ml-6 list-disc space-y-2 font-sans md:text-lg/[1.7]` (`list-decimal` pour `ol`).
- `blockquote` : `border-primary text-foreground text-ev-body my-7 border-l-2 pl-6 font-sans md:text-lg/[1.7]`, sans italique.
- Libellé d'encadré : `text-primary text-ev-label font-medium`. Bouton d'action : `BUTTON_PRIMARY`.
- Titres, la seule différence avec la variante de lecture :
  - h1 et h2 du texte → `<h2 className={cn(HEADING_2, "mt-12 mb-4")}>` ;
  - h3 → `<h3 className={cn(HEADING_3, "mt-8 mb-3")}>`.
- Liens : retirer l'anneau (`:137`) ; le contour global s'applique (T02).
- Contenus intégrés : extraire le rendu de l'iframe (`:144–157`) dans un petit composant, comme `Callout` et `CtaLink`, qui appelle `useTranslations("a11y")`. Titre par défaut : nouvelle clé `a11y.embeddedContent`, « Contenu intégré » / « Embedded content ».
- Images (`:158–169`) : sans filet. La légende vient du titre Markdown (`![alt](src "Légende")`, prop `title` du rendu `img`), pas de l'`alt` ; pas de légende sans titre. Classes de la spec : `text-ed-mute text-ev-label mt-2.5 text-center`.

**Recette :**

- Plus aucun `font-serif`, `font-light` ni `uppercase` dans `markdown-content.tsx`.
- `![Façade](x.jpg "Le château la nuit")` donne une légende « Le château la nuit » ; `![Façade](x.jpg)` n'en donne pas.
- Sur `/en`, une vidéo intégrée sans titre s'appelle « Embedded content ».

#### ART-03 · Mineur · Une couverture dont l'alternative répète le titre

**Capture :** `08-article-1366-fold`.

**Constat :** `alt={article.coverImageAlt || article.title}` (`:122`) : sans texte saisi, le lecteur d'écran relit le titre juste après le h1. La couverture a un filet (`:119`).

**Correctif** (T28) : `alt={article.coverImageAlt || ""}` ; retirer `border-primary/20` et `border` de `:119`.

#### ART-04 · Mineur · Une colonne centrée, et rien en fin d'article

**Captures :** `08-article-1366-full`, `08-article-390-fold`.

**Constat :**

- Le fil d'Ariane (`:73`) et le corps (`:102`) sont centrés en `max-w-3xl` : à 1366, ils commencent à 299 et 323 px, alors que l'en-tête du site et le pied de page sont alignés à 67 px.
- En fin d'article, il n'y a rien : il faut remonter jusqu'au fil d'Ariane pour revenir à la liste.

**Correctif** (T28) :

- `CONTAINER`, avec une colonne `max-w-[65ch]` alignée à gauche pour l'en-tête, la couverture et le corps.
- Après le corps : `<Link href="/actualites" className={cn(BUTTON_QUIET, "mt-12")}>`, avec `ArrowLeft` (`size-4`, `aria-hidden`) et `t("news.backToNews")` (« Retour aux actualités » / « Back to news », clé existante).

**Recette :** à 1366, le h1, la couverture et le premier paragraphe commencent à 67 px. Le lien « Retour aux actualités » mène à `/fr/actualites`.

### 4.6 Pages éditoriales : Le festival, mentions légales, accessibilité

**Captures :** `09-festival-1366-fold`, `09-festival-1366-full`, `09-festival-390-fold`, `13-mentions-1366-fold`, `13-mentions-390-fold`, `14-accessibilite-1366-fold`, `14-accessibilite-390-fold`.

**À garder**

- Un seul gabarit pour toutes les pages de texte (`components/editorial/classic-page.tsx`), pages libres du CMS comprises.
- La déclaration d'accessibilité générée par le site (`lib/accessibility/declaration.ts`), qui suit les tests réellement exécutés.
- Une colonne de lecture étroite et un fil d'Ariane.

#### PAG-01 · Mineur · Le gabarit des pages de texte

**Captures :** `09-festival-1366-fold`, `13-mentions-1366-fold`, `14-accessibilite-390-fold`.

**Constat** (`components/editorial/classic-page.tsx`) :

- Fil d'Ariane maison en mono capitales (`:26–46`), centré en `max-w-3xl` (`:30`).
- Bande sombre (`:48`) avec un repère (`:50`). Chaque page passe le sien, souvent en ternaire : « Le festival · depuis 2009 » (`festival/page.tsx:56`), « Page d'information » (`mentions-legales/page.tsx:56`, `accessibilite/page.tsx:50`), « Participer » (`inscription/page.tsx:62`), le nom du site (`[...rest]/page.tsx:46`, `admin/preview/page/[id]/page.tsx:31`).
- h1 en italique (`:51–53`) ; corps en Cormorant (ART-02).
- Trois bords gauches à 1366 : l'en-tête du site à 67 px, le fil d'Ariane et le titre à 299 px, le corps à 323 px.

**Correctif** (T10) :

- `ClassicPage` devient :
  - `Breadcrumb` avec `[{ href: "/", label: t("events.breadcrumbHome") }, { label: title }]` ;
  - `PageHeader title={title}` ;
  - un corps `cn(CONTAINER, "pb-16")` avec une colonne `max-w-[65ch]` : `{lead}`, puis `MarkdownContent`, puis `{children}`.
- Garder l'élément `<article>`.
- Supprimer la prop `marker`, et les repères des six appelants.

**Recette :** à 1366, un seul bord gauche à 67 px. Ces tests passent sans changement : `e2e/festival.spec.ts:14–15`, `:21–25`, `:38–46`, `:52–53`, `:59–61` ; `e2e/legal.spec.ts:14`, `:39` ; `e2e/accessibility-statement.spec.ts:50`, `:70` ; `e2e/cms-page.spec.ts:32–33`.

#### PAG-02 · Majeur · Des contenus périmés

**Captures :** `09-festival-1366-full`, `11-inscription-1366-full`.

**Constat :**

- **Le festival** (contenu du CMS) : les blocs par département annoncent encore les dates de 2026 (« 29, 30 et 31 mai 2026 ») et les numéros d'édition de 2026, alors que le site prépare l'édition du 21 au 23 mai 2027.
- **Inscription** (contenu du CMS) : « Les inscriptions pour l'édition 2026 de Pierres en Lumières sont ouvertes à partir du 17 novembre 2025. »
- **Déclaration d'accessibilité** (`lib/accessibility/declaration.ts`) :
  - elle affirme « un lien d'évitement en premier » et « contrastes des couleurs vérifiés » (`:38–39`), alors que le lien est invisible (CHR-01) et que les contours de focus sont à ≈2,8:1 (T02) ;
  - sa liste des pages vérifiées (`:64`) oublie la thématique, le retour en images et le questionnaire ;
  - elle est datée du 11 novembre 2026 (`DECLARATION_DATE`, `:6`).
- **Messages morts :** `accessibilityPage` (`fr.json:311–337`, et son pendant anglais) n'est plus utilisé par aucun fichier. `meta.siteDescription` non plus, et il annonce en dur « 29, 30 & 31 mai 2026 ».

**Pourquoi ça gêne :** un visiteur qui lit « mai 2026 » en novembre 2026 croit le festival passé, ou le site abandonné. Une déclaration d'accessibilité inexacte engage l'éditeur.

**Correctif** (T33) :

- **Contenus du CMS**, par les éditeurs, sans code : dates et numéros d'édition 2027 sur la page Le festival ; phrase d'ouverture des inscriptions (§6, question n° 17).
- **Messages :** supprimer `accessibilityPage` dans `fr.json` et `en.json`, après un `grep` de contrôle. `meta.siteDescription` reste : EN-01 la réécrit avec `{dates}` pour l'accueil.
- **Déclaration**, une fois le lot 1 livré :
  - ne garder les deux affirmations que si CHR-01 et T02 sont en production ;
  - ajouter « thématique, retour en images, questionnaire » à la liste des pages (`:64` et version anglaise) ;
  - mettre à jour `DECLARATION_DATE`.

**Recette :** plus aucune mention de 2026 ou de 2025 sur les pages Le festival et Inscription ; `e2e/accessibility-statement.spec.ts` passe.

#### PAG-03 · Mineur · « Editeur » sans accent

**Capture :** `13-mentions-1366-fold`.

**Constat :** le premier titre des mentions légales (contenu du CMS) est « Editeur ».

**Correctif** (T33, contenu) : « Éditeur ».

### 4.7 Inscription

**Captures :** `11-inscription-1366-fold`, `11-inscription-1366-full`, `11-inscription-390-fold`.

**À garder**

- Les trois étapes en tête de page : choisir, remplir, publier.
- Le lien de l'étape 1, qui descend à la liste des départements. Il porte le même nom que la section qu'il vise : c'est voulu, et `e2e/inscription.spec.ts:42` et `:49` s'en servent.
- Un lien par département, qui annonce l'ouverture dans un nouvel onglet.
- Les régions nommées par leur titre (`aria-labelledby`).

#### INS-01 · Mineur · Cinq boîtes pointillées qui disent toutes « bientôt »

**Captures :** `11-inscription-1366-full`, `11-inscription-390-fold`.

**Constat** (`components/inscription/department-registration-links.tsx`) :

- Chaque département est une boîte de 80 px de haut (`min-h-20`, `:64`), ou une boîte en pointillés à 80 % d'opacité quand son formulaire n'est pas en ligne (`:70`).
- Le numéro du département est en Fraunces italique 4xl (`:32–37`, `aria-hidden`), le nom en Cormorant (`:39`), l'état en capitales de 12 px (`:43–52`).
- Aujourd'hui, les cinq départements affichent « Formulaire bientôt en ligne » : la page n'offre aucune action, ni date d'ouverture.

**Pourquoi ça gêne :** cinq boîtes identiques occupent un écran pour dire « pas encore ». L'opacité baisse le contraste d'un texte déjà petit.

**Correctif** (T29) :

- Liste : `<ul className="divide-primary/15 border-primary/15 mt-6 divide-y border-y">`, sans boîte, pointillés ni opacité.
- Ligne : `flex min-h-14 items-center justify-between gap-4 py-3`.
  - Numéro : `text-primary text-ev-data font-semibold tabular-nums`, en Inter ; ou supprimé. Le texte masqué « — Département {code} » (`:41`) reste dans les deux cas.
  - Nom : `text-foreground text-ev-data font-medium`.
  - Formulaire en ligne : toute la ligne est le lien (`hover:text-primary`). À droite, « Accéder au formulaire » en `text-primary text-ev-meta`, puis `ArrowUpRight` (`size-4`, `aria-hidden`) ; garder le `sr-only` « (nouvel onglet) ».
  - Formulaire pas encore en ligne : « Formulaire bientôt en ligne » en `text-ed-mute text-ev-meta`, sans lien.
- Quand aucun département n'a de formulaire en ligne (`departments.every(({ url }) => !url)`), un `Notice` s'affiche entre l'introduction (`:24`) et la liste. Nouvelle clé `registration.closedNotice`, avec l'année de l'édition (`getCurrentEdition()`, comme `inscription/page.tsx:20–22`) et un lien vers `/contact` ; texte proposé au §6, question n° 18. La date d'ouverture reste dans le texte du CMS (PAG-02).

**Recette :** à 390 px, les cinq départements tiennent dans un écran ; `e2e/inscription.spec.ts:49–60` passe (une région « Choisissez votre département » de cinq éléments). Sans formulaire en ligne, le `Notice` précède la liste et son lien mène à `/contact` ; il ne s'affiche pas dès qu'un formulaire est en ligne, ce que suppose le test.

#### INS-02 · Mineur · Les trois étapes : titres en italique, numéros en mono

**Capture :** `11-inscription-1366-fold`.

**Constat** (`components/inscription/registration-steps.tsx`) :

- h2 en italique (`:10–15`), numéros « 01 » à « 03 » en mono de 12 px (`:19–21`), h3 en Fraunces italique (`:22`), texte en Cormorant léger (`:34`).
- Anneau de focus sur le lien de l'étape 1 (`:24–29`).
- L'introduction de la liste (`department-registration-links.tsx:24`) est en `text-ed-mute text-sm`.

**Correctif** (T29) :

- h2 : `HEADING_2`, ici et pour la liste (`department-registration-links.tsx:18–23`).
- Numéros : le compteur du §3.1 (`text-primary font-mono text-[0.8125rem] tabular-nums`), toujours en `aria-hidden` : l'ordre vient de la liste `ol`.
- h3 : `HEADING_3` ; texte : `text-ed-bone text-ev-body`.
- Lien de l'étape 1 : sans anneau (T02).
- Introduction de la liste : `text-ed-bone text-ev-meta`.

**Recette :** `e2e/inscription.spec.ts:27–28`, `:34` et `:40–43` passent.

#### INS-03 · Mineur · Décalage d'ancre et textes en dur

**Constat :**

- `scroll-mt-28` (`department-registration-links.tsx:17` et `:20`) a été calculé pour l'en-tête actuel. Après l'étape A2 de la spec, `scroll-padding-top` s'en charge pour toute la page, et les deux décalages s'additionneraient.
- Le titre et la description de la page sont des ternaires (`inscription/page.tsx:24–28`) ; le repère « Participer » (`:62`) disparaît avec PAG-01.

**Correctif** (T29) : retirer les deux `scroll-mt-28`. Nouvelles clés `meta.registrationTitle` (« Comment vous inscrire ? » / « How to register? ») et `meta.registrationDescription` (texte actuel des ternaires, avec `{year}`), selon la règle d'EN-01 ; `page?.title` reste prioritaire.

### 4.8 Contact

**Captures :** `10-contact-1366-fold`, `10-contact-1366-full`, `10-contact-1920-fold`, `10-contact-390-fold`, `18-en-contact-1366-fold`.

**À garder**

- Le slogan « Allumons une pierre ensemble. », avec « ensemble. » en ambre : il donne le ton.
- Le formulaire et les coordonnées côte à côte sur grand écran, l'un sous l'autre sur mobile.
- Les étiquettes visibles, les erreurs reliées aux champs (`aria-describedby`, `aria-invalid`), le piège à robots invisible, le repli avec l'adresse e-mail quand l'envoi échoue.
- Le renvoi vers l'inscription pour les organisateurs.

#### CON-01 · Mineur · Un slogan de 104 px et « Nous écrire » deux fois

**Captures :** `10-contact-1366-fold`, `10-contact-390-fold`, `18-en-contact-1366-fold`.

**Constat** (`app/[locale]/(public)/contact/page.tsx`) :

- Bande `py-16 md:py-20` (`:63`) avec un repère « Nous écrire » (`:65`).
- h1 en `clamp(2.5rem,8vw,6.5rem)` italique (`:66–76`), écrit dans le code avec un ternaire pour l'anglais. Sous-titre en Cormorant italique (`:77–79`).
- Le h2 du formulaire (`:87–89`, `contact.formTitle`) répète « Nous écrire » juste en dessous.
- À 1366×768, la bande se termine vers 700 px : le formulaire commence sous la ligne de flottaison.

**Correctif** (T20) :

- Supprimer le repère `:65`.
- `PageHeader` :
  - titre : nouvelle clé riche `contact.heading`, « Allumons une pierre <accent>ensemble.</accent> » / « Let's light a stone <accent>together.</accent> », rendue par `t.rich("contact.heading", { accent: (chunks) => <span className="text-primary">{chunks}</span> })` ;
  - chapô : `t("contact.subtitle")`.
- Variante possible : h1 « Contactez-nous » (`contact.title`, clé existante) et le slogan en chapô (§6, question n° 19). Dans ce cas, mettre à jour `e2e/contact.spec.ts:10`, qui cherche « Allumons une pierre ».
- h2 du formulaire : `HEADING_2` à la place de `Marker as="h2"`.

**Recette :** à 1366×768, l'étiquette du premier champ est visible sans défiler.

#### CON-02 · Majeur · Un formulaire peu contrasté, d'une autre palette

**Captures :** `10-contact-1366-full`, `10-contact-390-fold`.

**Constat** (`components/contact/contact-form.tsx`) :

- Étiquettes en mono capitales ambre de 12 px (`labelClass`, `:17`).
- Champs (`fieldClass`, `:18–19`) : bordure `border-primary/30` (≈2:1), texte en Cormorant, anneau de focus `ring-primary/30` avec `outline-none`.
- Astérisques sans `aria-hidden` ni texte pour les lecteurs d'écran (`:48`, `:72`, `:94`, `:125`), et aucune phrase n'en donne le sens (RGAA 11.10).
- Indications de saisie qui répètent l'étiquette (`:59`, `:81`, `:136`).
- Erreurs en `text-red-400` de 14 px (`:64`, `:86`, `:117`, `:141`) ; options du menu en `bg-slate-900` (`:107`, `:111`).
- Repli en boîte, en Cormorant, avec un anneau sur le lien (`:147–161`).
- Bouton d'envoi en capitales de 12 px (`:169–182`).
- La confirmation et l'erreur d'envoi passent par des toasts (`:28–36`), qui disparaissent seuls au bout de quelques secondes.

**Pourquoi ça gêne :** des bordures à 2:1 ne délimitent pas les champs pour un visiteur malvoyant (RGAA 3.3), et l'anneau de focus à 30 % se voit à peine. Un visiteur qui zoome ou lit lentement peut manquer la confirmation d'envoi.

**Correctif** (T20), avec les classes du formulaire d'avis de la spec (§7.4) :

- Étiquettes : `text-foreground mb-2 block font-sans text-ev-meta font-semibold`.
- Champs : `FIELD` ; `cn(FIELD, "resize-y")` pour le message ; options en `bg-ed-bg-soft`.
- Astérisques : `<span className="text-primary" aria-hidden="true">*</span><span className="sr-only"> ({t("contact.required")})</span>`, comme le questionnaire. Nouvelles clés :
  - `contact.required` : « obligatoire » / « required » ;
  - `contact.requiredHint` : « Les champs marqués d'un astérisque sont obligatoires. » / « Fields marked with an asterisk are required. », affichée en tête du formulaire en `text-ed-bone text-ev-meta`.
- Supprimer les trois `placeholder`. Garder l'option vide du menu (« Sélectionnez un département »).
- Erreurs de champ : `mt-2 font-sans text-ev-meta text-red-300`.
- Repli : `<Notice tone="error" role="alert">`, en gardant `data-testid="contact-fallback"` ; lien sans anneau.
- Envoi : `cn(BUTTON_PRIMARY, "w-full md:w-auto")`, icône `Send` gardée.
- Confirmation et erreur d'envoi : un `Notice` persistant sous le bouton, `role="status"` (succès) ou `role="alert"` (erreur), qui reste jusqu'au prochain envoi. Plus de toast sur cette page.

**Recette :**

- Bordures des champs ≥ 3:1 sur le fond.
- Un lecteur d'écran annonce « Nom (obligatoire) ».
- Après un envoi réussi, le message reste affiché.
- `e2e/contact.spec.ts` passe.

#### CON-03 · Mineur · Des coordonnées en colonne encadrée

**Capture :** `10-contact-1366-full`.

**Constat** (`contact/page.tsx`) :

- La colonne est séparée par un filet vertical (`:94`) ; son titre est un repère mono (`:95–97`), écrit en ternaire.
- Chaque bloc a un filet (`:100`), un h3 en mono capitales de 12 px (`:101`), une première ligne en Fraunces italique, les suivantes en Cormorant à 80 % d'opacité (`:105–111`). Trois libellés sont des ternaires (`:44`, `:47`, `:52`).
- L'encadré « Inscrivez votre événement » est une boîte (`:129–141`), avec un second bouton plein en capitales (`:138`), qui concurrence l'envoi du formulaire.

**Correctif** (T20) :

- Colonne sans `lg:border-l` ni `lg:pl-16` ; titre `t("contact.detailsTitle")` (« Coordonnées » / « Contact details ») en `HEADING_2`.
- Blocs sans filet, séparés par `space-y-8` ; h3 en `HEADING_3` ; lignes en `text-ed-bone text-ev-meta font-sans tabular-nums`, sans opacité ; liens soulignés (`underline underline-offset-4 hover:text-primary`).
- Nouvelles clés, avec les textes actuels : `contact.coordination` (« Coordination régionale » / « Regional coordination »), `contact.delegation` (« Délégation Normandie » / « Normandy delegation ») et `contact.press` (« Presse & médias » / « Press & media »).
- Inscription : sans boîte, titre `HEADING_3`, texte `text-ed-bone text-ev-body`, lien en `BUTTON_SECONDARY`.

### 4.9 Thématique

**Captures :** `12-thematique-1366-fold`, `12-thematique-1920-fold`, `12-thematique-390-fold`.

**À garder**

- Une page par thématique, liée depuis le ruban et modifiable dans l'administration (formulaire de la thématique, carte « Période et habillage »).
- L'image de couverture décorative (`alt=""`) sous un dégradé.
- Le lien vers le programme filtré quand la page ne montre qu'une partie des événements.

#### THE-01 · Majeur · Le ruban mène à une page sans événement

**Captures :** `12-thematique-1366-fold`, `12-thematique-390-fold`.

**Constat :**

- Le ruban, présent sur toutes les pages, invite à découvrir « Les événements du millénaire » (`components/skins/millennium/copy.ts` ; lien `ribbon.tsx:32–38` vers `/thematique/millennium`).
- Aucun événement publié n'a encore cette thématique. La page n'affiche que sa description, puis un lien centré en capitales « Parcourir le programme », sous la ligne de flottaison (`thematique/[slug]/page.tsx:161–168`). Rien n'explique l'absence d'événements.

**Pourquoi ça gêne :** le seul appel présent sur toutes les pages débouche sur une impasse. Le visiteur ne sait pas si c'est une panne ou si le programme viendra.

**Correctif** (T21) :

- État vide (`:161–168`) :

  ```tsx
  <div>
    <p className="text-ed-bone text-ev-body max-w-[65ch]">{t("themePage.empty")}</p>
    <Link href="/evenements" className={cn(BUTTON_SECONDARY, "mt-6")}>
      {t("themePage.browse")}
    </Link>
  </div>
  ```

- Nouvelle clé `themePage.empty` : « Aucun événement de cette thématique n'est encore publié. Le programme s'enrichit au fil des inscriptions. » / « No event in this theme has been published yet. The programme grows as venues register. »
- Pas de h3 dans l'état vide : `e2e/themes.spec.ts:33` compte les h3 pour savoir si la page a des événements.
- Deux autres voies, à trancher par Cédric (§6, question n° 20) :
  - les éditeurs renomment l'appel du ruban dans le formulaire de la thématique (carte « Période et habillage »), sans code ;
  - le ruban masque son lien tant que la thématique n'a aucun événement. Cela touche `components/skins/**` : déconseillé.

**Recette :** sur `/fr/thematique/millennium` sans événement, la phrase et le bouton suivent la description, alignés à gauche.

#### THE-02 · Mineur · Un en-tête en bande et trois bords gauches

**Captures :** `12-thematique-1366-fold`, `12-thematique-1920-fold`.

**Constat** (`app/[locale]/(public)/thematique/[slug]/page.tsx`) :

- Fil d'Ariane maison en mono capitales (`:69–89`).
- En-tête en bande `bg-ed-bg-deep` à filet (`:110`), centré en `max-w-3xl` (`:111`), avec le repère « Thématique » (`:112`) et un h1 italique (`:113–115`).
- Description en Cormorant léger (`:121–131`), ou en `MarkdownContent` quand elle est riche (`:116–120`).
- Section des événements : repère « {count} événements » (`:140`), action en capitales soulignées (`LINK_CLASS`, `:56–57`).
- Trois bords gauches à 1366 : 43, 299 et 67 px.

**Correctif** (T21) :

- `Breadcrumb` : `[{ href: "/", label: t("events.breadcrumbHome") }, { label: theme.name }]`.
- `<PageHeader kicker={t("themePage.marker")} title={theme.name}>`, sans bande ni filet :
  - description simple : dans `lede`, en Inter (paragraphes séparés par `mt-4`) ;
  - description riche : `MarkdownContent` en `children`.
- Événements : `<Section id="theme-events" title={t("themePage.eventsTitle")} lede={t("themePage.eventsMarker", { count: theme.eventCount })} action={…}>`.
  - Action : `BUTTON_QUIET` avec `themePage.viewAll` et `ArrowRight` (`size-4`, `aria-hidden`), seulement si `eventCount > events.length`.
  - Grille : `gap-x-6 gap-y-10`.
- Supprimer `LINK_CLASS`.

**Recette :** un seul bord gauche à 67 px ; `e2e/themes.spec.ts:29–33` et `:50–56` passent.

### 4.10 Retour en images

**Captures :** aucune : la galerie n'a pas été reproduite avec ces données (§1). Vu dans le code.

**À garder**

- La navigation entre éditions, avec `aria-current`.
- La grille de photos et la visionneuse, que la spec refait (`components/gallery/gallery-grid.tsx`, `components/media/lightbox.tsx`).
- La région nommée par « Édition {year} ».

#### GAL-01 · Mineur · Le titre écrit deux fois, des années en boîtes

**Constat** (`app/[locale]/(public)/retour-en-images/[[...annee]]/page.tsx`) :

- En français, le repère (`:55`, `gallery.marker`) et le h1 (`:56–58`, `gallery.title`) disent tous les deux « Retour en images ».
- Bande `py-14 md:py-20` (`:53`) ; introduction en Cormorant italique (`:59–61`).
- Les années sont des boîtes en mono (`:71`), l'année active sur fond ambre.
- Le h2 italique contient le nombre de photos (`:90–98`) : « Édition {année} · {n} photos ».

**Correctif** (T30 ; visionneuse : T34, selon la spec) :

- Supprimer le repère `:55`. La clé `gallery.marker` sert encore à `components/home/editorial/gallery-strip.tsx:25`, que T15 fait passer sur `Section` : le dernier livré de T15 et T30 supprime la clé.
- `PageHeader title={t("title")} lede={t("intro")}`, avec la navigation des années en `children` : liens en `cn(CHIP, year === current && CHIP_SELECTED)`, `aria-current="page"` gardé.
- `CONTAINER` ; h2 en `HEADING_2`, « Édition {year} » seul ; le nombre sort du titre : `<p className="text-ed-mute text-ev-meta mt-1">{t("count", { count })}</p>`.

**Recette :** `e2e/gallery.spec.ts:22`, `:26` et `:85–93` passent (région /Édition YEAR/, h1 « Retour en images », h2 contenant l'année, visionneuse).

### 4.11 Questionnaire

**Captures :** aucune : pas de questionnaire publié dans ces données. Vu dans le code.

**À garder**

- Le schéma « champ obligatoire » : astérisque en `aria-hidden` et « (obligatoire) » en `sr-only` (`survey-form.tsx:114–117`), annoncé par une phrase en tête du formulaire.
- Le message d'erreur global qui prend le focus (`role="alert"`, `tabIndex={-1}`), et le message de remerciement qui le prend aussi.
- Les réponses gardées quand le serveur demande une correction.

#### QST-01 · Mineur · Un formulaire en Cormorant, des choix peu contrastés

**Constat :**

- **Page** (`app/[locale]/(public)/questionnaire/[slug]/page.tsx`) : bande (`:34`), repère « Votre avis » (`:36`), h1 italique (`:37–39`), introduction en Cormorant (`:40–44`).
- **Formulaire** (`components/survey/survey-form.tsx`) :
  - questions en Fraunces italique (`legendClass`, `:18`), numéros en mono (`:109`) ;
  - choix (`choiceClass`, `:19–20`) à bordure `border-primary/30` (≈2:1), en Cormorant, avec un anneau `ring-primary/50` ;
  - phrase d'aide en Cormorant (`:91`), indication de saisie « Votre réponse » (`:139`), erreurs en `text-red-400` (`:123`) ;
  - bouton d'envoi en capitales de 12 px (`:206–219`) ;
  - remerciement dans une boîte centrée (`:46–61`).

**Correctif** (T30) :

- **Page :** `PageHeader` avec l'introduction en `lede` (garder `whitespace-pre-line`) ; supprimer le repère `:36`.
- **Questions :** légendes en `cn(HEADING_3, "leading-snug")` ; numéro en `text-primary mr-2 font-mono text-[0.8125rem] tabular-nums`.
- **Notes de 1 à 5 :** `choiceClass` de la spec (§7.4), chiffres visibles gardés (`e2e/surveys.spec.ts:86` clique sur « 4 »).
- **Options** (choix unique ou multiple) :

  ```ts
  const OPTION_CLASS =
    "border-primary/60 bg-ed-bg-soft text-foreground has-[:checked]:border-primary has-[:checked]:bg-primary/15 has-[:focus-visible]:outline-primary flex min-h-11 cursor-pointer items-center gap-3 border px-4 py-2.5 font-sans text-ev-meta transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2"
  ```

- **Textes :** aide (`:91`) en `text-ed-bone text-ev-meta` ; échelle (`:163`) en `text-ev-meta` ; erreurs en `mt-2 font-sans text-ev-meta text-red-300` ; message global avec les classes `feedback` de la spec (§7.4).
- **Réponse libre :** `cn(FIELD, "min-h-32 resize-y")`, sans `placeholder` ; supprimer la clé `survey.textPlaceholder`.
- **Envoi :** `cn(BUTTON_PRIMARY, "w-full md:w-auto")`.
- **Remerciement :** `mt-10 border-primary/15 border-t pt-8`, aligné à gauche ; h2 en `HEADING_2` (garder `ref` et `tabIndex={-1}`) ; lien en `BUTTON_QUIET`.

**Recette :** `e2e/surveys.spec.ts:77–90` passe (« Envoyer mes réponses », alerte « Certaines réponses sont manquantes », « Merci pour vos réponses ! »).

### 4.12 404 et page d'erreur

**Captures :** `15-404-1366-fold`, `15-404-390-fold`.

**À garder**

- La composition courte et centrée, avec deux sorties : l'accueil et le programme.
- La phrase « Le programme, lui, est toujours allumé. »
- Le h1 en italique et le repère « Erreur 404 » (restylé, §3.4) : c'est une page d'ambiance.

#### ERR-01 · Mineur · Boutons en capitales de 12 px, texte en Cormorant

**Captures :** `15-404-1366-fold`, `15-404-390-fold`.

**Constat** (`app/[locale]/(public)/not-found.tsx`) :

- Fond `bg-ed-bg-deep` (`:10`), différent du reste du site.
- Texte en Cormorant italique léger (`:17–19`), suivi d'un filet décoratif (`<Rule />`, `:20`).
- Boutons en capitales de 12 px, avec anneau de focus décalé (`:24`, `:30`).
- Mêmes défauts dans `app/[locale]/(public)/error.tsx` (`:25–52`) et dans la 404 hors langue `app/not-found.tsx` (`:12`, `:22`, `:28`).

**Correctif** (T30) :

- Garder le repère (`:13`, « Erreur 404 ») : T05 le restyle en Inter, sans « ¶ ».
- `:10` : `bg-background`.
- `:17–19` : `text-ed-bone text-ev-body`.
- Supprimer `<Rule />`.
- Boutons : `cn(BUTTON_PRIMARY, "w-full sm:w-auto")` et `cn(BUTTON_SECONDARY, "w-full sm:w-auto")`.
- `error.tsx` : même traitement, repère « Erreur » (`:25`) compris ; la référence de l'erreur (`:32–36`) en `text-ed-mute text-ev-meta`, sans mono.
- `app/not-found.tsx` : même traitement. Son `body` porte déjà `editorial`, donc les jetons s'appliquent ; remplacer `font-serif` par `font-sans` sur le `body`.

**Recette :** `e2e/not-found.spec.ts:6–7` passe ; aucun texte sous 13 px, aucune capitale forcée.

### 4.13 Bandeaux : Pass Patrimoine et cookies

**Captures :** `30-reconstitution-bandeaux-home-390`, `30-reconstitution-bandeaux-programme-1366`, `30-reconstitution-bandeaux-programme-390`. Ce sont des reconstitutions d'après le code (§1).

**À garder**

- Le bandeau Pass Patrimoine se ferme, s'en souvient, et rend le focus au contenu (`#main-content`).
- Le bandeau cookies laisse le site entièrement utilisable sans réponse, et ne s'affiche que si les statistiques sont configurées.
- La fenêtre de gestion : `role="dialog"`, `aria-modal`, titre relié, interrupteur `role="switch"`.
- Le lien « Gérer les cookies » du pied de page.

#### BAN-01 · Mineur · Pass Patrimoine : une bande translucide de plus

**Capture :** `30-reconstitution-bandeaux-programme-1366`.

**Constat** (`components/pass-patrimoine/pass-banner-view.tsx`) :

- La bande est translucide et floutée (`bg-ed-bg-deep/80 backdrop-blur-xl`, `:83`), alors qu'elle est dans le flux : rien ne passe dessous, le flou ne sert à rien.
- Texte en Cormorant (`:88`) ; lien en capitales de 12 px avec anneau (`:93`) ; bouton de fermeture avec anneau (`:104`).
- Elle s'affiche sur les pages cochées dans `/admin/reglages` : Accueil, Programme, Fiches événement, les trois par défaut (`DEFAULT_PASS_SETTINGS`, `lib/site-settings/pass-patrimoine.ts:79`). Sur l'accueil, elle suit le héros (`page.tsx:99`). Sur le programme, elle s'intercale entre l'en-tête de page et la recherche (`evenements/page.tsx:209`) : une bande de plus avant le premier événement (PRG-01), alors que, liens Pass activés comme aujourd'hui, les cartes portent déjà le badge et la barre de filtres propose « Sites du Pass Patrimoine ». La fiche événement l'affiche aussi (`evenement/[slug]/page.tsx:295`, hors périmètre) : le restyle du composant s'y applique sans toucher à la page.

**Correctif** (T23) :

- Bande opaque : `bg-ed-bg-soft border-primary/25 border-y`, sans flou.
- Texte : `text-foreground text-ev-meta font-sans`.
- Lien : `BUTTON_SECONDARY`, icône et texte masqué gardés.
- Fermeture : `ICON_BUTTON`, sans anneau.
- Garder la mémorisation et le retour du focus.
- Pages : si Cédric est d'accord (§6, question n° 21), la valeur par défaut devient `bannerPages: ["home", "event"]`, et les éditeurs décochent « Programme » dans `/admin/reglages` s'il l'est déjà. L'accueil et la fiche événement gardent leur emplacement.

**Recette :** les tests `e2e/pass-patrimoine.spec.ts:122` et `:140` passent (région « Pass Patrimoine » sur les pages choisies ; fermeture mémorisée).

#### BAN-02 · Majeur · Cookies : un bandeau qui couvre la moitié du mobile, hors palette

**Captures :** `30-reconstitution-bandeaux-programme-390`, `30-reconstitution-bandeaux-programme-1366`.

**Constat** (`components/cookies/cookie-consent-ui.tsx`) :

- Le bandeau est une carte flottante `bg-slate-950/95 rounded-lg backdrop-blur-xl` (`:21`), avec une tuile d'icône (`:24–29`), un titre en `font-serif` gras (`:31`), deux paragraphes (`:32–33`) et trois boutons arrondis (`:35–66`).
- À 390×844, il couvre 52 % de l'écran.
- « Continuer sans accepter » (`:56–65`) appelle le même `onRefuse` (`:62`) que « Refuser » : deux boutons pour un seul effet.
- Une fois le choix fait, une pastille « Cookies » reste collée au bord droit de l'écran (`:76–95`). Elle double le lien du pied de page et ne se cache que lorsque ce lien est visible (`cookie-consent.tsx:113–119`, `:188`).
- La fenêtre de gestion (`:108–200`) est en ardoise, à coins arrondis, avec un interrupteur vert et gris. Le nom de l'interrupteur change avec son état (`:159`, « Activer… » ou « Désactiver les statistiques de visite ») : un lecteur d'écran annonce « Désactiver les statistiques de visite, interrupteur, activé ». Le nom décrit l'action, l'état décrit la situation : l'ensemble se contredit. Le motif « switch » des pratiques ARIA (APG) demande un nom fixe.

**Pourquoi ça gêne :** à la première visite sur mobile, la moitié de la page est sous une carte qui propose trois boutons pour deux choix. Les couleurs ardoise et vert rappellent un autre site.

**Correctif** (T22) :

- **Bandeau :**
  - conteneur `fixed inset-x-0 bottom-0 z-[80] border-t border-primary/25 bg-ed-bg-deep py-4`, contenu `cn(CONTAINER, "md:flex md:items-center md:gap-6")` ;
  - titre en `HEADING_3`, texte en `text-ed-bone text-ev-meta`, sans tuile d'icône ;
  - boutons dans `mt-4 grid grid-cols-2 gap-3 md:mt-0 md:flex md:shrink-0` : « Autoriser les statistiques » en `BUTTON_PRIMARY`, « Refuser » en `BUTTON_SECONDARY` ;
  - 200 px de haut au plus à 390 px.
- **Si Cédric est d'accord (§6, question n° 22) :** supprimer « Continuer sans accepter », la note (`:33`), qui le mentionne, et la pastille. Le lien du pied de page suffit pour revenir sur son choix.
- **Fenêtre :** `bg-ed-bg-deep border border-primary/25`, sans coins arrondis ; voile `bg-background/80` ; fermeture en `ICON_BUTTON` ; bloc des statistiques sans boîte.
- **Interrupteur :**
  - piste `bg-primary` (activé) ou `bg-ed-mute` (désactivé), bouton `bg-ed-bg-deep` ;
  - nom fixe par `aria-labelledby` vers le titre « Statistiques de visite » (`:152`, lui donner un `id`), description par `aria-describedby` vers le texte `:153` ;
  - supprimer les clés `enableStats` et `disableStats`.
- **Pied de page :** le bouton de `cookie-preferences-footer-item.tsx` prend les classes des liens du pied de page (CHR-08).

**Recette** (manuelle : les tests e2e n'ont pas de clé PostHog) :

- À 390×844, le bandeau fait au plus 200 px de haut.
- Dans la fenêtre, l'interrupteur s'annonce « Statistiques de visite, interrupteur, activé ».
- Plus aucune classe `slate` ni `emerald` dans `components/cookies/`.

### 4.14 Version anglaise

**Captures :** `16-en-home-1366-fold`, `17-en-programme-390-fold`, `18-en-contact-1366-fold`.

**À garder**

- Toutes les pages publiques existent en anglais, avec `hreflang` et des messages traduits.
- Le choix de la langue garde la page courante (mais pas les filtres : CHR-04).

#### EN-01 · Mineur · Des textes écrits en dur dans le code

**Captures :** `17-en-programme-390-fold`, `18-en-contact-1366-fold`.

**Constat :**

- Des libellés français restent sur les pages anglaises : la pagination (PRG-07), la bulle de la carte (`events-map.tsx:232`, PRG-06), le pied de page (CHR-08), le titre par défaut des contenus intégrés (`markdown-content.tsx:151`, ART-02).
- À l'inverse, « Close » en anglais sur les pages françaises (`sheet.tsx:68`, `dialog.tsx:98`) : CHR-06, T03.
- Des ternaires `locale === "en" ? … : …` remplacent les messages pour des libellés d'interface :
  - métadonnées : accueil (`page.tsx:46–52`), programme (`evenements/page.tsx:45–53`), Le festival et mentions légales (`festival/page.tsx:18–22`, `mentions-legales/page.tsx:18–22`), accessibilité (`accessibilite/page.tsx:15–18`), inscription (`inscription/page.tsx:24–28`) ;
  - textes visibles : `actualites/page.tsx:102`, `news-card.tsx:68`, contact (`:44–76`, `:96`).
- `editionKicker` (`lib/festival/edition.ts:202–208`) écrit toujours « th » (`:206`) : juste pour la 18ᵉ édition, faux à partir de la 21ᵉ (« 21th »).

**Pourquoi ça gêne :** un lecteur d'écran lit un texte français avec la voix anglaise (RGAA 8.7). Chaque ternaire est un texte qu'un traducteur ne verra jamais dans les fichiers de messages.

**Correctif** (T31) :

- Chaque ternaire de libellé devient une clé de message. Les clés de T20 et T28 couvrent les textes visibles.
- Métadonnées : tout va dans `meta`, avec les textes actuels.
  - `meta.homeTitle` ; `meta.siteDescription` réécrite en « Découvrez la magie du patrimoine normand en nocturne. {dates}. » / « Discover the magic of Norman heritage by night. {dates}. » pour l'accueil.
  - `meta.festivalDescription`, `meta.legalDescription`, `meta.accessibilityDescription` ; `meta.registrationTitle` et `meta.registrationDescription` viennent d'INS-03.
  - Le programme passe par PRG-01 (T16) : `events.title` et `events.metaDescription`.
  - Titres de repli : les clés existantes `nav.festival` et `nav.legalNotice`.
- Les ternaires qui choisissent une donnée selon la langue restent : format de date, `pass-banner.tsx:41`, `locale-switcher.tsx`, `lib/map/mapbox-locale.ts`, `lib/festival/departments.ts`, `lib/skins/texts.ts`.
- `editionKicker` : suffixe tiré de `new Intl.PluralRules("en", { type: "ordinal" })`, avec `{ one: "st", two: "nd", few: "rd", other: "th" }`. Tests unitaires pour 1, 2, 3, 11, 12, 13, 18, 21, 22 et 23.

**Recette :** sur `/en`, aucun texte français hors noms propres. La commande des ternaires de langue de l'annexe B ne renvoie plus rien ; elle exclut les choix de données qui restent, l'admin et la page événement.

#### EN-02 · Mineur · Des flèches « → » dans les textes

**Constat :**

- Des flèches typographiques sont écrites dans les messages (`editorial.viewAll`, `editorial.allNews`, `editorial.allPartners`, `editorial.threeNights.see`, `footer.contactCta`) et dans le code (`highlights.tsx:40`, `actualites/page.tsx:119`, `events-map.tsx:232`, `news-card.tsx:71`, `news-row.tsx:65`, `programme-teaser.tsx:79`).
- Un lecteur d'écran les lit dans le nom du lien (« Voir flèche droite »).
- `editorial.viewAll` dit « Voir les {count} animations → » en français, « View all {count} events → » en anglais.

**Correctif** (T31) :

- Retirer « → » des messages et du code. Là où une flèche reste utile, `ArrowRight` (`size-4`, `aria-hidden`) dans le composant.
- `editorial.viewAll` : « Voir les {count} événements » / « View all {count} events ».
- Les fichiers que T14, T15 ou T28 suppriment (`highlights.tsx`, `news-card.tsx`, `news-row.tsx`, `programme-teaser.tsx`) sortent de la liste.

**Recette :** la commande des flèches de l'annexe B ne renvoie plus rien ; elle exclut l'admin, la page événement et les commentaires du code.

---

## 5. Backlog priorisé

- **Prérequis :** la phase A de la spec de la page événement, étapes A1 à A4 (jetons `text-ev-*`, en-tête de 65 px, `lib/utils.ts`, `lib/ui/classes.ts`). Ne jamais toucher aux fichiers réservés à la spec (§1, « Hors périmètre »).
- **Fichiers partagés avec la phase A** (`app/globals.css`, `components/layout/header.tsx`, `components/events/filter-bar.tsx`, `lib/utils.ts`, `lib/ui/classes.ts`) : un ticket qui les touche part de la phase A fusionnée, ou se coordonne avec son responsable. T01 peut passer avant, en prévenant la spec.
- **Identifiants et ordre.** T01 à T35 sont des identifiants stables. L'ordre d'exécution est celui des tableaux du §5.1 ; il prime sur la numérotation.
- **Lignes partagées.** Quand deux tickets touchent la même ligne, le premier livré applique le correctif ; le suivant vérifie.
- **Livraison.** Une branche et une demande de fusion par ticket. Barrières de qualité : `pnpm tsc --noEmit`, `pnpm lint`, `pnpm test`, `pnpm test:e2e`, aucun `console.log`.
- **Tailles.** S : moins de 2 h. M : une demi-journée à une journée. L : plus d'une journée.
- **Numéros de ligne** au commit `7ba81b1`. Après la phase A, chercher par classe ou par texte.
- **Messages.** Toute clé ajoutée ou supprimée l'est dans `lib/i18n/messages/fr.json` et `en.json`, dans le même commit.
- **Suppressions** avec `trash-put`, seulement quand `grep -rn` ne trouve plus d'import.
- **Fichiers condamnés.** Ceux que T14, T15 ou T28 suppriment sont quand même convertis par T02, T04 et T06, sauf si leur suppression arrive juste après.
- Tout le backlog suppose oui à la question n° 1.

### 5.1 Ordre d'exécution

Le lot 1 passe d'abord : le bloquant et les corrections transverses profitent à toutes les pages, pour un effort S ou M. Le lot 2 crée les composants partagés. Le lot 3 reprend les pages, des plus vues et des plus gênantes aux moins urgentes. Les tickets conditionnels (vidéo T32, visionneuse T34) ferment la marche.

**Lot 1 : accessibilité et fondations**

| Ordre | ID | Titre | Constats | Taille | Dépend de |
|---|---|---|---|---|---|
| 1 | T01 | Liens d'évitement visibles | CHR-01 | S | rien ; peut précéder la phase A (prévenir la spec pour `globals.css`) |
| 2 | T02 | Contour de focus global et bordures de champs | §3.2, points 1, 2 et 4 | M | A4 ; `header.tsx` et `filter-bar.tsx` après A2 |
| 3 | T03 | Fenêtres dans la palette, « Fermer » traduit | §3.2, points 5 et 6 ; CHR-06 ; EN-01 | S | A1 |
| 4 | T04 | Bascule en Inter et balayage typographique | §3.1 ; §3.2, point 3 ; CHR-07 | L (deux PR possibles) | A1, A4 |
| 5 | T05 | `Section`, `Marker` et `SectionHeading` allégés | ACC-09 ; §3.3 ; §3.4 | M | A4 ; question n° 23 |
| 6 | T06 | Mouvement sobre | ACC-10 ; §3.5 | M | A1 |
| 7 | T07 | Un seul conteneur | §3.3 | S | A4 |
| 8 | T35 | Design system de `CLAUDE.md` | §3 | S | avec T04 |

**Lot 2 : composants partagés**

| Ordre | ID | Titre | Constats | Taille | Dépend de |
|---|---|---|---|---|---|
| 9 | T08 | Boutons `BUTTON_*` | §3.4 | M | A4 |
| 10 | T12 | `Notice`, `CHIP` et `CHIP_SELECTED` | §3.3 ; §3.4 | S | A4 |
| 11 | T09 | Carte d'événement sans boîte | PRG-05 | M | T06 ; l'année après A7 ; question n° 15 |
| 12 | T10 | `PageHeader`, `Breadcrumb` et gabarit des pages de texte | PAG-01 | M | T05, T07 |
| 13 | T11 | Texte riche lisible | ART-02 | M | spec C5 |

**Lot 3 : page par page**

| Ordre | ID | Titre | Constats | Taille | Dépend de |
|---|---|---|---|---|---|
| 14 | T33 | Contenus périmés et déclaration d'accessibilité | PAG-02, PAG-03 | S | contenus : rien ; déclaration : lot 1 en production ; question n° 17 |
| 15 | T13 | Héros de l'accueil | ACC-02 ; CHR-02, point 2 | M | A2, T08 (et T06) ; questions n° 4, 5 et 10 |
| 16 | T21 | Page thématique | THE-01, THE-02 | M | T05, T08, T10 ; question n° 20 |
| 17 | T16 | En-tête du programme et recherche unique | PRG-01, PRG-02 ; CHR-05 sur `/evenements` | M | T10, T12 ; question n° 12 |
| 18 | T17 | Barre de filtres sans boîte, repliée sur mobile | PRG-03, points 1, 2, 5, 6 et 7 | M (option A) ou L (option B) | A2, T12, T16 ; questions n° 13 et 14 |
| 19 | T18 | Menus natifs et puces de filtres | PRG-03, points 3 et 4 | M | T17 |
| 20 | T19 | Suggestions de ville au clavier, langue gardée | PRG-04 | M | rien ; se coordonner avec A6 |
| 21 | T14 | « Au programme » : une section au lieu de deux | ACC-01, ACC-03 | L | T05, T06, T09 ; questions n° 6 et 9 |
| 22 | T15 | Accueil : actualités, Normandie, partenaires, sections du bilan | ACC-01 ; ACC-04 à ACC-08 | L | T05, T12 ; questions n° 7, 8 et 9 |
| 23 | T22 | Bandeau et fenêtre des cookies | BAN-02 | M | T03 ; question n° 22 |
| 24 | T24 | Menu mobile et ruban sur une ligne | CHR-06 ; CHR-02, point 3 | M | T03, A2 ; questions n° 2 et 11 |
| 25 | T25 | En-tête : navigation, contraste, langue, recherche | CHR-03, CHR-04, CHR-05 | M | A2, T02 ; questions n° 3 et 11 |
| 26 | T20 | Page Contact | CON-01 à CON-03 | M | T10, T12 ; question n° 19 |
| 27 | T28 | Actualités : liste et article | ACT-01, ACT-02, ART-01, ART-03, ART-04 | M | T10, T12, T16 |
| 28 | T26 | Carte du programme | PRG-06 | M | indépendant de A8 ; `globals.css` après la phase A ; question n° 16 |
| 29 | T27 | Pagination, bascule grille/carte, messages | PRG-07, PRG-08 | M | T01, T12, T17 |
| 30 | T29 | Page Inscription | INS-01 à INS-03 | M | T10, T12 ; question n° 18 |
| 31 | T23 | Bandeau Pass Patrimoine | BAN-01 | S | A4 ; question n° 21 |
| 32 | T30 | Pied de page, 404 et erreur, questionnaire, galerie | CHR-08, ERR-01, QST-01, GAL-01 | L (quatre livraisons) | T05, T10, T12 |
| 33 | T31 | Version anglaise et flèches | EN-01, EN-02 | M | à tout moment ; plutôt après T14, T15 et T28 |
| 34 | T32 | Bouton pause de la vidéo du héros | ACC-11 | S | A4 ; à avancer dès qu'une vidéo est configurée |
| 35 | T34 | Visionneuse de la galerie | GAL-01 | S | spec C6 |

T13, T14 et T15 ensemble ramènent l'accueil à 3 000 px au plus.

### 5.2 Tickets

#### T01 · Liens d'évitement visibles · S

- **Constats :** CHR-01 (bloquant).
- **Dépend de :** rien. Peut passer avant la phase A, en prévenant le responsable de la spec, qui modifie aussi `globals.css`.
- **Fichiers :** `app/globals.css:485–495` ; `components/layout/skip-nav.tsx:9` et `:15` ; `components/admin/layout/admin-shell.tsx:34` ; `e2e/layout.spec.ts`.
- **Faire :** CHR-01, points 1 à 3.
  - Supprimer seulement la règle `.sr-only { … }`. Garder `@layer utilities` et `.scrollbar-hide`.
  - Donner la même chaîne de classes aux trois liens.
- **Critères d'acceptation :**
  - à 1366×768, sur `/fr`, le premier Tab affiche en haut à gauche le lien « Aller au contenu principal », sur fond ambre ;
  - le deuxième Tab affiche au même endroit le lien vers le pied de page ;
  - Entrée sur le premier lien met le focus sur `#main-content` ;
  - une fois connecté, le lien d'évitement de l'admin apparaît de la même façon ;
  - `.scrollbar-hide` fonctionne toujours.
- **Tests :** le nouveau test de CHR-01 (point 3) dans `e2e/layout.spec.ts`. `e2e/seo.spec.ts:95–109`, `e2e/layout.spec.ts:63–68` et `e2e/a11y-screen-reader.spec.ts:10–17` passent sans changement.

#### T02 · Contour de focus global et bordures de champs · M

- **Constats :** §3.2, points 1, 2 et 4. Le point 3 (opacité) est traité par T04.
- **Dépend de :** A4 (`FIELD`). `header.tsx` et `filter-bar.tsx` après A2.
- **Fichiers :**
  - les 39 fichiers du périmètre qui contiennent `outline-none` (`scope | xargs -d '\n' grep -l -- outline-none`, annexe B) ;
  - les champs : `components/contact/contact-form.tsx:18–19`, `components/survey/survey-form.tsx:19–20`, `components/events/events-search-bar.tsx:91`, `components/layout/header.tsx:36–43` ;
  - `components/news/youtube-embed.tsx:38`.
- **Faire :**
  1. Retirer `focus-visible:outline-none`, `focus:outline-none`, `focus-visible:ring-*`, `focus:ring-*` et `ring-offset-*` des éléments interactifs. Le contour global (`globals.css:165–168`) s'applique alors.
  2. Garder `outline-none` seulement :
     - sur les cibles en `tabIndex={-1}` : `<main>` (`app/[locale]/(public)/layout.tsx:35`), le titre de remerciement du questionnaire, les blocs d'erreur ;
     - sur un champ dont le formulaire porte le contour : la recherche de l'en-tête (T25).
  3. Choix dont l'`input` est masqué (`components/survey/survey-form.tsx:19–20`) : `has-[:focus-visible]:ring-primary/50` devient `has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary`.
  4. Contour coupé par un parent en `overflow-hidden` : `p-1` sur le parent, ou `-outline-offset-2` sur l'élément (c'est le cas de `youtube-embed.tsx:38`).
  5. Champs : `FIELD`, avec `placeholder:text-ed-mute` à la place de `placeholder:text-ed-bone/50`.
- **Critères d'acceptation :**
  - à 1366×768, sur `/fr`, `/fr/evenements` et `/fr/contact`, chacun des 30 premiers arrêts de tabulation a un `outline` calculé de 2 px en `rgb(240, 144, 74)`, entièrement visible ;
  - seule exception : le lien du ruban garde son contour crème `#f4ebd9` sur fond rouge (`ribbon.tsx:34`) ;
  - les bordures des champs atteignent 3:1 contre leur fond ;
  - plus aucun `ring-primary/` dans le périmètre ;
  - chaque `outline-none` restant relève du point 2.
- **Tests :** `e2e/a11y-keyboard.spec.ts` et `e2e/a11y-axe.spec.ts` passent ; nouveau test du contour (§5.3).

#### T03 · Fenêtres dans la palette, « Fermer » traduit · S

- **Constats :** §3.2, points 5 et 6 ; CHR-06 (palette et nom du bouton) ; EN-01 (« Close »).
- **Dépend de :** A1.
- **Fichiers :** `app/globals.css:70` et `:90` ; `app/[locale]/(public)/layout.tsx:27` ; `components/ui/sheet.tsx:62–70` ; `components/ui/dialog.tsx:60–66` et `:97–99` ; `components/layout/mobile-nav.tsx` ; `components/news/youtube-embed.tsx:38` et `:40` ; messages.
- **Faire :**
  1. Sélecteurs de palette (§3.2, point 5) :
     - `:70` : `html:not(.high-contrast) .editorial,` puis `html:not(.high-contrast):has([data-public-layout]) {` ;
     - `:90` : `.high-contrast .editorial,` puis `html.high-contrast:has([data-public-layout]) {` ;
     - ajouter `color-scheme: dark` dans les deux blocs.
  2. Poser `data-public-layout` sur `(public)/layout.tsx:27`, si T04 ne l'a pas déjà fait.
  3. Ajouter une prop `closeLabel?: string` à `SheetContent` (« Close » en dur, `:68`), `DialogContent` (« Fermer » en dur, `:65`) et `DialogFooter` (« Close » en dur, `:98`). Valeur par défaut : `useTranslations("a11y")("close")`. Nouvelle clé `a11y.close` : « Fermer » / « Close ».
  4. `mobile-nav.tsx` passe `closeLabel={t("a11y.closeMenu")}` (la clé existe : « Fermer le menu » / « Close menu »).
  5. `youtube-embed.tsx:38` : `rgba(245,158,11,0.18)` devient `color-mix(in_oklab,var(--primary)_18%,transparent)`. Retirer l'ombre de `:40`.
  6. Le reste du §3.2, point 6, est traité ailleurs : la carte par T26, les cookies par T22, les options du formulaire de contact par T20.
- **Critères d'acceptation :**
  - le menu mobile ouvert a un fond `#0a1020` et un contour de focus `#f0904a` ; l'admin garde `#f59e0b` ;
  - le bouton de fermeture du menu s'annonce « Fermer le menu » en français, « Close menu » en anglais ;
  - les fenêtres de l'admin disent « Fermer » ou « Close » selon la langue.
- **Tests :** les tests du menu mobile de `e2e/layout.spec.ts`, `e2e/a11y-screen-reader.spec.ts` et `e2e/admin-mobile.spec.ts` passent.

#### T04 · Bascule en Inter et balayage typographique · L

- **Constats :** §3.1 ; §3.2, point 3 ; CHR-07.
- **Dépend de :** A1 (jetons `text-ev-*`), A4 (`HEADING_2`, `HEADING_3`).
- **Fichiers :**
  - `app/[locale]/(public)/layout.tsx:27` et `app/[locale]/admin/preview/page/[id]/page.tsx:29` ;
  - les 31 fichiers du périmètre qui contiennent `font-serif`, puis ceux qui contiennent `uppercase`, `italic`, `text-xs` et `opacity-*` sur du texte (annexe B) ;
  - `components/news/youtube-embed.tsx`, `components/survey/print-button.tsx`, `e2e/design-states.spec.ts`.
- **Faire :**
  1. §3.1, étape 1 : la bascule (`font-serif` → `font-sans` et `data-public-layout`).
  2. §3.1, étape 2 : la table de remplacement, plus le §3.2, point 3 (les opacités deviennent `text-ed-bone` ou `text-ed-mute`). Les boutons et liens d'action en capitales sont laissés à T08.
  3. `youtube-embed.tsx` : titre en `text-ev-data font-medium`, note en `text-ev-label text-ed-mute`.
  4. `print-button.tsx` : sans capitales.
  5. `e2e/design-states.spec.ts` : `MIN_FONT_PX = 13` (`:13`) ; `tinyTexts` ignore les éléments dans `[data-millennium-frieze]` ; le test de `:57` devient « public pages have no text under 13px at 390px ».
- **À ne pas toucher :** `components/skins/**`, le h1 de l'accueil, les compteurs en DM Mono.
- **Critères d'acceptation :**
  - plus aucun `font-serif` dans le périmètre ;
  - `uppercase` ne reste que sur des boutons et liens d'action, que T08 convertit ;
  - aucun texte de moins de 13 px sur l'accueil, la page Programme et un article, à 390 et à 1366 px ;
  - le ruban et la frise sont inchangés (comparer avec `28-frieze-titulus-1366`).
- **Découpage possible :** une première PR pour la bascule et `components/editorial`, `components/layout` et `components/events` ; une seconde pour les pages et l'accueil.

#### T05 · `Section`, `Marker` et `SectionHeading` allégés · M

- **Constats :** ACC-09 ; §3.3 (`Section`) ; §3.4 (repère « ¶ », titre de section).
- **Dépend de :** A4 (`HEADING_2`). Question n° 23.
- **Fichiers :** nouveau `components/editorial/section.tsx` (code du §3.3) ; `components/editorial/primitives.tsx:15–20` (`Marker`) et `:46–79` (`SectionHeading`, filet en `:59`) ; `app/[locale]/(public)/page.tsx:103–106` et ses `markerIndex` ; les composants de l'accueil qui passent `marker` ou `markerIndex`.
- **Faire :**
  - `Marker` : classes `text-primary text-ev-label font-sans font-medium`, sans « ¶ » ni `index`. Garder `as` et `className`.
  - `SectionHeading` : sans filet ni marge basse ; titre en `HEADING_2` avec un `id` ; chapô en `text-ed-bone text-ev-body mt-3 max-w-[65ch] text-pretty` ; `marker` facultatif ; supprimer la prop `markerIndex`.
  - Dans `page.tsx`, supprimer `markerCount` et `nextMarker`.
  - Ne pas toucher aux fichiers réservés : `home-travel-book.tsx` passe encore `marker`, sans `markerIndex`.
- **Critères d'acceptation :**
  - ni « ¶ » ni « 0N — » sur l'accueil ;
  - un seul filet par section ;
  - `pnpm tsc --noEmit` passe sans toucher `home-travel-book.tsx` ;
  - la 404 et la page d'erreur gardent leur repère, restylé.

#### T06 · Mouvement sobre · M

- **Constats :** ACC-10 ; §3.5.
- **Dépend de :** A1.
- **Fichiers :**
  - `app/globals.css:249–266` (`.ed-halo`), `:269–278` (`.ed-reveal`), `:281–291` (`ed-page-enter`), et les animations `fade-in-up` et `ed-pulse` ;
  - `app/[locale]/(public)/page.tsx` (11 `<Reveal>`) ; `components/events/event-list-card.tsx:31` ; `app/[locale]/(public)/evenements/page.tsx:268–274` ;
  - `components/home/editorial/hero.tsx:37`, `:88` et `:111` ;
  - les 9 fichiers qui utilisent `ed-halo` ;
  - `news-row.tsx`, `programme-teaser.tsx`, `three-nights.tsx` et `news-card.tsx` (`group-hover:translate-x-1`) ; `youtube-embed.tsx:40` (`group-hover:scale-105`) ;
  - `e2e/motion.spec.ts`.
- **À supprimer avec `trash-put` :** `components/motion/reveal.tsx`, `components/motion/animated-number.tsx`, `lib/motion/tween.ts`, `lib/motion/tween.test.ts`, `app/[locale]/(public)/template.tsx`.
- **Faire :** le tableau du §3.5. Le compte à rebours devient statique : `<span data-testid="hero-countdown" data-value={countdownDays}>{countdownDays}</span>`.
- **Critères d'acceptation :**
  - plus aucun `ed-halo`, `<Reveal`, `ed-reveal`, `ed-page-enter`, `animate-fade-in-up`, `animate-ed-pulse`, `--stagger-index` ni `group-hover:translate-x-1` dans `app` et `components`, hors `components/skins` ;
  - avec ou sans `prefers-reduced-motion`, l'accueil s'affiche en entier dès le chargement ;
  - la comète « 1066 » et le titulus de la frise sont intacts (`27-comet-1066-1366`, `28-frieze-titulus-1366`).
- **Tests :** dans `e2e/motion.spec.ts`, supprimer « sections below the fold reveal on scroll… » ; adapter les deux tests du compte à rebours et « event cards glow amber… » comme indiqué au §3.5.

#### T07 · Un seul conteneur · S

- **Constats :** §3.3.
- **Dépend de :** A4.
- **Faire :**
  - Ajouter `CONTAINER` à `lib/ui/classes.ts` (§3.3).
  - Passer au motif B : l'élément intérieur prend `CONTAINER` (plus ses autres classes, via `cn`), et le parent perd `px-4 md:px-6`. Les dix lignes :
    - `app/[locale]/(public)/contact/page.tsx:64` ;
    - `app/[locale]/(public)/actualites/page.tsx:54` ;
    - `app/[locale]/(public)/retour-en-images/[[...annee]]/page.tsx:54` ;
    - `app/[locale]/(public)/thematique/[slug]/page.tsx:73` ;
    - `components/home/editorial/normandy-section.tsx:30` ;
    - `components/home/editorial/news-row.tsx:22` ;
    - `components/home/editorial/gallery-strip.tsx:22` ;
    - `components/home/editorial/partners.tsx:26` ;
    - `components/home/editorial/theme-spotlight.tsx:26` ;
    - `components/editorial/listing-skeleton.tsx:14` (variante non centrée).
  - Ne pas toucher : `three-nights.tsx:28`, `highlights.tsx:25` et `programme-teaser.tsx:23`, que T14 supprime ; `header.tsx:63`, qui relève de A2.
- **Critère d'acceptation :** à 1366 px, sur l'accueil, `/fr/actualites`, `/fr/contact`, `/fr/retour-en-images` et `/fr/thematique/millennium`, le texte commence à 67 px du bord, aligné sur le logo.
- **Tests :** `e2e/design-states.spec.ts:91–110` passe.

#### T08 · Boutons `BUTTON_*` · M

- **Constats :** §3.4 (bouton principal, bouton secondaire, lien d'action).
- **Dépend de :** A4.
- **Faire :**
  - **`BUTTON_PRIMARY`** : `hero.tsx:97`, `past-revive.tsx:38`, `app/[locale]/(public)/not-found.tsx:24`, `app/not-found.tsx:22`, `app/[locale]/(public)/error.tsx:42`, l'envoi du contact (`components/contact/contact-form.tsx:172`) et celui du questionnaire (`components/survey/survey-form.tsx:209`).
  - **`BUTTON_SECONDARY`** : `hero.tsx:103`, `past-revive.tsx:46` et `:53`, `app/[locale]/(public)/not-found.tsx:30`, `app/not-found.tsx:28`, `error.tsx:49`, `pass-banner-view.tsx:93`, `contact/page.tsx:138` (« Inscrire un événement », CON-03), `evenements/page.tsx:298` (état vide, PRG-08).
  - **`BUTTON_QUIET`** suivi de `<ArrowRight className="size-4" aria-hidden="true" />` : `footer.tsx:117`, `gallery-strip.tsx:30`, `theme-spotlight.tsx:35`, `actualites/page.tsx:118`, `LINK_CLASS` de `thematique/[slug]/page.tsx:56–57`. Retirer « → » des messages de ces liens dans le même commit.
  - **Hors ticket :** `header.tsx:140` (T25), `mobile-nav.tsx:65` (T24), les boutons des cookies (T22, qui refait le bandeau), les onglets d'édition de `evenements/page.tsx:191` (T16). Les actions de `highlights.tsx:38`, `news-row.tsx:30` et `programme-teaser.tsx:31` disparaissent avec T14 et T15 : ne pas les convertir.
- **Critères d'acceptation :**
  - plus aucun bouton ni lien d'action en `tracking-[0.14em] uppercase` ou `tracking-[0.16em] uppercase` dans le périmètre, hors exceptions ci-dessus ;
  - un seul bouton principal visible par écran ;
  - les liens convertis n'ont plus de « → » dans leur texte.

#### T09 · Carte d'événement sans boîte · M

- **Constats :** PRG-05.
- **Dépend de :** T06. L'année (`showYear`) après A7. Question n° 15.
- **Fichiers :** `components/events/event-list-card.tsx` ; messages.
- **Faire :** PRG-05, points 1 à 6. Garder le bouton du carnet (`FavoriteButton`, `:95`) tel quel : `favorite-button.tsx` est réservé à la spec.
- **Critères d'acceptation :** la recette de PRG-05.
- **Tests :** `e2e/motion.spec.ts:83–93`, à réécrire ; `e2e/a11y-screen-reader.spec.ts:100–107`, `e2e/events.spec.ts:19–21`, `e2e/fundraising.spec.ts:104–105`, `e2e/pass-patrimoine.spec.ts:108–109` et `:117–118` passent.

#### T10 · `PageHeader`, `Breadcrumb` et gabarit des pages de texte · M

- **Constats :** PAG-01.
- **Dépend de :** T05, T07.
- **Fichiers :**
  - nouveaux `components/editorial/page-header.tsx` et `components/editorial/breadcrumb.tsx` (code du §3.3) ;
  - `components/editorial/classic-page.tsx` et ses six appelants : `(public)/festival/page.tsx`, `(public)/inscription/page.tsx`, `(public)/mentions-legales/page.tsx`, `(public)/accessibilite/page.tsx`, `(public)/[...rest]/page.tsx`, `admin/preview/page/[id]/page.tsx` (tous sous `app/[locale]/`).
- **Faire :** PAG-01. Prévenir le responsable de la spec : `Breadcrumb` devient un composant partagé (§1, « Notes pour la spec », note 3).
- **Critère d'acceptation :** à 1366 px, le fil d'Ariane, le titre et le texte partagent un seul bord gauche, à 67 px.
- **Tests :** ceux de la recette de PAG-01.

#### T11 · Texte riche lisible · M

- **Constats :** ART-02.
- **Dépend de :** l'étape C5 de la spec (variante de lecture de `markdown-content`), qui réserve ce fichier jusque-là.
- **Fichiers :** `components/news/markdown-content.tsx`, `components/news/markdown-content.test.tsx`, un petit composant pour les contenus intégrés ; messages.
- **Faire :** ART-02. Nouvelle clé `a11y.embeddedContent`.
- **Critères d'acceptation :** la recette d'ART-02.
- **Tests :** cas ajoutés dans `components/news/markdown-content.test.tsx` : légende tirée du titre de l'image ; pas de légende sans titre ; « Embedded content » en anglais.

#### T12 · `Notice`, `CHIP` et `CHIP_SELECTED` · S

- **Constats :** §3.3 (`Notice`) ; §3.4 (puces, encadrés).
- **Dépend de :** A4.
- **Fichiers :** nouveau `components/editorial/notice.tsx` (§3.3) ; `lib/ui/classes.ts` (`CHIP`, `CHIP_SELECTED`) ; nouveau `components/editorial/notice.test.tsx`.
- **Faire :** créer le composant et les deux constantes. Les premiers usages arrivent avec T16 (repli d'édition) et T17 (puces des soirs).
- **Critère d'acceptation :** `Notice` n'a de `role` que si on le lui passe, et ses classes suivent le ton (`info` ou `error`).
- **Tests :** le test unitaire de `Notice`, rendu avec `renderToStaticMarkup` comme `markdown-content.test.tsx`.

#### T13 · Héros de l'accueil · M

- **Constats :** ACC-02 ; CHR-02, point 2.
- **Dépend de :** A2, T08 (et T06 pour le compte à rebours). Questions n° 4, 5 et 10.
- **Fichiers :** `components/home/editorial/hero.tsx` ; `components/layout/header.tsx:107–112` ; messages.
- **Faire :**
  - ACC-02 ;
  - CHR-02, point 2 : `const isHome = /^\/[a-z]{2}\/?$/.test(pathname)`, et le surtitre de l'en-tête n'est rendu que si `!isHome` ;
  - `editorial.upcomingStatus` en anglais : « <n>{days}</n> {days, plural, one {day} other {days}} to go · free entry » ; « · entrée libre » et « · free entry » selon la réponse à la question n° 5 ;
  - `tonightProgramme` selon la réponse à la question n° 10.
- **Critères d'acceptation :** la recette d'ACC-02 ; sur l'accueil, l'édition et les dates n'apparaissent qu'une fois.
- **Tests :** `e2e/home.spec.ts` et `e2e/design-states.spec.ts:79–89` passent. Le test « No wrap » de la spec (§11.3), s'il existe déjà, tourne désormais sur `/fr/evenements` et `/en/evenements`.

#### T14 · « Au programme » : une section au lieu de deux · L

- **Constats :** ACC-01 (ordre des sections), ACC-03.
- **Dépend de :** T05, T06, T09. Questions n° 6 et 9.
- **Fichiers :** `app/[locale]/(public)/page.tsx` ; `lib/queries/homepage.ts` ; `lib/festival/edition.ts` et `edition.test.ts` ; `components/home/editorial/theme-spotlight.tsx` ; messages.
- **Faire :**
  - ACC-03 : une `Section id="programme"` avec les trois soirs en une rangée de liens, puis au plus 6 `EventListCard` ;
  - `getFeaturedEvents` (`homepage.ts:10–51`) : sélection `EVENT_LIST_SELECT`, même sérialisation que `getEvents`, clé de cache `"v4"` ;
  - retirer `getProgrammeTeaser` (`:52–86`) et `ProgrammeTeaserEvent` (`:198`), puis `FeaturedEvent` (`:197`) s'il n'a plus d'usage ;
  - option `"full"` de `formatNight` (« Vendredi 21 mai » / « Friday, May 21 ») ;
  - `ThemeSpotlight` devient une ligne conditionnelle ;
  - ordre des sections d'ACC-01 dans `page.tsx`, dont le retrait de `{gallerySection()}` (`:203`) en mode « à venir » et « en cours » ;
  - `trash-put` de `three-nights.tsx`, `programme-teaser.tsx` et `highlights.tsx`.
- **Messages :** ajouter `editorial.threeNights.count` ; supprimer `marker`, `see`, `nightsLabel` et `roles.*.desc` de `editorial.threeNights`.
- **Critères d'acceptation :** la recette d'ACC-03.
- **Tests :** `e2e/home.spec.ts:55–71` ; `lib/queries/homepage.test.ts` passe sans changement ; cas `"full"` ajoutés dans `lib/festival/edition.test.ts`.

#### T15 · Accueil : actualités, Normandie, partenaires, sections du bilan · L

- **Constats :** ACC-01 ; ACC-04 à ACC-08.
- **Dépend de :** T05, T12. Questions n° 7, 8 et 9.
- **Fichiers :** `app/[locale]/(public)/page.tsx` ; `components/home/editorial/{quote,news-row,normandy-section,partners,past-revive,gallery-strip}.tsx` ; nouveaux `lib/news/freshness.ts`, `lib/news/freshness.test.ts` et `components/news/news-list-item.tsx` ; messages.
- **Faire :**
  - ACC-04 et ACC-05 : `trash-put` de `quote.tsx` ; la valeur de `editorial.quote.text` remplace celle de `editorial.mapSection.text`, puis supprimer `editorial.quote` ;
  - ACC-06 : `isFreshNews` dans `lib/news/freshness.ts`, avec `NEWS_FRESH_DAYS = 270` et ses tests à dates fixes ;
  - ACC-07 : `normandy-section.tsx`, `:22–26` et `:51–72` ;
  - ACC-08 : `partners.tsx`, `:34` et `:90` ;
  - `news-list-item.tsx` (ACT-02) est partagé avec T28 : le premier livré le crée ;
  - `PastRevive` et `GalleryStrip` passent sur `Section`. Le dernier livré de T15 et T30 supprime `gallery.marker`.
- **Critères d'acceptation :**
  - à 1366 px, l'accueil fait 3 000 px au plus (avec T13 et T14) ;
  - avec les données actuelles, pas de section Actualités ;
  - la section Normandie affiche « Calvados · 4 lieux ».
- **Tests :** `e2e/home.spec.ts:35–38` ; `e2e/home.spec.ts:40–43` devient conditionnel ; `e2e/design-states.spec.ts:91–110`.

#### T16 · En-tête du programme et recherche unique · M

- **Constats :** PRG-01, PRG-02 ; CHR-05 sur `/evenements`.
- **Dépend de :** T10, T12. Question n° 12.
- **Fichiers :** `app/[locale]/(public)/evenements/page.tsx:46–49`, `:166–207` et `:211` ; `components/events/events-search-bar.tsx:75–78`, `:90` et `:91` ; `components/layout/header.tsx`.
- **Faire :**
  - PRG-01, points 1 à 5 : `PageHeader` avec les onglets d'édition, repli d'édition (`:203`) en `Notice`, compteur au pluriel, conteneur, métadonnées traduites ;
  - PRG-02 : un seul champ de recherche sur la page ;
  - la recherche de l'en-tête est masquée sur `/evenements`.
- **Critères d'acceptation :** les recettes de PRG-01 et PRG-02.
- **Tests :** `e2e/events.spec.ts:26–28` et `e2e/home.spec.ts:28–33`. Selon le h1 retenu : `e2e/events.spec.ts:6`, `:7` et `:116`, `e2e/seo.spec.ts:67`, `:70` et `:136`.

#### T17 · Barre de filtres sans boîte, repliée sur mobile · M (option A) ou L (option B)

- **Constats :** PRG-03, points 1, 2, 5, 6 et 7.
- **Dépend de :** A2, T12, T16. Questions n° 13 et 14.
- **Fichiers :** `components/events/filter-bar.tsx` (`:279`, `:281`, `:508–530`, nouvelle prop `actions`) ; `app/[locale]/(public)/evenements/page.tsx:232–238` ; messages.
- **Faire :** PRG-03, points 1, 2, 5, 6 et 7. Prévenir le responsable de la spec pour son test « Filter bar flush » (§11.3).
- **Critères d'acceptation :**
  - plus de boîte autour des filtres ;
  - à 390×844, le panneau est replié derrière le bouton « Filtres » et le premier événement est visible plus haut qu'aujourd'hui (`03-programme-390-fold`) ;
  - le compteur de résultats reste seul dans son élément.
- **Tests :** le nouveau test à 390 px (PRG-03, point 8) ; `e2e/events.spec.ts:61–85`, `e2e/a11y-keyboard.spec.ts:36–50` et `e2e/programme-edition.spec.ts:36` et `:48` passent.

#### T18 · Menus natifs et puces de filtres · M

- **Constats :** PRG-03, points 3 et 4.
- **Dépend de :** T17.
- **Fichiers :** `components/events/filter-bar.tsx` : menus `:284–410`, PMR `:440–445`, thématiques `:475–506`, effet de clic extérieur `:69–81`, imports `:3` et `:6` ; messages.
- **Faire :** PRG-03, points 3 et 4.
- **Critères d'acceptation :**
  - le département et la catégorie se choisissent au clavier avec les flèches, sans souris ;
  - PMR, Pass et thématiques sont des puces à texte visible, en `aria-pressed`.
- **Tests :** `e2e/events.spec.ts:47–59` et `:87–97` réécrits (PRG-03, point 8) ; `e2e/pass-patrimoine.spec.ts:110` et `:119` passent.

#### T19 · Suggestions de ville au clavier, langue gardée · M

- **Constats :** PRG-04.
- **Dépend de :** rien. Se coordonner avec A6 de la spec ; ne pas toucher `nearby-button.tsx` (§1, « Notes pour la spec », note 9).
- **Fichiers :** `components/events/events-search-bar.tsx:4` et `:79–123` ; `components/events/filter-bar.tsx:4` ; `components/events/view-toggle.tsx:3`.
- **Faire :** PRG-04.
- **Critères d'acceptation :** la recette de PRG-04.
- **Tests :** les trois nouveaux tests de PRG-04, dont un sur `/en`.

#### T20 · Page Contact · M

- **Constats :** CON-01 à CON-03 ; §3.2, point 6 (options du formulaire).
- **Dépend de :** T10, T12. Question n° 19.
- **Fichiers :** `app/[locale]/(public)/contact/page.tsx` ; `components/contact/contact-form.tsx` ; messages.
- **Faire :** CON-01 à CON-03. Les options de la liste passent de `bg-slate-900` à `bg-ed-bg-soft`.
- **Critères d'acceptation :** les recettes de CON-01 à CON-03.
- **Tests :** `e2e/contact.spec.ts` passe ; `:10` suit le h1 retenu (question n° 19).

#### T21 · Page thématique · M

- **Constats :** THE-01, THE-02.
- **Dépend de :** T05, T08, T10. Question n° 20.
- **Fichiers :** `app/[locale]/(public)/thematique/[slug]/page.tsx` (`:73`, `:112`, `:139`, `:161–168`, `LINK_CLASS`) ; messages (`themePage.empty`).
- **Faire :** THE-01 et THE-02.
- **Critères d'acceptation :** les recettes de THE-01 et THE-02.
- **Tests :** `e2e/themes.spec.ts:29–33` et `:50–56`.

#### T22 · Bandeau et fenêtre des cookies · M

- **Constats :** BAN-02 ; §3.2, point 6.
- **Dépend de :** T03. Question n° 22.
- **Fichiers :** `components/cookies/cookie-consent-ui.tsx`, `cookie-consent.tsx` et `cookie-preferences-footer-item.tsx` ; messages (supprimer `enableStats` et `disableStats`).
- **Faire :** BAN-02. Les boutons prennent `BUTTON_PRIMARY` et `BUTTON_SECONDARY`.
- **Critères d'acceptation :** la recette de BAN-02.
- **Tests :** recette manuelle : les tests e2e n'ont pas de clé PostHog.

#### T23 · Bandeau Pass Patrimoine · S

- **Constats :** BAN-01.
- **Dépend de :** A4. Question n° 21.
- **Fichiers :** `components/pass-patrimoine/pass-banner-view.tsx:83`, `:88`, `:93` et `:104` ; `lib/site-settings/pass-patrimoine.ts:79` (question n° 21).
- **Faire :** BAN-01.
- **Critères d'acceptation :** la recette de BAN-01.
- **Tests :** `e2e/pass-patrimoine.spec.ts:122` et `:140` passent.

#### T24 · Menu mobile et ruban sur une ligne · M

- **Constats :** CHR-06 (structure du menu) ; CHR-02, point 3.
- **Dépend de :** T03, A2. Questions n° 2 (ruban) et 11 (bouton d'inscription).
- **Fichiers :** `components/layout/mobile-nav.tsx` ; `components/skins/millennium/ribbon.tsx:16`, `:17` et `:36` (structure seulement : la typographie du ruban ne change pas).
- **Faire :** CHR-06 pour le menu ; CHR-02, point 3, pour le ruban.
- **Critères d'acceptation :**
  - à 390 px, le ruban tient sur une ligne, en français comme en anglais ;
  - à 1366 px, il est inchangé ;
  - la recette de CHR-06.
- **Tests :** `e2e/skins.spec.ts` passe sans changement (il tourne en Desktop Chrome, à 1280 px) ; les tests du menu mobile passent.

#### T25 · En-tête : navigation, contraste, langue, recherche · M

- **Constats :** CHR-03, CHR-04, CHR-05.
- **Dépend de :** A2, T02. Questions n° 3 et 11.
- **Fichiers :** `components/layout/header.tsx` (`:30–44`, `:99`, `:107–112`, `:125`, `:140` ; icônes sociales `:7`, `:9`, `:70–90` ou `:76` et `:85`, selon la question n° 3) ; `components/layout/contrast-toggle.tsx:34–37` ; `components/layout/locale-switcher.tsx:14–46` ; messages.
- **Faire :** CHR-03 à CHR-05.
  - `nav.festival` devient « Le festival » / « The festival ».
  - La clé `search.submit` existe déjà.
  - Ne pas toucher à `travel-book-link`, réservé à la spec.
- **Critères d'acceptation :** les recettes de CHR-03 à CHR-05.
- **Tests :** nouveau test dans `e2e/layout.spec.ts` : depuis `/fr/evenements?dept=calvados`, le choix de l'anglais mène à `/en/evenements?dept=calvados`.

#### T26 · Carte du programme · M

- **Constats :** PRG-06 ; §3.2, point 6.
- **Dépend de :** rien côté A8 ; `globals.css` (`.pel-popup`) après la phase A. Question n° 16.
- **Fichiers :** `components/events/events-map.tsx` (`:48`, `:68–77`, `:129`, `:131`, `:149`, `:161`, `:176`, `:196–202`, `:220–260`, `:303–309`) ; `components/events/events-map-wrapper.tsx:12` et `:21` ; `.pel-popup` dans `app/globals.css` ; messages.
- **Faire :** PRG-06. Nouvelle clé `events.viewEvent` ; nouveaux textes pour `a11y.noGpsEvents`, `a11y.mapDescription` et `a11y.mapSrOnly`.
- **Critères d'acceptation :** la recette de PRG-06 ; plus aucune couleur codée en dur dans `events-map.tsx`.

#### T27 · Pagination, bascule grille/carte, messages · M

- **Constats :** PRG-07, PRG-08.
- **Dépend de :** T01 (pour `sr-only sm:not-sr-only`), T12, T17 (prop `actions`).
- **Fichiers :** `components/events/pagination.tsx` (`:32`, `:39`, `:44–49`, `:53–59`, `:84`, `:89–94`) ; `components/events/view-toggle.tsx`, passé dans `actions` ; `app/[locale]/(public)/evenements/page.tsx:240–251`, `:290` et `:298` ; messages.
- **Faire :** PRG-07 et PRG-08. Ne pas toucher `evenements/page.tsx:203` : T16 le traite.
- **Critères d'acceptation :** les recettes de PRG-07 et PRG-08.
- **Tests :** `e2e/events.spec.ts:99–102` ; `e2e/programme-edition.spec.ts` passe.

#### T28 · Actualités : liste et article · M

- **Constats :** ACT-01, ACT-02, ART-01, ART-03, ART-04.
- **Dépend de :** T10, T12, T16.
- **Fichiers :**
  - `app/[locale]/(public)/actualites/page.tsx` (`:52–60`, `:62`, `:63–69`, `:118`) ;
  - `app/[locale]/(public)/actualites/loading.tsx` et `evenements/loading.tsx` ;
  - `components/editorial/listing-skeleton.tsx` : une prop `variant` remplace `centered` ;
  - `components/news/news-list-item.tsx`, qui remplace `news-card.tsx` et `news-row.tsx` (`trash-put`) ;
  - `app/[locale]/(public)/actualite/[slug]/page.tsx` (`:69–100`, `:103–116`, `:119`, `:122`) ;
  - messages : ajouter `news.featured`, supprimer `news.breadcrumbHome`.
- **Faire :** ACT-01, ACT-02, ART-01, ART-03 et ART-04.
- **Critères d'acceptation :** les recettes de ces constats.
- **Tests :** `e2e/news.spec.ts:7–9`, `:12–36`, `:55–57`, `:66–67` et `:89–93`.

#### T29 · Page Inscription · M

- **Constats :** INS-01 à INS-03.
- **Dépend de :** T10, T12 (`Notice`). Question n° 18.
- **Fichiers :** `app/[locale]/(public)/inscription/page.tsx` ; `components/inscription/department-registration-links.tsx` et `registration-steps.tsx` ; messages (`meta.registrationTitle`, `meta.registrationDescription`, nouvelle clé `registration.closedNotice`).
- **Faire :** INS-01 à INS-03, dont le retrait des deux `scroll-mt-28` (`department-registration-links.tsx:17` et `:20`), que `scroll-padding-top` (A2) remplace.
- **Critères d'acceptation :** les recettes d'INS-01 à INS-03.
- **Tests :** `e2e/inscription.spec.ts:27–28`, `:34`, `:40–43` et `:49–60`.

#### T30 · Pied de page, 404 et erreur, questionnaire, galerie · L

- **Constats :** CHR-08, ERR-01, QST-01, GAL-01.
- **Dépend de :** T05, T10, T12.
- **Livraisons :** quatre PR, une par constat :
  1. CHR-08 : `components/layout/footer.tsx` ;
  2. ERR-01 : `app/[locale]/(public)/not-found.tsx` et `error.tsx`, qui gardent leur repère, puis `app/not-found.tsx` ;
  3. QST-01 : `app/[locale]/(public)/questionnaire/[slug]/page.tsx` (et `imprimer/page.tsx`), `components/survey/survey-form.tsx` ;
  4. GAL-01 : `app/[locale]/(public)/retour-en-images/[[...annee]]/page.tsx`.
- **Messages :** ajouter `footer.organizers` ; réécrire `footer.contactCta` ; supprimer `survey.textPlaceholder` et `gallery.marker` (si T15 est déjà livré).
- **Critères d'acceptation :** les recettes des quatre constats.
- **Tests :** `e2e/not-found.spec.ts:6–7`, `e2e/surveys.spec.ts:77–90`, `e2e/gallery.spec.ts:22`, `:26` et `:85–93`.

#### T31 · Version anglaise et flèches · M

- **Constats :** EN-01, EN-02.
- **Dépend de :** rien ; plutôt après T14, T15 et T28, qui suppriment des messages.
- **Fichiers :** les pages qui choisissent un texte avec `locale === "en" ?` ou `isEn ?` ; `lib/festival/edition.ts` (`editionKicker`) et `edition.test.ts` ; messages.
- **Faire :**
  - les ternaires de langue deviennent des clés `meta.*` ;
  - `editionKicker` calcule l'ordinal anglais avec `Intl.PluralRules("en", { type: "ordinal" })` ;
  - retirer les « → » restants des messages et du JSX.
- **Critères d'acceptation :** les commandes des ternaires de langue et des flèches (annexe B) ne renvoient plus rien ; sur `/en`, aucun texte français hors noms propres.
- **Tests :** cas de l'ordinal pour 1, 2, 3, 11, 12, 13, 18, 21, 22 et 23 dans `edition.test.ts`.

#### T32 · Bouton pause de la vidéo du héros · S

- **Constats :** ACC-11 (conditionnel : aucune vidéo n'est configurée dans ces données).
- **Dépend de :** A4 (`ICON_BUTTON`). À avancer dès qu'une vidéo est configurée.
- **Fichiers :** `components/home/editorial/hero-video-bg.tsx:38–53` ; messages.
- **Faire :** ACC-11. Le bouton se place à côté de la vidéo, dans un fragment, et n'est rendu que si `src` existe : `cn(ICON_BUTTON, "absolute right-4 bottom-4 z-10")`. Nouvelles clés `a11y.pauseVideo` et `a11y.playVideo`.
- **Critères d'acceptation :** la recette d'ACC-11.

#### T33 · Contenus périmés et déclaration d'accessibilité · S

- **Constats :** PAG-02, PAG-03.
- **Dépend de :** rien pour les contenus. La nouvelle date de la déclaration ne vaut qu'après la mise en production du lot 1. Question n° 17.
- **Faire :**
  - **Contenus (admin, sans code) :** dates et numéros d'édition 2027 sur la page Le festival, phrase d'ouverture des inscriptions (PAG-02) ; le titre « Editeur » des mentions légales devient « Éditeur » (PAG-03).
  - **Code :**
    - supprimer `accessibilityPage` de `fr.json` (`:311–337`) et son équivalent dans `en.json`, après un `grep` de contrôle ;
    - `lib/accessibility/declaration.ts` :
      - ne garder « un lien d'évitement en premier » (`:38`) et « contrastes des couleurs vérifiés » (`:39`), ainsi que leurs équivalents anglais, que si T01 et T02 sont en production ;
      - ajouter « thématique, retour en images, questionnaire » aux pages vérifiées (`:64`) et à la version anglaise ;
      - mettre à jour `DECLARATION_DATE` (`:6`) ;
    - adapter `lib/accessibility/declaration.test.ts` ;
    - se coordonner avec l'étape B9 de la spec, qui modifie le même fichier.
- **Critères d'acceptation :** les recettes de PAG-02 et PAG-03.
- **Tests :** `e2e/accessibility-statement.spec.ts` passe.

#### T34 · Visionneuse de la galerie · S

- **Constats :** GAL-01 (visionneuse).
- **Dépend de :** l'étape C6 de la spec (`gallery-grid.tsx` lui est réservé).
- **Faire :** après C6, vérifier que la nouvelle visionneuse s'applique aussi à `/fr/retour-en-images`.
- **Critère d'acceptation :** `e2e/gallery.spec.ts:85–93` passe.

#### T35 · Design system de `CLAUDE.md` · S

- **Constats :** §3 (le design system décrit dans `CLAUDE.md` n'est plus celui du site).
- **Dépend de :** livrer avec T04.
- **Fichiers :** `CLAUDE.md:29–35`.
- **Faire :** remplacer la section « Design System » par :
  - la palette nuit : fond `#0a1020`, crème, os, gris bleu, ambre `#f0904a` ;
  - Fraunces pour les titres, Inter pour le texte et les données, DM Mono pour les compteurs ; Cormorant seulement dans les habillages ;
  - des filets `border-primary/15` au lieu des boîtes, sans glassmorphism ;
  - les constantes de `lib/ui/classes.ts` ;
  - l'admin garde l'ambre `#f59e0b` ;
  - des liens vers cet audit et vers la spec de la page événement.
  Se coordonner avec l'étape B9 de la spec (`CLAUDE.md:74–75`).
- **Critère d'acceptation :** `CLAUDE.md` ne cite plus Playfair ni le glassmorphism pour le site public.

### 5.3 Nouveaux tests

| Test | Fichier | Ticket |
|---|---|---|
| Le lien d'évitement est visible et cliquable au premier Tab | `e2e/layout.spec.ts` | T01 |
| Contour ambre de 2 px sur les 30 premiers arrêts de tabulation | `e2e/a11y-keyboard.spec.ts` | T02 |
| Aucun texte sous 13 px | `e2e/design-states.spec.ts` | T04 |
| `Notice` : rôle et ton | `components/editorial/notice.test.tsx` | T12 |
| `formatNight` en `"full"` | `lib/festival/edition.test.ts` | T14 |
| `isFreshNews` à dates fixes | `lib/news/freshness.test.ts` | T15 (ou T28) |
| Bouton « Filtres » à 390 px | `e2e/events.spec.ts` | T17 |
| Suggestions de ville au clavier, et sur `/en` | `e2e/events.spec.ts` | T19 |
| Le choix de la langue garde les paramètres | `e2e/layout.spec.ts` | T25 |
| Légendes des images et « Embedded content » | `components/news/markdown-content.test.tsx` | T11 |
| Ordinal anglais de l'édition | `lib/festival/edition.test.ts` | T31 |

---

## 6. Questions pour Cédric

Ces décisions reviennent à Cédric. Chacune débloque les tickets cités et porte une recommandation. Une réponse par numéro suffit (« 4 : oui », « 13 : A »).

- Le lot 1 ne dépend que des questions n° 1 et 23.
- Le lot 2 attend aussi la question n° 15 (T09).
- Les autres questions ne bloquent que leur ticket du lot 3.

| N° | Question | Recommandation | Tickets |
|---|---|---|---|
| 1 | Règles de la spec pour tout le site | Oui | Tout le backlog |
| 2 | Ruban sur une ligne sur mobile | Oui | T24 |
| 3 | Icônes sociales dans la barre du haut | Les retirer | T25 |
| 4 | Chiffres du héros | Les retirer | T13 |
| 5 | « Entrée libre » | À retirer si un événement peut être payant | T13 |
| 6 | Descriptions des trois soirs | Les retirer | T14 |
| 7 | Citation de l'accueil | Chapô de La Normandie | T15 |
| 8 | Âge maximal d'une actualité sur l'accueil | 9 mois | T15 |
| 9 | Ordre des sections de l'accueil | Oui | T14, T15 |
| 10 | « Voir le programme de ce soir » pendant le festival | Oui | T13 |
| 11 | « Inscrire un événement » en bouton secondaire | Oui | T25, T24 |
| 12 | Titre « Programme » | Oui | T16 |
| 13 | Élément collé sur le programme | A : aucun | T17 |
| 14 | Puces des filtres actifs | Les retirer | T17 |
| 15 | Communes en capitales | Script ponctuel, puis l'admin pour les accents | T09 |
| 16 | Bulle de la carte sans image | Oui | T26 |
| 17 | Contenus de 2026, date des inscriptions 2027 | Les éditeurs ; date à donner | T33 |
| 18 | Page Inscription sans formulaire en ligne | Un message et un lien vers Contact | T29 |
| 19 | h1 de la page Contact | Garder le slogan, réduit | T20 |
| 20 | Page du Millénaire sans événement | a) | T21 |
| 21 | Pages du bandeau Pass Patrimoine | Accueil et fiche événement | T23 |
| 22 | Cookies : « Continuer sans accepter » et pastille | Les retirer | T22 |
| 23 | Repères « ¶ 0N » | Les supprimer | T05 |

**1. Les règles de la spec de la page événement valent-elles pour tout le site public ?** (Q5 de la spec ; tout le backlog)

La spec retient Inter pour le texte et les données, Fraunces pour les titres, Cormorant pour les seuls habillages, des filets plutôt que des boîtes et un mouvement sobre. Sa question Q5 demande s'il faut étendre ces règles à l'accueil, au programme et aux actualités. Cet audit les applique à toutes les pages publiques.

**Recommandation :** oui. Tout le backlog le suppose ; sinon, la page événement serait la seule à suivre ces règles.

**2. Le ruban du Millénaire peut-il tenir sur une ligne sur mobile ?** (Q7 de la spec ; CHR-02, point 3 ; T24)

Sous 768 px, le ruban deviendrait un seul lien de 45 px : « Millénaire de Guillaume le Conquérant », suivi d'une flèche. À partir de 768 px, rien ne change : emblème, titre, dates et appel « Les événements du millénaire ». Avec l'en-tête de la spec, le haut de page passe de 214 à environ 150 px sur un téléphone.

**Recommandation :** oui. Le ruban reste en haut de chaque page, et rien ne change sur ordinateur.

**3. Faut-il garder Facebook et Instagram dans la barre du haut ?** (CHR-04 ; T25)

Ces icônes sont déjà dans le pied de page et dans le menu mobile. Dans la barre du haut, elles ajoutent un séparateur et deux arrêts clavier.

**Recommandation :** les retirer de la barre du haut (`header.tsx:70–90`, imports `:7` et `:9`). Si Cédric les garde, T25 corrige seulement leur focus (`:76`, `:85`).

**4. Faut-il retirer les chiffres du héros ?** (ACC-02 ; T13)

« 4 lieux illuminés · 5 départements · 3 nuits » répète La Normandie et « Au programme ». Affiché en grand six mois avant le festival, « 4 lieux » dessert l'événement. Ces chiffres repoussent aussi les boutons sous la ligne de flottaison à 1366×768.

**Recommandation :** oui.

**5. L'entrée est-elle libre pour tous les événements ?** (ACC-02 ; T13)

La ligne d'état du héros l'affirme pour toute l'édition : « J − 176 jours · entrée libre » (`editorial.upcomingStatus`). Or chaque événement a son propre champ de tarif (« Tarification » sur sa fiche), et des lieux du programme portent le badge Pass Patrimoine, dont l'argument est justement l'entrée gratuite. La spec pose une question voisine (Q4 : un tarif vide veut-il dire « Gratuit » ?).

**Recommandation :** si un seul événement peut être payant, retirer « · entrée libre » (« · free entry » en anglais), et répondre en même temps à la Q4 de la spec.

**6. Faut-il retirer les descriptions des trois soirs ?** (ACC-03 ; T14)

Chaque soir porte une description fixe (`editorial.threeNights.roles.*.desc`), par exemple « Mappings monumentaux, balades aux flambeaux, créations lumière. » pour le grand soir. Ces textes promettent un contenu quel que soit le programme : aujourd'hui, 4 événements, et aucun le 23 mai. Resteraient le nom (« L'ouverture », « Le grand soir », « La clôture »), la date et le nombre d'événements.

**Recommandation :** oui.

**7. Que devient la citation de l'accueil ?** (ACC-04, ACC-05 ; T15)

Elle occupe un écran entier pour une seule phrase. Le texte, lui, est juste.

**Recommandation :** en faire le chapô de La Normandie : sa valeur remplace `editorial.mapSection.text`, puis `editorial.quote` est supprimé. Si Cédric tient à une section à part : `py-12 md:py-16`, Fraunces romain `text-2xl leading-snug text-balance md:text-3xl`, attribution en `text-ev-meta text-ed-mute`.

**8. Au-delà de quel âge une actualité quitte-t-elle l'accueil ?** (ACC-06 ; T15)

La seule actualité date du 11 février 2025, 21 mois avant l'audit.

**Recommandation :** 9 mois (`NEWS_FRESH_DAYS = 270`, dans `lib/news/freshness.ts`). Avec les données actuelles, la section disparaît ; la page Actualités reste dans le menu. `e2e/home.spec.ts:40–43` devient conditionnel.

**9. L'accueil peut-il suivre l'ordre d'ACC-01 ?** (ACC-01 ; T14, T15)

- À venir et en cours : Héros → « Mon parcours » (refait par la spec) → Au programme → Actualités, si récentes → La Normandie → Partenaires.
- Bilan : Héros → « Mon parcours » → Retour en images → Bilan et presse, si récent → La Normandie → Partenaires.

Ce qui change :

- « Trois soirs, trois ambiances » et « Un aperçu du programme » fusionnent en « Au programme » : les soirs sur une ligne, puis six cartes au plus ;
- les coups de cœur des éditeurs (événements « à la une ») ouvrent ces six cartes, au lieu d'une section à part ;
- la citation rejoint La Normandie (question n° 7) ;
- la thématique mise en avant devient une ligne d'« Au programme », si elle a des événements publiés ;
- la galerie des éditions passées (`GalleryStrip`, absente avec les données de l'audit) ne s'affiche plus qu'en mode bilan ; le pied de page garde son lien quand une galerie existe.

**Recommandation :** oui ; à 1366 px, l'accueil passe de 7,8 écrans à 4 au plus. Si Cédric veut des photos avant le festival, la galerie peut revenir après « Au programme ».

**10. Pendant le festival, « Voir le programme de ce soir » devient-il le bouton principal du héros ?** (§4.2, mode « en cours » ; T13)

Il mènerait à `/evenements?date=…`, filtré sur le soir du jour. Ce mode n'a été vu que dans le code.

**Recommandation :** oui. Il remplace « Découvrir le programme » pendant les trois soirs ; « Voir la carte » reste en secondaire.

**11. « Inscrire un événement » peut-il passer en bouton secondaire ?** (CHR-03, CHR-06 ; T25, T24)

En ambre plein, c'est l'élément le plus visible de l'en-tête, alors qu'il s'adresse aux organisateurs. Il garde sa place : dans l'en-tête à partir de 1280 px, dans le menu mobile en dessous. Sur la page Contact, l'encadré d'inscription passe en secondaire dans tous les cas, car l'envoi du formulaire est le bouton principal (CON-03).

**Recommandation :** oui (règle 4 du §3.6 : un seul bouton principal par écran).

**12. Le titre de la page programme peut-il devenir « Programme » ?** (PRG-01 ; T16)

Le menu dit « Programme », la page dit « Événements ».

**Recommandation :** oui : `events.title` devient « Programme » en français et en anglais. Six lignes de test changent : `e2e/events.spec.ts:6`, `:7` et `:116`, `e2e/seo.spec.ts:67`, `:70` et `:136`.

**13. Sur le programme, un élément doit-il rester collé pendant le défilement ?** (PRG-03, point 7 ; T17)

La barre de filtres est prévue en `sticky top-16`, mais son conteneur n'est pas plus haut qu'elle : l'effet collant ne s'est jamais vu. La spec suppose une barre collante (test « Filter bar flush », §11.3).

- A : rien ne colle ; les filtres sont en haut d'une liste de 12 cartes par page. Taille M.
- B : seule la ligne de résultats colle, opaque, 64 px au plus. Taille L.

Dans les deux cas, il faut prévenir le responsable de la spec.

**Recommandation :** A.

**14. Peut-on retirer les puces des filtres actifs ?** (PRG-03, point 5 ; T17)

Elles s'affichent sous la barre (`filter-bar.tsx:508–530`). Les contrôles montrent déjà l'état, et « Tout effacer » passe dans la ligne de résultats.

**Recommandation :** oui.

**15. Communes en capitales : qui les corrige ?** (PRG-05 ; T09)

Les éditions précédentes affichent « VIEUX », « MARDILLY » ou « CRESSEVEUILLE » ; la spec relève aussi « LYONS-LA-FORET » (§14). Les deux imports actuels mettent déjà une majuscule initiale aux communes qu'ils créent (`toTitleCase`), sans les accents ni les articles en minuscules : « Lyons-La-Foret » au lieu de « Lyons-la-Forêt ».

- a) Les éditeurs corrigent dans l'admin.
- b) Un script ponctuel applique `toTitleCase` aux communes entièrement en capitales. C'est une écriture en production, à autoriser.
- c) L'affichage corrige la casse (T09, T26), sans toucher aux données.

**Recommandation :** b), puis a) pour les accents et les articles.

**16. La bulle de la carte peut-elle se passer d'image ?** (PRG-06 ; T26)

Aujourd'hui, elle montre une image dont l'alternative répète le titre (`events-map.tsx:231`). La nouvelle bulle : le titre, une ligne « catégorie · commune · date · heure », puis « Voir l'événement ».

**Recommandation :** oui. L'image reste sur la fiche de l'événement et dans la grille.

**17. Contenus de 2026 : qui les met à jour, et quelle date pour les inscriptions 2027 ?** (PAG-02 ; T33)

Ce sont des textes du CMS. Le festival annonce encore « 29, 30 et 31 mai 2026 » et les numéros d'édition de 2026. L'Inscription dit : « Les inscriptions pour l'édition 2026 de Pierres en Lumières sont ouvertes à partir du 17 novembre 2025. »

**Recommandation :** les éditeurs les mettent à jour maintenant, avec la date d'ouverture des inscriptions 2027. Tant qu'elle n'est pas fixée : « Les inscriptions pour l'édition 2027 ouvriront prochainement. » Quelle est cette date ?

**18. Que dit la page Inscription tant qu'aucun formulaire n'est en ligne ?** (INS-01 ; T29)

Les cinq départements affichent « Formulaire bientôt en ligne », sans aucune action possible.

**Recommandation :** un `Notice` au-dessus de la liste, sans date, avec un lien vers Contact (nouvelle clé `registration.closedNotice`). La date reste dans le texte du CMS (question n° 17).

- FR : « Les formulaires de l'édition {year} seront en ligne ici dès l'ouverture des inscriptions. Une question ? Écrivez-nous. »
- EN : « The {year} forms will be posted here as soon as registration opens. Any questions? Write to us. »

« Écrivez-nous » et « Write to us » mènent à `/contact`.

**19. Quel h1 pour la page Contact ?** (CON-01 ; T20)

Le slogan « Allumons une pierre ensemble. » est un h1 de 104 px, et « Nous écrire » apparaît deux fois.

**Recommandation :** garder le slogan, réduit dans `PageHeader` (`contact.heading`), avec `contact.subtitle` en chapô ; aucun test ne change. Variante : h1 « Contactez-nous » et le slogan en chapô, en mettant à jour `e2e/contact.spec.ts:10`.

**20. Que faire de la page du Millénaire tant qu'elle n'a pas d'événement ?** (THE-01 ; T21)

Le ruban, présent sur toutes les pages, y mène par « Les événements du millénaire » ; la page n'affiche qu'un titre et un chapô.

- a) Un message (`themePage.empty`) et un bouton vers le programme.
- b) Les éditeurs renomment l'appel du ruban (carte « Période et habillage » de la thématique), sans code.
- c) Le ruban masque son lien tant que la thématique n'a aucun événement : déconseillé, car cela touche `components/skins/**`.

**Recommandation :** a), éventuellement avec b).

**21. Sur quelles pages afficher le bandeau Pass Patrimoine ?** (BAN-01 ; T23)

Le bandeau est désactivé aujourd'hui ; ce choix vaudra quand il sera activé. Les éditeurs cochent les pages dans `/admin/reglages`, et les trois le sont par défaut (`lib/site-settings/pass-patrimoine.ts:79`). Sur l'accueil, le bandeau suit le héros. Sur le programme, il s'intercale entre l'en-tête de page et la recherche, alors que le badge et le filtre « Sites du Pass Patrimoine » y sont déjà.

**Recommandation :** pas sur le programme : valeur par défaut `["home", "event"]`, et les éditeurs décochent « Programme ».

**22. Cookies : faut-il retirer « Continuer sans accepter » et la pastille ?** (BAN-02 ; T22)

Ce bouton (`cookie-consent-ui.tsx:56–65`) appelle le même `onRefuse` (`:62`) que « Refuser ». La pastille « Cookies » (`:76–95`) double le lien du pied de page.

**Recommandation :** oui, avec la note `:33`, qui mentionne ce bouton. « Refuser » reste aussi visible qu'« Autoriser les statistiques ». À faire relire par la personne qui suit le RGPD.

**23. Peut-on supprimer les repères « ¶ 0N » ?** (§3.4, ACC-09 ; T05)

Ces repères numérotent les sections (« ¶ 03 — ACTUALITÉS ») ; un lecteur d'écran lit « zéro trois tiret actualités ». Sans « ¶ » ni numéro, `Marker` ne sert plus qu'au surtitre de la thématique, à la 404 et à la page d'erreur.

**Recommandation :** oui.

---

## Annexe A — Index des captures

65 captures JPEG, à 1920, 1366 et 390 px de large. Les pages entières donnent leur hauteur. 19 à 22 : en-tête et menu ; 23 à 26 : passe clavier ; 27 et 28 : habillages à garder ; 30 : reconstitutions d'après le code (bandeaux Pass et cookies injectés), signalées sur l'image.

| Capture | Ce qu'elle montre | Citée dans |
|---|---|---|
| [`01-home-1366-fold`](screenshots/01-home-1366-fold.jpg) | Ruban, barre utilitaire, navigation et frise, puis le haut du héros ; les deux boutons sont sous la ligne de flottaison | §1, CHR-02, ACC-02 |
| [`01-home-1366-full`](screenshots/01-home-1366-full.jpg) | Page d'accueil entière (5 997 px) | CHR-08, ACC-01, ACC-05 |
| [`01-home-1920-fold`](screenshots/01-home-1920-fold.jpg) | Les quatre bandes, puis le héros entier ; les boutons sont visibles sans défiler | ACC-02 |
| [`01-home-390-fold`](screenshots/01-home-390-fold.jpg) | Ruban sur deux lignes, en-tête, frise, héros et ses trois chiffres ; « Découvrir le programme » en bas de l'écran, « Voir la carte » coupé | ACC-02 |
| [`01-home-390-full`](screenshots/01-home-390-full.jpg) | Page d'accueil entière (7 144 px) | ACC-01 |
| [`02-home-1366-sec0`](screenshots/02-home-1366-sec0.jpg) | « Trois soirs, trois ambiances. » : trois boîtes | §4.2, ACC-03, ACC-09 |
| [`02-home-1366-sec1`](screenshots/02-home-1366-sec1.jpg) | La citation | §4.2, ACC-04, ACC-05, ACC-09 |
| [`02-home-1366-sec2`](screenshots/02-home-1366-sec2.jpg) | Une seule actualité, du 11 février 2025 | §4.2, ACC-06, ACC-09 |
| [`02-home-1366-sec3`](screenshots/02-home-1366-sec3.jpg) | « Un aperçu du programme. » : titre coupé par l'en-tête collé | CHR-02, CHR-04, §4.2, ACC-03, ACC-09 |
| [`02-home-1366-sec4`](screenshots/02-home-1366-sec4.jpg) | La Normandie : carte et liste des départements | §4.2, ACC-07, ACC-09 |
| [`02-home-1366-sec5`](screenshots/02-home-1366-sec5.jpg) | Partenaires : une grille de logos encadrés | §4.2, ACC-05, ACC-08, ACC-09 |
| [`03-programme-1366-fold`](screenshots/03-programme-1366-fold.jpg) | Repère « ¶ Programme — 4 événements », h1 « Événements » en italique, onglets d'édition, recherche ; aucun événement visible | §4.3, PRG-01, PRG-02, PRG-03 |
| [`03-programme-1366-scrolled`](screenshots/03-programme-1366-scrolled.jpg) | Fin de la liste 2027 : cartes en boîte, badge « Pass Patrimoine », lieu en Cormorant italique | §4.3, PRG-05 |
| [`03-programme-1920-fold`](screenshots/03-programme-1920-fold.jpg) | Barre de filtres entière (département, catégorie, soirs, PMR, « Sites du Pass Patrimoine (1) »), « Près de moi », Grille/Carte ; haut des trois premières cartes | §4.3 |
| [`03-programme-390-fold`](screenshots/03-programme-390-fold.jpg) | Ruban sur deux lignes, h1, onglets d'édition empilés, recherche, rangées de filtres ; aucun événement visible | §4.3, PRG-01, PRG-02, PRG-03, T17 |
| [`03-programme-390-scrolled`](screenshots/03-programme-390-scrolled.jpg) | Cartes 2027 à 390, badge Pass Patrimoine | §4.3, PRG-05 |
| [`04-programme-past-1366-scrolled`](screenshots/04-programme-past-1366-scrolled.jpg) | Éditions précédentes : cartes sous l'en-tête collé, communes en capitales | §4.3, PRG-05 |
| [`04-programme-past-390-pagination`](screenshots/04-programme-past-390-pagination.jpg) | Pagination et pied de page à 390 | CHR-08 |
| [`04-programme-past-390-scrolled`](screenshots/04-programme-past-390-scrolled.jpg) | Cartes des éditions précédentes à 390 | §4.3, PRG-05 |
| [`05-filter-dept-open-1366`](screenshots/05-filter-dept-open-1366.jpg) | Éditions précédentes (409 événements) : menu « Département » ouvert en bas de l'écran, contour ambre | §4.3, PRG-03 |
| [`06-programme-map-1366`](screenshots/06-programme-map-1366.jpg) | Vue carte des éditions précédentes : groupes dans l'ancien ambre, en-tête collé sur le haut de la carte, mentions Mapbox en anglais | §4.3, PRG-06 |
| [`06-programme-map-390`](screenshots/06-programme-map-390.jpg) | Cadrage initial de Londres à Nantes, trois groupes (283, 94 et 32 événements) | §4.3, PRG-06, PRG-08 |
| [`07-actualites-1366-fold`](screenshots/07-actualites-1366-fold.jpg) | Repère, h1 en italique sur trois lignes ; la carte commence en bas de l'écran | §4.4, ACT-01, ACT-02 |
| [`07-actualites-1366-full`](screenshots/07-actualites-1366-full.jpg) | Page entière (1 810 px) : une seule actualité | §4.4, ACT-02 |
| [`07-actualites-390-fold`](screenshots/07-actualites-390-fold.jpg) | Carte « À la une » du 11 février 2025 | §4.4, ACT-01 |
| [`08-article-1366-fold`](screenshots/08-article-1366-fold.jpg) | Fil d'Ariane en mono capitales, repère, h1 en italique sur trois lignes, date en mono | §4.5, ART-01, ART-03 |
| [`08-article-1366-full`](screenshots/08-article-1366-full.jpg) | Article entier (1 879 px) | §4.5, ART-02, ART-04 |
| [`08-article-390-fold`](screenshots/08-article-390-fold.jpg) | Fil d'Ariane tronqué, h1 en italique, image | §4.5, ART-01, ART-02, ART-04 |
| [`09-festival-1366-fold`](screenshots/09-festival-1366-fold.jpg) | Fil d'Ariane, « ¶ Le festival · Depuis 2009 », h1 en italique, texte en Cormorant | §4.6, PAG-01 |
| [`09-festival-1366-full`](screenshots/09-festival-1366-full.jpg) | Contenu du CMS, page entière (3 363 px) | ART-02, §4.6, PAG-02 |
| [`09-festival-390-fold`](screenshots/09-festival-390-fold.jpg) | Le festival à 390 | §4.6 |
| [`10-contact-1366-fold`](screenshots/10-contact-1366-fold.jpg) | « ¶ Nous écrire », slogan en h1 italique de 104 px ; le formulaire est sous la ligne de flottaison | §4.8, CON-01 |
| [`10-contact-1366-full`](screenshots/10-contact-1366-full.jpg) | Page entière (1 994 px) : libellés en capitales, coordonnées, encadré « Inscrivez votre événement » | §4.8, CON-02, CON-03 |
| [`10-contact-1920-fold`](screenshots/10-contact-1920-fold.jpg) | Contact à 1920 | §4.8 |
| [`10-contact-390-fold`](screenshots/10-contact-390-fold.jpg) | Slogan, second « Nous écrire », premiers champs (libellés en mono capitales ambre) | §4.8, CON-01, CON-02 |
| [`11-inscription-1366-fold`](screenshots/11-inscription-1366-fold.jpg) | « ¶ Participer », h1 « Comment vous inscrire ? », h2 et étapes en italique | §4.7, INS-02 |
| [`11-inscription-1366-full`](screenshots/11-inscription-1366-full.jpg) | Page entière (3 025 px) : cinq boîtes « Formulaire bientôt en ligne » | PAG-02, §4.7, INS-01 |
| [`11-inscription-390-fold`](screenshots/11-inscription-390-fold.jpg) | Le « ? » du h1 seul sur sa ligne | §4.7, INS-01 |
| [`12-thematique-1366-fold`](screenshots/12-thematique-1366-fold.jpg) | « ¶ Thématique », h1 en italique, chapô, puis rien | §4.9, THE-01, THE-02 |
| [`12-thematique-1920-fold`](screenshots/12-thematique-1920-fold.jpg) | Thématique à 1920 | §4.9, THE-02 |
| [`12-thematique-390-fold`](screenshots/12-thematique-390-fold.jpg) | Chapô, « Parcourir le programme », aucun événement | §4.9, THE-01 |
| [`13-mentions-1366-fold`](screenshots/13-mentions-1366-fold.jpg) | « ¶ Page d'information », h1 en italique, h2 « Editeur » sans accent, en ambre italique | §4.6, PAG-01, PAG-03 |
| [`13-mentions-390-fold`](screenshots/13-mentions-390-fold.jpg) | Mentions légales à 390 | §4.6 |
| [`14-accessibilite-1366-fold`](screenshots/14-accessibilite-1366-fold.jpg) | Déclaration d'accessibilité à 1366 | §4.6 |
| [`14-accessibilite-390-fold`](screenshots/14-accessibilite-390-fold.jpg) | h2 « État de conformité » en ambre italique | §4.6, PAG-01 |
| [`15-404-1366-fold`](screenshots/15-404-1366-fold.jpg) | « ¶ Erreur 404 », « Page introuvable » en italique, ornement, deux boutons | §4.12, ERR-01 |
| [`15-404-390-fold`](screenshots/15-404-390-fold.jpg) | 404 à 390 | §4.12, ERR-01 |
| [`16-en-home-1366-fold`](screenshots/16-en-home-1366-fold.jpg) | Accueil en anglais à 1366 | §4.2, ACC-02, §4.14 |
| [`17-en-programme-390-fold`](screenshots/17-en-programme-390-fold.jpg) | Éditions précédentes en anglais : h1 « Events », 409 événements | §4.3, PRG-01, §4.14, EN-01 |
| [`18-en-contact-1366-fold`](screenshots/18-en-contact-1366-fold.jpg) | « ¶ Write to us », « Let's light a stone together. » (texte écrit dans le code) | §4.8, CON-01, §4.14, EN-01 |
| [`19-chrome-390-top`](screenshots/19-chrome-390-top.jpg) | Ruban sur deux lignes, en-tête, frise | CHR-02 |
| [`20-mobile-nav-390`](screenshots/20-mobile-nav-390.jpg) | Menu mobile en ardoise : lien actif dans une boîte `#f59e0b`, inscription en ambre plein, icônes sociales | CHR-06 |
| [`21-header-stuck-1920`](screenshots/21-header-stuck-1920.jpg) | En-tête collé au-dessus des cartes des soirs, puis la citation « ¶ 02 — Le festival » | CHR-02 |
| [`22-header-search-1366`](screenshots/22-header-search-1366.jpg) | Recherche de l'en-tête, « Bayeux » saisi | CHR-05, PRG-02 |
| [`23-kbd-skip1-1366`](screenshots/23-kbd-skip1-1366.jpg) | Premier Tab : le lien d'évitement a le focus, mais rien n'est visible | CHR-01 |
| [`23-kbd-tab3-ribbon-1366`](screenshots/23-kbd-tab3-ribbon-1366.jpg) | 3ᵉ Tab : contour crème net sur le lien du ruban, le modèle à suivre | §4.1, CHR-07 |
| [`24-kbd-home-tab14-1366`](screenshots/24-kbd-home-tab14-1366.jpg) | 14ᵉ Tab : anneau brun à peine visible sur « Contact » | §3.2, CHR-03, CHR-04 |
| [`24-kbd-home-tab20-1366`](screenshots/24-kbd-home-tab20-1366.jpg) | 20ᵉ Tab : carte du samedi, liseré brun à peine visible ; en-tête collé d'environ 132 px ; dimanche sans nombre d'événements | §3.2 |
| [`25-kbd-programme-tab30-1366`](screenshots/25-kbd-programme-tab30-1366.jpg) | 30ᵉ Tab, éditions précédentes : la troisième carte a le focus, presque invisible ; la barre de filtres a défilé avec la page | §3.2, §4.3, PRG-03, PRG-05, PRG-08 |
| [`26-kbd-programme-shifttab-1366`](screenshots/26-kbd-programme-shifttab-1366.jpg) | Maj+Tab : la carte qui a le focus est à moitié cachée sous l'en-tête collé | CHR-02, §4.3, PRG-05 |
| [`27-comet-1066-1366`](screenshots/27-comet-1066-1366.jpg) | La comète « 1066 » traverse la frise | CHR-07, T06 |
| [`28-frieze-titulus-1366`](screenshots/28-frieze-titulus-1366.jpg) | Titulus « ISTI · MIRANT · STELLA » dans la frise | CHR-07, T04, T06 |
| [`30-reconstitution-bandeaux-home-390`](screenshots/30-reconstitution-bandeaux-home-390.jpg) | Reconstitution, accueil à 390 : le bandeau des cookies couvre le bouton principal ; le bandeau Pass, sous le héros, est hors champ | §4.2, ACC-02, §4.13 |
| [`30-reconstitution-bandeaux-programme-1366`](screenshots/30-reconstitution-bandeaux-programme-1366.jpg) | Reconstitution, programme à 1366 : bande Pass entre l'en-tête de page et la recherche ; fenêtre des cookies en bas à droite | §4.13, BAN-01, BAN-02 |
| [`30-reconstitution-bandeaux-programme-390`](screenshots/30-reconstitution-bandeaux-programme-390.jpg) | Reconstitution, programme à 390 : le bandeau des cookies couvre la moitié de l'écran | §4.13, BAN-02 |

---

## Annexe B — Commandes de vérification

À lancer depuis la racine du dépôt. Les comptages valent au commit `7ba81b1`.

**Périmètre.** La fonction `scope` liste les 71 fichiers `.tsx` du site public que ce backlog peut modifier. Elle exclut l'admin, la page événement, le carnet, les habillages (`components/skins`), les primitives `components/ui`, les fichiers réservés à la spec et les tests.

```bash
scope() { git ls-files 'app/*.tsx' 'components/*.tsx' | grep -v -E '^app/\[locale\]/admin/|^components/admin/|^app/\[locale\]/\(public\)/(evenement|carnet)/|^components/(event-detail|travel-book|skins|ui)/|home-travel-book|fundraising-callout|pass-patrimoine-callout|nearby-button|gallery-grid|markdown-content|\.test\.tsx$'; }
scope | wc -l
for p in font-serif italic uppercase outline-none 'ring-primary/' 'text-xs' 'ed-halo' '<Reveal' '#f59e0b'; do printf '%-14s %4s occ %3s files\n' "$p" "$(scope | xargs -d '\n' grep -o -- "$p" | wc -l)" "$(scope | xargs -d '\n' grep -l -- "$p" | wc -l)"; done
```

| Motif | Aujourd'hui | Cible | Ticket |
|---|---|---|---|
| `font-serif` | 49 occurrences, 31 fichiers | 0 | T04 |
| `italic` | 59 occurrences, 31 fichiers | les h1 seulement | T04 |
| `uppercase` | 66 occurrences, 31 fichiers | 0 | T04, T08 |
| `outline-none` | 90 occurrences, 39 fichiers | cibles en `tabIndex={-1}` et recherche de l'en-tête | T02 |
| `ring-primary/` | 73 occurrences, 36 fichiers | 0 | T02 |
| `text-xs` | 84 occurrences, 36 fichiers | plus aucun texte à lire | T04 |
| `ed-halo` | 10 occurrences, 9 fichiers | 0 | T06 |
| `<Reveal` | 11 occurrences, 1 fichier | 0 | T06 |
| `#f59e0b` | 5 occurrences, 1 fichier | 0 | T26 |

Pour lister les fichiers d'un motif : `scope | xargs -d '\n' grep -l -- MOTIF`. Pour un motif à crochets, comme `tracking-[0.14em]`, ajouter `-F` : `scope | xargs -d '\n' grep -nF -- 'tracking-[0.14em]'`.

**Ternaires de langue** (EN-01, T31) : 25 lignes aujourd'hui, aucune attendue.

```bash
grep -rnE 'locale === "en"( \?|$)|isEn( \?|$)' app components | grep -v -E '^app/\[locale\]/admin/|^app/\[locale\]/\(public\)/evenement/|pass-banner\.tsx|locale-switcher\.tsx'
```

**Flèches « → »** (EN-02, T31) : 16 lignes aujourd'hui, aucune attendue.

```bash
grep -rn '→' lib/i18n/messages app components | grep -v -E '^app/\[locale\]/admin/|^components/(admin|event-detail)/|//'
```

**Contrôles manuels :**

- au premier Tab sur `/fr`, le lien d'évitement apparaît en haut à gauche, sur fond ambre (T01) ;
- après 400 px de défilement, l'en-tête fait au plus 66 px à 1366 et 62 px à 390 (CHR-02 ; étape A2 de la spec) ;
- `e2e/design-states.spec.ts` passe avec `MIN_FONT_PX = 13` (T04) ;
- sur `/fr`, `/fr/evenements` et `/fr/contact`, à 1366×768 : un `outline` calculé de 2 px en `rgb(240, 144, 74)` sur les 30 premiers arrêts de tabulation. Seule exception, le lien du ruban, au contour crème (T02).
