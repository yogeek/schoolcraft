# SchoolCraft : étude pédagogique et choix de conception

Novembre 2026. Ce document résume ce que disent la recherche et les textes officiels sur
l'apprentissage de la lecture, de l'écriture et des nombres entre la moyenne section (MS) et le CP,
ce que font les meilleures applications, et ce que SchoolCraft en retient. Chaque choix du jeu
renvoie à une source ; les limites des études sont signalées.

## 1. Le cadre officiel (France)

- **Maternelle, programme 2025** (BO n° 41 du 31 octobre 2024, en vigueur à la rentrée 2025) :
  conscience phonologique travaillée dès la petite section, de façon plus régulière à partir de la MS ;
  enseignement progressif du geste d'écriture ; écriture cursive en grande section (GS).
  En mathématiques, l'attendu de fin de maternelle est de connaître les petits nombres jusqu'à dix,
  leur écriture chiffrée, et de savoir les **composer et décomposer**.
- **CP, programmes 2025** (même BO) : enseignement explicite et systématique des correspondances
  graphèmes-phonèmes (CGP), fluence prioritaire dès le CP, écriture cursive, tables d'addition
  connues « dans les deux sens » et objectifs de fluence en calcul mental.
- **Guide « Pour enseigner la lecture et l'écriture au CP »** (Conseil scientifique de l'Éducation
  nationale) : progression des CGP du plus simple et fréquent au plus complexe, sans faire déchiffrer
  de graphèmes non étudiés ; combinatoire (fusion) ; encodage (écrire ce qu'on entend) mené avec le
  décodage.
- **Guide « Pour enseigner les nombres, le calcul et la résolution de problèmes au CP »** (Eduscol) :
  la situation de référence est **la boîte** (des jetons cachés, on anticipe combien) pour passer du
  comptage au calcul ; décompositions, compléments à dix, doubles ; résolution de problèmes
  régulière ; méfiance envers une file numérique qui réduirait les opérations à des déplacements.

## 2. Ce que dit la recherche

### Lecture
- **Phonique explicite et systématique.** Consensus des synthèses (National Reading Panel 2000,
  guide CSEN) : enseigner les CGP explicitement, entraîner le déchiffrage. Kalulu (programme Excello,
  avec S. Dehaene) applique ce principe avec des mots 100 % déchiffrables et une progression calée
  sur les fréquences du français.
- **Conscience phonologique, des grandes unités vers les petites** : mot, syllabe, rime, puis
  phonème. La syllabe est accessible vers 3–4 ans, le phonème plus tard ; la rime est la tâche la
  plus facile en maternelle (Yopp, 1988). L'entraînement est plus efficace quand il est relié aux
  lettres.
- **GraphoGame** (version française étudiée à Aix-Marseille) : sur 921 élèves de CP en quartiers
  défavorisés, effets modestes mais réels sur la conscience phonémique, l'orthographe et la fluence
  (Scientific Studies of Reading, 2022). Une revue de 28 études trouve un effet moyen (g = 0,48)
  **seulement quand un adulte accompagne** (Reading Research Quarterly, 2020). D'où l'importance
  de l'espace parents et des activités à faire ensemble.

### Écriture : associer le geste, le son et la vue
- **Exploration haptique des lettres** (Bara, Gentaz, Colé, 2004 et 2007) : en GS, suivre la forme
  des lettres avec le doigt, en plus de les voir et de les entendre, améliore davantage le
  déchiffrage de pseudo-mots que la seule exploration visuelle. Ces travaux sont la base
  scientifique du « tracer au doigt en disant le son ».
- **Écrire à la main plutôt que taper** (Longcamp, Zerbato-Poudou, Velay, 2005) : chez les 3–5 ans,
  copier les lettres à la main donne une meilleure reconnaissance que les taper, chez les plus
  âgés du groupe. Chez des enfants pré-lecteurs, seul l'entraînement à l'écriture manuscrite
  (pas la frappe, pas le simple tracé sur pointillés) active ensuite le réseau de la lecture
  (James et Engelhardt, 2012).
- **Tablette** : un stylet ou un crayon reste supérieur au clavier ; l'écran ne remplace pas le
  papier (étude en GS, Frontiers in Psychology, 2020). Le tracé dans l'application est donc un
  **complément**, et l'espace parents rappelle d'écrire aussi sur papier.
- **Ordre d'apprentissage de la cursive** (Zerbato-Poudou et documents académiques) : familles de
  lettres par geste : les ronds (c, o, a, d, q), les coupes (i, u, t), les ponts (n, m, p), les
  boucles (e, l, b, h, k, f), les jambages (j, y, g), puis les lettres particulières (s, r, v, w,
  x, z). En MS, les capitales d'imprimerie : traits, obliques, puis ronds.

### Nombres
- **Jeux de plateau linéaires** (Siegler et Ramani, 2008, 2009) : quatre séances de 15 minutes sur
  un plateau **linéaire** numéroté de 1 à 10, en disant les nombres des cases en avançant,
  améliorent l'estimation sur la ligne numérique, le comptage, la reconnaissance et la comparaison
  des nombres chez des enfants de milieux modestes, avec des gains encore présents 9 semaines plus
  tard. Un plateau circulaire ne produit pas ces gains.
- **The Number Race** (Wilson, Dehaene et coll.) : un jeu adaptatif de comparaison de quantités
  améliore le sens du nombre en GS chez des enfants de milieux modestes.
- **Subitizing et structures** : reconnaître d'un coup d'œil les petites quantités (dés, doigts,
  cadre de dix) prépare le calcul ; le cadre de dix montre « cinq et encore ».
- **Décomposer** (guide CP, programme 2025) : « combien sont cachés ? » relie les parties au tout.

### Motivation et conception d'une application
- **Les quatre piliers** (Hirsh-Pasek et coll., 2015) : une application est éducative si l'enfant
  est **actif** (il réfléchit, pas seulement il touche), **engagé** sans distraction,
  si l'activité a **du sens**, et s'il y a **des interactions sociales**, avec un but
  d'apprentissage clair.
- **Intégration intrinsèque** (Habgood et Ainsworth, 2011) : quand le jeu *est* l'apprentissage
  (et non une récompense à côté), les enfants apprennent plus et jouent sept fois plus longtemps
  de leur plein gré.
- **Les récompenses attendues et liées à la tâche** (« fais ceci et tu auras cela ») font baisser
  la motivation intrinsèque : des enfants de maternelle à qui l'on avait promis un diplôme pour
  dessiner dessinaient ensuite moins d'eux-mêmes (Lepper, Greene et Nisbett, 1973) ; la
  méta-analyse de Deci, Koestner et Ryan (1999, 128 études) confirme l'effet pour les récompenses
  tangibles attendues, et le trouve plus fort chez les enfants. Les retours qui informent sur la
  compétence (étoiles, progrès visibles) ne l'ont pas.
- **Les détails séduisants nuisent** : les animations et décorations sans lien avec la tâche font
  baisser l'apprentissage, surtout chez les enfants (méta-analyses Rey, 2012 ; Sundararajan et
  Adesope, 2020). Les fêtes et effets viennent donc **après** la réponse, jamais pendant.
