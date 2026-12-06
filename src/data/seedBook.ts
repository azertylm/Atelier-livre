import type { BookProject } from '../types/book';

export const SEED_COVER_WATERCOLOR = '/src/assets/images/cover_aube_aquarelle_1796551256327.jpg';
export const SEED_COVER_ENGRAVING = '/src/assets/images/cover_aube_gravure_1796551260106.jpg';
export const SEED_BACK_COVER = '/src/assets/images/cover_aube_dos_1796551258946.jpg';

export const COVER_STYLE_PRESETS = [
  {
    id: 'aquarelle',
    label: 'Aquarelle poétique',
    description: 'Lavis délicat sur papier coton, lumière douce et atmosphère sensible.',
    prompt:
      'Delicate translucent watercolor painting on textured cotton paper, subtle atmospheric mist, refined poetic light, understated French literary publishing aesthetic (Actes Sud / Gallimard sensibility)',
  },
  {
    id: 'photo',
    label: 'Photographie réaliste',
    description: 'Argentique 35 mm, grain subtil et lumière naturelle cinématographique.',
    prompt:
      'Editorial fine-art 35mm analog film photograph, natural golden-hour window light, rich organic textures, quiet atmospheric depth, timeless French photographic book cover',
  },
  {
    id: 'illustration',
    label: 'Illustration narrative détaillée',
    description: 'Scène riche en petits détails symboliques, gouache mate et chaleur artisanale.',
    prompt:
      'Richly detailed narrative matte gouache editorial illustration, intimate storytelling details and subtle recurring objects, warm muted archival pigments, handcrafted European book art',
  },
  {
    id: 'ligne-claire',
    label: 'Ligne claire & gravure',
    description: 'Trait net et élégant, aplats feutrés, esprit carnet de voyage et édition indépendante.',
    prompt:
      'Refined French ligne claire and fine editorial woodcut illustration, crisp ink linework, muted slate blue, warm ochre and archival cream flat tones, timeless literary monograph cover',
  },
] as const;

export const MOOD_SUGGESTIONS = [
  'Émouvant et lumineux',
  'Poétique et contemplatif',
  'Rassurant et chaleureux',
  'Plein de surprises douces',
  'Intime et sincère',
  'Aventure humaine vibrante',
];

export const GENRE_OPTIONS = [
  'Roman sensible',
  'Récit de vie',
  'Essai narratif',
  'Manifeste poétique',
  'Conte contemporain',
  'Recueil de fragments',
];

export interface AlphabetteAppEntry {
  id: string;
  name: string;
  description: string;
  url: string;
  isNew?: boolean;
}

export const ALPHABETTE_APPS: AlphabetteAppEntry[] = [
  {
    id: 'atelier-livre',
    name: 'Atelier Livre',
    description: 'Concevoir, écrire, illustrer et exporter un livre complet en EPUB 3.',
    url: 'https://alphabette.fr',
    isNew: true,
  },
  {
    id: 'info-perso',
    name: 'Info Perso',
    description: 'Coffre-fort local clair pour vos repères et documents essentiels.',
    url: 'https://alphabette.fr',
  },
  {
    id: 'carnet-souvenirs',
    name: 'Carnet Souvenirs',
    description: 'Raconter et transmettre vos histoires familiales à la voix.',
    url: 'https://alphabette.fr',
    isNew: true,
  },
  {
    id: 'lettre-claire',
    name: 'Lettre Claire',
    description: 'Rédiger sereinement vos courriers et démarches du quotidien.',
    url: 'https://alphabette.fr',
  },
  {
    id: 'lecteur-calme',
    name: 'Lecteur Calme',
    description: 'Lire vos articles et livres sans distraction ni publicité.',
    url: 'https://alphabette.fr',
    isNew: true,
  },
  {
    id: 'atelier-voix',
    name: 'Atelier Voix',
    description: 'Dicter vos idées au fil de la pensée et les mettre en forme.',
    url: 'https://alphabette.fr',
  },
];

