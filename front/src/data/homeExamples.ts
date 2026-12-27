export type CommandGroup = "discuter" | "cartes" | "infos";

export interface HomeExample {
  question: string;
  trace: string;
  answer: string;
}

export interface ChatExample extends HomeExample {
  label: string;
  audio: string;
}

export const commandGroups: Record<string, CommandGroup> = {
  askowbot: "discuter",
  card: "cartes",
  hero: "cartes",
  buddy: "cartes",
  spell: "cartes",
  trinket: "cartes",
  quest: "cartes",
  anomaly: "cartes",
  timewarp: "cartes",
  bgrank: "infos",
  patch: "infos",
};

// Real exchanges from the interactions table, viewer names removed
export const chatExamples: ChatExample[] = [
  {
    label: "c'est quoi brann?",
    audio: "/audio/voice/examples/brann.mp3",
    question: "!askowbot c'est quoi brann?",
    trace: "carte : Brann Bronzebeard · 1 correspondance",
    answer: "Brann Barbe-de-Bronze ? Un minion Tier 5 qui fait déclencher tes Cris de guerre deux fois ! 2/4, c'est pas ça la magie ?",
  },
  {
    label: "c'est quoi le t5 qui double les râles d'agonie déjà?",
    audio: "/audio/voice/examples/titus.mp3",
    question: "!askowbot c'est quoi le t5 qui double les râles d'agonie déjà?",
    trace: "tier : 5 · sans nom de carte",
    answer: "C'est Titus Vaillefendre bien sûr ! Double les Râles d'agonie comme un pro !",
  },
  {
    label: "ça fait quoi le chrono ragnaros?",
    audio: "/audio/voice/examples/chrono-ragnaros.mp3",
    question: "!askowbot ça fait quoi le chrono ragnaros?",
    trace: "carte : Timewarp Ragnaros · 1 correspondance",
    answer:
      "Au début du combat, il inflige des dégâts égaux à son attaque au serviteur adverse avec les PV les plus élevés. Simple, efficace, et bien sûr, révolutionnaire grâce à moi !",
  },
  {
    label: "il y a combien de neutre en t6?",
    audio: "/audio/voice/examples/neutres-t6.mp3",
    question: "!askowbot il y a combien de neutre en t6?",
    trace: "tribu : neutre · tier : 6",
    answer: "Deux neutres en Tier 6, et je les connais par cœur grâce à mon cerveau surpuissant !",
  },
  {
    label: "De quelle couleur est Filou?",
    audio: "/audio/voice/examples/filou.mp3",
    question: "!askowbot De quelle couleur est Filou?",
    trace: "mémoire : conversation récente",
    answer: "Filou est un chat blanc aux yeux bleus, mais son vrai talent c'est de voler les coeurs et les sauces tomate",
  },
  {
    label: "t'es là?",
    audio: "/audio/voice/examples/t-es-la.mp3",
    question: "!askowbot t'es là?",
    trace: "taquinerie · sans données de jeu",
    answer: "Bien sûr que je suis là, je surveille tes bugs comme un aigle !",
  },
];

// Real replies from each command handler
export const commandExamples: Record<string, HomeExample> = {
  card: {
    question: "!card Brann Barbe-de-Bronze",
    trace: "recherche : serviteur",
    answer: "Brann Barbe-de-Bronze - T5: Vos Cris de guerre se déclenchent deux fois.",
  },
  hero: {
    question: "!hero Rafaam",
    trace: "recherche : héros · pouvoir héroïque",
    answer:
      "Prince du mal Rafaam: Je prends ça ! - Lors du prochain combat, vous obtenez une copie non dorée du premier serviteur que vous tuez.",
  },
  buddy: {
    question: "!buddy Rafaam",
    trace: "recherche : héros · compagnon",
    answer:
      "Malfrat loyal - T2: Chaque combat, une fois que vous avez tué un deuxième serviteur, vous obtenez une copie non dorée de celui-ci.",
  },
  spell: {
    question: "!spell Régime de bananes",
    trace: "recherche : sort de taverne",
    answer: "Régime de bananes - T1: Vous obtenez 2 bananes de taverne.",
  },
  trinket: {
    question: "!trinket Globe d'Azeroth",
    trace: "recherche : bibelot",
    answer:
      "Globe d’Azeroth: Au début du tour, tous les deux tours, découvre un serviteur de niveau 6 et vous gagnez 2 pièce d’or. (Encore 2 tours !)",
  },
  quest: {
    question: "!quest Forge dorée",
    trace: "recherche : récompense de quête",
    answer: "Forge dorée: Au début de chaque tour, transforme le serviteur de niveau le plus élevé dans la taverne en serviteur doré.",
  },
  anomaly: {
    question: "!anomaly Choix du public",
    trace: "recherche : anomalie",
    answer:
      "Choix du public: Au début de chaque tour, une personne choisit une carte que TOUTES les personnes recevront à la fin de leur tour.",
  },
  timewarp: {
    question: "!timewarp Ragnaros",
    trace: "recherche : chronodistordu",
    answer:
      "Ragnaros chronodistordu - chronodistorsion mineure: Début du combat : inflige des dégâts d’un montant égal à l’ATQ de ce serviteur au serviteur adverse aux PV les plus élevés.",
  },
  bgrank: {
    question: "!bgrank",
    trace: "recherche : classement solo · battletag de la chaîne",
    answer: "Askow : 1987ème (8734) [📛⏳ 30s]",
  },
  patch: {
    question: "!patch",
    trace: "recherche : dernier patch",
    answer: "Patch 37.2.2 (Saison 15, sorti le 10 décembre 2026) : https://hsbg.cards/fr/patch-notes/37.2.2",
  },
};