- **Féliciter l'effort et la stratégie, pas l'intelligence** (Mueller et Dweck, 1998 ;
  Gunderson et coll., 2013) : les compliments sur le processus (« tu as réessayé ») sont associés
  à plus de goût pour les défis plus tard. Résultats corrélationnels pour la seconde étude.
- **Répétition espacée** (Vlach, Sandhofer, Kornell, 2008) : dès 3 ans, la mémoire est meilleure
  quand les rencontres sont espacées dans le temps plutôt que groupées.
- **Gamification** : effet positif moyen sur l'apprentissage dans les méta-analyses récentes, mais
  surtout quand les éléments de jeu sont adaptés à l'âge ; l'effet sur la motivation intrinsèque
  est faible. Les récompenses ne doivent pas remplacer le plaisir de réussir.

## 3. Les applications de référence

| Application | Ce qu'elle fait très bien | Limite pour notre public |
|---|---|---|
| **Kalulu** (Excello, Collège de France) | Progression CGP rigoureuse, mots 100 % déchiffrables, pensée pour la GS et le CP | Lecture seulement, univers sobre |
| **Lalilo** | Lecture adaptative GS–CE1, tableau de bord enseignant, financée par le ministère pour les classes | Usage scolaire, pas familial |
| **GraphoGame** | Son ↔ lettre en boucle rapide, adaptatif, évalué en France | Répétitif, effet surtout avec un adulte |
| **Kaligo** | Écriture sur tablette au stylet, cycles 1 et 2 | Payant pour les classes, demande un stylet |
| **Khan Academy Kids** | Gratuit, sans pub, adaptatif, personnages attachants, très large | Anglais d'abord, peu aligné sur l'école française |
| **DragonBox Numbers** | Les nombres sont des personnages qu'on manipule : le jeu *est* le calcul | Pas de lecture, payant |
| **Teach Your Monster to Read** | Récit d'aventure, monstre personnalisé, île après île | Phonique anglaise |