export function createSeedBookProject(): BookProject {
  const now = new Date().toISOString();
  return {
    id: 'seed-veilleurs-aube',
    createdAt: now,
    updatedAt: now,
    currentStep: 1,
    title: "Les Veilleurs de l'Aube",
    subtitle: 'Chroniques du phare sans horloge',
    authorName: 'Camille Laurent',
    genre: 'Roman sensible',
    rawIdea:
      "Sur une presqu'île bretonne balayée par les brumes, un vieil horloger silencieux répare des montres arrêtées que les habitants lui confient sans jamais expliquer pourquoi. Chaque matin, un renard roux l'attend près d'une lanterne en laiton sur le sentier du phare éteint, où une jeune cartographe vient relever la courbe des marées.",
    coreMessage:
      "Ce que l'on croit cassé ou oublié attend souvent simplement quelqu'un qui prenne le temps d'écouter son battement discret.",
    values: 'Attention aux détails, transmission entre générations, lenteur choisie, hospitalité silencieuse',
    audience: 'Lecteurs amoureux de romans atmosphériques, sensibles et lumineux',
    mood: 'Émouvant, poétique, rassurant et plein de surprises douces',
    narrativeThreads: [
      'La lanterne en laiton dont la vitre fêlée projette un croissant doré sur chaque seuil.',
      'Le carnet de marées rempli de marges annotées par trois mains différentes.',
      'Un renard roux curieux qui dépose chaque semaine un petit objet perdu devant l’atelier.',
    ],
    titleSuggestions: [
      {
        id: 'sug-1',
        title: "Les Veilleurs de l'Aube",
        subtitle: 'Chroniques du phare sans horloge',
        angle: 'Poétique et lumineux, ancré dans le paysage maritime et le temps suspendu.',
      },
      {
        id: 'sug-2',
        title: "L'Atelier des Heures Douces",
        subtitle: 'Là où les montres reprennent souffle',
        angle: 'Intime et artisanal, centré sur le geste patient de l’horloger.',
      },
      {
        id: 'sug-3',
        title: 'Ce que sait la lanterne',
        subtitle: 'Récit d’une presqu’île et de ses passagers',
        angle: 'Mystérieux et chaleureux, autour de l’objet fil rouge qui relie les personnages.',
      },
    ],
    chapters: [
      {
        id: 'ch-1',
        title: 'La montre arrêtée à six heures dix',
        summary:
          "Dans l'atelier qui sent l'huile fine et le sel marin, Henri reçoit un gousset muet déposé sans mot sur son comptoir, tandis que le renard observe derrière la vitre embuée.",
        threadEcho: 'Première apparition de la lanterne en laiton et du carnet aux pages salées.',
        shortDraft:
          "À Kervan, la pluie arrive toujours avant le courrier. Henri ouvre ses volets de bois bleu alors que la mer hésite encore entre l'ardoise et l'argent. Sur l'établi, entre deux loupes et une boîte de ressorts minuscules, quelqu'un a glissé sous la porte une montre de gousset enveloppée dans un mouchoir de lin.\n\nLes aiguilles sont figées à six heures dix. Pas une rayure sur le cadran, seulement un grain de sable fin coincé contre la couronne. Henri sourit sans savoir pourquoi : il reconnaît ce sable blond que l'on ne trouve qu'au pied du vieux phare, là où personne ne descend plus depuis l'hiver dernier.\n\nDehors, au ras du muret humide, deux oreilles rousses frémissent. Le renard s'assoit proprement à côté de la lanterne en laiton qu'Henri oublie toujours sur la marche. Ils ne se parlent pas ; ils se tiennent simplement compagnie pendant que l'eau chauffe sur le poêle.",
        shortDraftValidated: true,
        literaryText:
          "À Kervan, la pluie arrivait toujours avant le facteur, comme si le ciel tenait à rincer les nouvelles avant qu'on ne les lise. Henri poussa les volets de bois délavé à l'instant précis où la ligne d'horizon se découpait d'un fil abricot. Dans son atelier étroit, l'air gardait l'odeur rassurante de l'huile de lin, du laiton tiède et du café trop fort qu'il faisait passer dans une cafetière émaillée.\n\nSur le tapis de feutre vert, juste sous la fente de la boîte aux lettres, reposait un petit paquet noué d'un fil de chanvre. Henri posa sa tasse, ajusta sa loupe frontale et défit le nœud avec la délicatesse qu'il réservait aux oiseaux blessés. Un mouchoir de lin s'ouvrit sur une montre de gousset en argent mat.\n\nLes aiguilles étaient arrêtées à six heures dix.\n\nIl approcha le boîtier de son oreille, par habitude plus que par espoir. Aucun tic-tac, seulement le souffle lointain des vagues qui remontaient la cale. En ouvrant le fond gravé d'une fine rose des vents, il aperçut un grain de sable blond logé entre deux rouages. Ce n'était pas le gravier gris du port ; c'était le sable clair de la crique du phare, celui qui crisse sous les bottes quand la marée se retire loin.\n\n— Tiens donc, murmura Henri.\n\nUn léger grattement contre le bas de la porte le fit lever les yeux. À travers la vitre encore perlée de bruine, un renard roux l'observait, assis droit comme un visiteur patient. Juste devant ses pattes humides brillait la vieille lanterne en laiton qu'Henri avait posée sur le seuil la veille au soir. La vitre légèrement fêlée accrochait la première lumière du jour et dessinait sur les pavés un mince croissant doré.\n\nHenri entrouvrit le battant. L'animal ne recula pas ; il pencha la tête, posa doucement un bouton de nacre contre le pied de la lanterne, puis trottina vers le sentier côtier qui montait vers la falaise.\n\n— On dirait que quelqu'un nous attend là-haut, souffla l'horloger en glissant la montre dans sa poche de laine.\n\nDans la rue encore endormie, une silhouette en ciré jaune venait tout juste d'apparaître au coin du quai, un grand carnet toilé serré contre sa poitrine. Elle s'arrêta devant la vitrine d'Henri, hésita une seconde devant le croissant de lumière sur le trottoir, puis poussa la porte dont la clochette n'avait pas tinté depuis trois jours.",
        literaryValidated: true,
        sealedInPact: false,
      },
      {
        id: 'ch-2',
        title: 'La cartographe des marées basses',
        summary:
          'Solène entre dans l’atelier pour faire recoller la charnière de sa boussole. Elle cherche l’auteur mystérieux des notes tracées à l’encre bleue dans le carnet du phare.',
        threadEcho: 'Le carnet de marées révèle une écriture que Henri croit reconnaître.',
        shortDraft:
          "Solène porte toujours des bottes trop grandes et un carnet couvert de taches d'embruns. Elle est venue à Kervan relever les anciens repères de marée que les cartes numériques ne mentionnent plus. Dans l'atelier d'Henri, elle déplie une feuille jaunie où des phrases brèves accompagnent chaque coefficient.\n\n« Marée calme, lanterne haute, ne rien presser. » Henri s'immobilise en voyant les boucles serrées des majuscules. Il n'explique rien à Solène ; il lui tend simplement une tasse fumante et lui propose de monter ensemble vers la falaise avant que le brouillard ne redescende.",
        shortDraftValidated: true,
        literaryText:
          "La clochette rendit un son clair, un peu surpris d'être réveillé si tôt. Solène referma la porte derrière elle en secouant la pluie de ses manches. Elle avait les joues rosies par le vent du large et cette manière directe de regarder les objets, comme si chacun renfermait une carte secrète.\n\n— Bonjour, dit-elle en posant sur le comptoir une boussole de marine dont le couvercle pendait de travers. On m'a dit au port que vous saviez convaincre les vieilles mécaniques de ne pas renoncer.\n\nHenri sourit dans sa barbe grise. Il prit la boussole dans sa paume large et fit pivoter la charnière du bout du pouce.\n\n— Une vis fatiguée, rien de grave. Elle a encore trente ans devant elle.\n\n— Tant mieux. Je relève les anciens repères de marée entre la pointe et le phare. Les cartes récentes ont effacé les petits passages à pied sec.\n\nElle ouvrit son grand carnet toilé pour lui montrer un croquis à l'encre sépia. Une feuille volante s'en échappa et vint se poser contre la loupe d'Henri. En la ramassant, l'horloger sentit son cœur manquer un battement. En haut de la page, une écriture fine à l'encre bleu-nuit indiquait les hauteurs d'eau d'octobre 1984, suivies d'une note discrète dans la marge : « Six heures dix. Le phare répond toujours à qui sait regarder sans montre. »\n\n— Vous l'avez trouvée où, celle-ci ? demanda-t-il tout bas.\n\n— Glissée sous une pierre plate, dans l'escalier du phare, répondit Solène en observant son visage. Vous connaissez cette écriture ?\n\nHenri reposa la feuille avec soin, comme on referme un piano après un accord. Il regarda par la fenêtre : sur la crête, la tour de granit perçait la brume pâle.\n\n— Prenez un café, Solène. Et si vos bottes ne craignent pas l'herbe mouillée, nous irons voir si le renard nous a laissé un autre indice avant midi.",
        literaryValidated: true,
        sealedInPact: false,
      },
      {
        id: 'ch-3',
        title: 'Le sentier de la lanterne',
        summary:
          "Sur la falaise, Henri et Solène suivent les pas du renard jusqu'à une alcôve oubliée dans le soubassement du phare, où dorment des lettres jamais postées.",
        threadEcho: 'Le bouton de nacre trouve sa jumelle sur une vieille vareuse pliée.',
        shortDraft:
          "Le chemin qui mène au phare sent l'ajonc humide et la terre froide. Henri marche lentement, la lanterne éteinte à la main, tandis que Solène note les courbes du vent dans son carnet. Au pied de la tour, le renard disparaît derrière un muret de pierres sèches.\n\nDans le renfoncement abrité du vent, ils découvrent une boîte en fer-blanc peinte en bleu marine, entourée de coquillages blancs alignés avec soin.",
        shortDraftValidated: false,
        literaryText: '',
        literaryValidated: false,
        sealedInPact: false,
      },
      {
        id: 'ch-4',
        title: 'Ce qui reprend battement',
        summary:
          "De retour à l'atelier au crépuscule, la montre de gousset se remet à battre au moment même où la lumière du phare s'allume brièvement pour saluer le village.",
        threadEcho: 'Tous les fils rouges se nouent dans une surprise douce et silencieuse.',
        shortDraft:
          "Le soir tombe vite sur Kervan. Autour de la table éclairée par la lanterne en laiton, Henri nettoie le dernier rubis du mécanisme. Quand le balancier repart d'un coup sec, Solène sourit : dehors, le village entier lève les yeux vers la pointe où une petite flamme dorée veille à nouveau sur la mer.",
        shortDraftValidated: false,
        literaryText: '',
        literaryValidated: false,
        sealedInPact: false,
      },
    ],
    activeChapterIndex: 0,
    artisticPactMode: false,
    covers: [
      {
        id: 'cov-seed-1',
        styleLabel: 'Aquarelle poétique',
        promptNote: 'Phare breton dans la brume de l’aube, renard roux et lanterne en laiton.',
        imageUrl: SEED_COVER_WATERCOLOR,
        createdAt: now,
        role: 'primary',
        showSubtitle: true,
        typographyTheme: 'dark',
      },
      {
        id: 'cov-seed-2',
        styleLabel: 'Ligne claire & gravure',
        promptNote: 'Fenêtre de l’atelier d’horlogerie ouverte sur le port et le faisceau du phare.',
        imageUrl: SEED_COVER_ENGRAVING,
        createdAt: now,
        role: 'secondary',
        showSubtitle: false,
        typographyTheme: 'dark',
      },
    ],
    backCover: {
      blurbText:
        "À Kervan, la pluie arrive toujours avant le courrier. Dans son étroit atelier qui sent l'huile fine et le sel marin, Henri répare les montres arrêtées qu'on lui glisse sous la porte sans un mot.\n\nUn matin d'automne, une montre de gousset figée à six heures dix, un renard roux assis près d'une lanterne en laiton et l'arrivée d'une jeune cartographe aux carnets tachés d'embruns viennent troubler la quiétude du port.\n\nPorté par une langue lumineuse et attentive aux gestes minuscules, Les Veilleurs de l'Aube invite à ralentir le pas, à écouter ce qui bat encore sous le silence et à redécouvrir la chaleur discrète des rencontres qui transforment une vie.",
      authorBio:
        "Camille Laurent écrit des récits ancrés dans les paysages maritimes et les métiers de la main. Amoureuse des carnets de terrain et des lumières du petit matin, elle signe avec Les Veilleurs de l'Aube un roman d'une grande délicatesse.",
      publisherName: 'Éditions Alphabette',
      isbnPlaceholder: '978-2-958412-07-4',
      priceTtc: '18,50 € TTC',
      imageUrl: SEED_BACK_COVER,
      overlayStyle: 'dark',
    },
    matter: {
      showSubtitleOnTitlePage: true,
      epigraph: 'Il y a toujours une heure exacte pour ce qui prend le temps de naître.',
      epigraphAuthor: 'Carnet de Kervan',
      publicationDate: 'Automne 2026',
      dedication: 'À celles et ceux qui laissent une lumière allumée près de la fenêtre.',
      legalNotice:
        "© 2026 Camille Laurent. Tous droits de reproduction, d'adaptation et de traduction réservés pour tous pays. Ouvrage composé avec Atelier Livre (écosystème Alphabette).",
      finalWord:
        "Merci d'avoir pris le temps d'habiter cette presqu'île quelques heures. Si une lanterne s'allume un soir près de chez vous, écoutez bien : le temps n'est jamais vraiment perdu.",
      includeShortDraftAppendix: true,
    },
    dossier: {
      coverLetter:
        "Madame, Monsieur,\n\nJ'ai le plaisir de soumettre à votre comité de lecture le manuscrit de mon roman « Les Veilleurs de l'Aube », un récit sensible et lumineux ancré sur une presqu'île bretonne.\n\nÀ travers la rencontre d'un vieil horloger, d'une jeune cartographe des marées et d'un renard familier, ce livre explore l'attention portée aux autres, la transmission discrète et la beauté des gestes patients, sans jamais recourir au discours moralisateur.\n\nJe reste à votre entière disposition pour vous transmettre tout élément complémentaire et vous remercie chaleureusement pour le temps accordé à cette lecture.\n\nBien cordialement,\nCamille Laurent",
      intentionNote:
        "Les Veilleurs de l'Aube est né du désir d'offrir aux lecteurs un refuge littéraire à la fois incarné et plein de petites surprises narratives. Construit autour d'objets symboliques qui se répondent de chapitre en chapitre (une lanterne fêlée, un carnet de marées, une montre figée), l'ouvrage privilégie l'émotion vécue, la justesse des dialogues et la musicalité des paysages.",
      authorEmail: 'camille.laurent@exemple.fr',
      authorPhone: '06 12 34 56 78',
      authorCity: 'Quimper, Bretagne',
      authorWebsite: 'https://alphabette.fr',
    },
  };
}