Ce qui revient chez les meilleures : séances courtes, progression visible (une carte, un chemin),
un compagnon qui parle, des retours immédiats et bienveillants, de l'adaptation au niveau,
et pour les plus solides scientifiquement, une progression explicite.

## 4. Ce que SchoolCraft en retient

| Principe | Dans le jeu |
|---|---|
| Phonologie avant et avec les lettres | Chapitre « La prairie des sons » : compter les syllabes en tapant sur un tambour, trouver la rime, trouver le premier son, avec des images nommées par la voix |
| CGP explicites et progressives, mots déchiffrables | 31 niveaux dans l'ordre des méthodes syllabiques de CP : voyelles, consonnes qui se prolongent (m, l, r, s) puis les autres, premiers mots, lettres muettes (écrites en gris), sons à deux lettres (ou, on, an, in, oi, eu), lettres qui changent de son (c, g, s, qu, gu), autres écritures d'un son (è, ai, ei, au, eau, en, ain…), sons rares (gn, ill, ph, oin), consonnes accrochées (br, cl…), mots-outils, puis phrases et devinettes. `npm run check` refuse tout mot qui demande un son pas encore appris (`decode()` dans `reading.ts`). La voix ne lit jamais à la place de l'enfant, sauf pour l'aider après une erreur |
| Encodage avec le décodage | Niveaux « Écrire des syllabes » et « Écrire des mots » : on entend, on compose avec des lettres |
| Geste + son + vue | Nouvelle activité **Écrire** : Pixel montre le tracé, dit le nom de la lettre et un mot repère ; l'enfant trace au doigt en suivant le chemin, dans le bon sens ; la lettre réussie se construit en blocs |
| Familles de lettres | Capitales (traits, pointes, ronds), chiffres, puis cursive par familles de gestes, et enfin « sans modèle » |
| Plateau linéaire | **La course des nombres** : un plateau en ligne de 1 à 10 puis de 1 à 20 (un seul chemin qui revient sous le 10, pour que 10 et 11 restent voisins), un dé à points, on touche la case d'arrivée, la voix compte les cases ; Pixel joue aussi |
| Le nombre comme un tout fait d'unités (R. Brissiaud, méthode « Les Noums », Retz) | **Les tours-nombres** : une tour de blocs soudés porte son nombre. **Et encore un** : on devine ce que fait la tour avec un bloc de plus avant de le voir se coller (« trois, et encore un : quatre », le « + 1 répété » plutôt que le comptage-numérotage) ; **Couper la tour** : l'enfant coupe la tour en glissant le doigt en travers, comme des ciseaux (Pixel montre le geste au premier tour, avec un trait en pointillé et un doigt qui glisse), pour garder un morceau donné ; chaque morceau montre son nombre. Seuls les principes sont repris, avec nos blocs : ni personnages, ni noms, ni code couleur de la méthode |
| La boîte, les décompositions | **La grotte** : des blocs entrent dans une grotte, combien sont cachés ? ; **Faire dix** avec un cadre de dix ; **Dix et encore** pour 11 à 20 |
| Comparer, subitizing | **Le plus grand tas**, **Quel nombre est le plus grand ?**, coup d'œil sur dés et cadres de dix |
| Construire une collection, les algorithmes | **Les défis de Pixel** dans « Ma maison » : construire une tour d'un nombre donné de blocs (réaliser une collection de cardinal donné, l'autre sens du dénombrement), recopier puis continuer un motif (suites répétitives, programme de maternelle 2025) ; la tour trop haute est comptée avec l'enfant |
| Problèmes | Petits problèmes racontés (ajouter, enlever) avec images puis l'écriture « 3 + 2 » |
| Intégration intrinsèque, récompenses méritées | Les **étoiles** (le progrès) réveillent les héros, un nouvel ami toutes les 5 étoiles ; les blocs viennent avec la partie finie (1 à 3 selon les étoiles, 1 seul en rejouant un niveau déjà réussi à 3 étoiles), pas avec chaque réponse, et servent à construire la maison ; après le coffre, Pixel propose « À demain ? ». La lettre tracée devient un mur de blocs ; la course est un jeu de nombres |
| Pas de distraction pendant la tâche | Écran de jeu épuré ; effets seulement après la réponse |
| Féliciter le processus | Après une réussite au deuxième essai : « Tu as réessayé, et tu as trouvé ! » ; compliments neutres en genre |
| Répétition espacée et entrelacée | Boîtes de Leitner par élément, et une question de **révision** d'un niveau déjà réussi glissée dans chaque partie |
| Progression visible, autonomie | Une **carte** par activité (chapitres, étoiles, niveau qui brille) ; l'enfant choisit parmi les niveaux atteints |
| Séances courtes, régularité sans pression | **L'aventure du jour** : lire, écrire, compter (environ 10 minutes), un coffre à la fin. Pas de série à ne pas casser : on collectionne les coffres, on ne perd jamais rien <br>Au premier lancement, les parents choisissent une durée par séance (15 minutes proposées par défaut) : l'OMS (2019) conseille au plus une heure d'écran par jour avant 5 ans (« moins, c'est mieux »), la commission « Enfants et écrans » (2024) un usage limité, occasionnel et accompagné avant 6 ans, et le ministère de la Santé (2026) un usage exceptionnel de 3 à 6 ans, avec des contenus éducatifs et un adulte. Les parents peuvent aussi fixer une limite par jour (15 à 60 minutes). L'Académie américaine de pédiatrie a renoncé en 2026 à sa limite chiffrée (une heure par jour de 2 à 5 ans) au profit de la qualité des contenus et de l'accompagnement |
| Pilier social | Espace parents : classe de l'enfant (MS, GS, CP) pour choisir le point de départ, progrès par compétence, et des **idées d'activités à faire ensemble** liées à ce que l'enfant travaille |
| Données | Rien ne quitte l'appareil, pas de compte, pas de publicité, pas de micro |

### Ce qui nous démarque
- Un univers de blocs original où **apprendre construit quelque chose** : chaque réponse est un
  bloc, chaque lettre tracée se bâtit en blocs, chaque héros colorié se réveille.
- Les trois piliers réunis dans une seule application gratuite : lire, **écrire** et compter,
  inspirés des programmes français 2025, de la MS au CP. Ce qui manque encore : la soustraction en
  dehors des petits problèmes, les nombres au-delà de 20, la compréhension de petits textes.
- Tout est dit à voix haute : l'enfant n'a jamais besoin de savoir lire une consigne.

### Limites assumées
- La voix est enregistrée (synthèse ElevenLabs, voix de l'appareil en secours) : bonne pour les
  mots, moins sûre pour les sons isolés. On fait dire des syllabes et des mots repères plutôt que
  des phonèmes seuls.
- Pas de reconnaissance de la parole (elle enverrait la voix de l'enfant à un serveur) : quand
  Pixel demande de répéter un son, on ne vérifie pas.
- Le tracé au doigt ne remplace pas le crayon : c'est un entraînement du geste et de la forme.

## Sources

- Programmes 2025, BO n° 41 du 31 octobre 2024 (cycle 1 et cycle 2) : [education.gouv.fr](https://www.education.gouv.fr/bo/2024/Hebdo41/) ; présentation académique des programmes de maths du cycle 1 : [ac-orleans-tours.fr](https://pedagogie.ac-orleans-tours.fr/documents/pdf/presentation_programmes_maths_c1-1.pdf) ; cycle 2 : [ac-orleans-tours.fr](https://pedagogie.ac-orleans-tours.fr/documents/pdf/presentation_programmes_maths_c2_pdf.pdf)
- Guide CSEN lecture et écriture au CP, synthèse : [ac-lille.fr](https://pedagogie62maitrisedelalangue.site.ac-lille.fr/wp-content/uploads/sites/28/2021/06/Synthese-du-guide-pour-enseigner-la-lecture-et-lecriture-au-CP.pdf)
- Guide nombres, calcul et problèmes au CP : [eduscol.education.fr](https://eduscol.education.fr/media/3738/download) ; synthèse : [ac-versailles.fr](https://ien-versailles.ac-versailles.fr/wp-content/uploads/sites/354/2022/05/Le-guide-maths-CP-synthese.pdf)
- Kalulu et le programme Excello : [college-de-france.fr](https://www.college-de-france.fr/fr/actualites/programme-excello-recherche-et-education)
- GraphoGame en France : [lpc.univ-amu.fr](https://lpc.univ-amu.fr/en/graphogame.html) ; essai CP 2022 : [Scientific Studies of Reading](https://informahealthcare.com/doi/abs/10.1080/10888438.2022.2052884) ; revue de 28 études : [Reading Research Quarterly](https://zendy.io/title/10.1002/rrq.256)
- Bara, Gentaz, Colé (exploration haptique des lettres) : [HAL](https://hal.archives-ouvertes.fr/hal-00733557)
- Longcamp, Zerbato-Poudou, Velay (2005) et Seyll et Content (2022) : [Frontiers in Psychology](https://www.frontiersin.org/articles/10.3389/fpsyg.2021.726454/full)
- James et Engelhardt (2012), écriture manuscrite et réseau de la lecture : [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC3528608)
- Crayon, stylet ou clavier en GS (2020) : [Frontiers in Psychology](https://www.frontiersin.org/articles/10.3389/fpsyg.2019.03054/pdf)
- Familles de lettres cursives : [ac-lyon.fr](https://bresse.circo.ac-lyon.fr/spip/IMG/pdf/16b_Guide_lettres_cursives.pdf) ; Zerbato-Poudou : [ac-normandie.fr](https://prim27.ac-normandie.fr/IMG/pdf/z.poudou_retz.pdf)
- Siegler et Ramani, plateaux linéaires : [What Works Clearinghouse](https://ies.ed.gov/ncee/wwc/study/73725) ; version en classe (2012) : [umd.edu](https://education.umd.edu/sites/default/files/uploads/Ramani%20et%20al.%2C%202012%20%281%29.pdf)
- The Number Race : [Behavioral and Brain Functions](https://link.springer.com/content/pdf/10.1186/1744-9081-2-20.pdf)
- Hirsh-Pasek et coll. (2015), quatre piliers : [psychologicalscience.org](https://www.psychologicalscience.org/index.php/publications/educational-apps.html)
- Habgood et Ainsworth (2011), intégration intrinsèque : [shu.ac.uk](https://shura.shu.ac.uk/3556/)
- Détails séduisants : [Learning Scientists](https://www.learningscientists.org/blog/2019/6/20-1)
- Gunderson et coll. (2013), compliments sur le processus : [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC3655123)
- Vlach, Sandhofer, Kornell (2008), espacement chez les jeunes enfants : [ucla.edu](https://babytalk.psych.ucla.edu/wp-content/uploads/sites/271/2021/03/Vlach_Sandhofer_Kornell_2008.pdf)
- Méta-analyse gamification (2023) : [Frontiers in Psychology](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2023.1253549/pdf)
- Phonologie, des grandes aux petites unités : [Scientific Reports](https://hal.archives-ouvertes.fr/hal-03079694/file/s41598-020-79240-y.pdf)
- Temps d'écran : OMS (2019), [who.int](https://www.who.int/news/item/24-04-2019-to-grow-up-healthy-children-need-to-sit-less-and-play-more) ; commission « Enfants et écrans » (2024), [info.gouv.fr](https://www.info.gouv.fr/actualite/pas-decran-avant-trois-ans) ; ministère de la Santé (2026), [solidarites.gouv.fr](https://solidarites.gouv.fr/enfants-et-ecrans-des-risques-sanitaires-reels-un-accompagnement-necessaire) ; Académie américaine de pédiatrie (2026), [healthychildren.org](https://www.healthychildren.org/English/news/Pages/creating-a-child-friendly-digital-world-AAP-releases-new-media-recommendations.aspx)