export function createBlankBookProject(): BookProject {
  const now = new Date().toISOString();
  const id = `livre-${Date.now()}`;
  return {
    id,
    createdAt: now,
    updatedAt: now,
    currentStep: 1,
    title: '',
    subtitle: '',
    authorName: '',
    genre: 'Roman sensible',
    rawIdea: '',
    coreMessage: '',
    values: '',
    audience: '',
    mood: 'Émouvant et lumineux',
    narrativeThreads: [],
    titleSuggestions: [],
    chapters: [
      {
        id: `${id}-ch-1`,
        title: 'Chapitre 1 — Ouverture',
        summary: '',
        threadEcho: '',
        shortDraft: '',
        shortDraftValidated: false,
        literaryText: '',
        literaryValidated: false,
        sealedInPact: false,
      },
    ],
    activeChapterIndex: 0,
    artisticPactMode: false,
    covers: [],
    backCover: {
      blurbText: '',
      authorBio: '',
      publisherName: 'Éditions Indépendantes',
      isbnPlaceholder: '978-2-000000-00-0',
      priceTtc: '18,00 € TTC',
      imageUrl: '',
      overlayStyle: 'dark',
    },
    matter: {
      showSubtitleOnTitlePage: true,
      epigraph: '',
      epigraphAuthor: '',
      publicationDate: String(new Date().getFullYear()),
      dedication: '',
      legalNotice: `© ${new Date().getFullYear()} — Tous droits réservés. Ouvrage conçu avec Atelier Livre.`,
      finalWord: '',
      includeShortDraftAppendix: true,
    },
    dossier: {
      coverLetter: '',
      intentionNote: '',
      authorEmail: '',
      authorPhone: '',
      authorCity: '',
      authorWebsite: '',
    },
  };
}
