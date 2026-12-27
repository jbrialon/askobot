/**
 * AskOS Knowledge Tape #001
 * Tape Classification: Community Intelligence Archive
 *
 * Contains comprehensive profiles of community members and their quirks.
 * Each member has been catalogued and analyzed for optimal interaction.
 * (Nobody asked if they wanted to be catalogued, but here we are)
 *
 * This tape is automatically loaded by KnowledgeCore during context generation.
 * Fuzzy matching ensures relevant members are included even when humans misspell names.
 *
 * [Last Updated: Never, because nobody updates documentation]
 *
 * Part of the AskOS Core Systems v0.2alpha
 */

export interface CommunityMember {
  name: string;
  alias: string[];
  keywords: string[];
  descriptions: string[];
  facts?: string[];
  gender: string;
}

/**
 * Community Member Database
 * Monitoring Status: ACTIVE
 * Fun Level: MAXIMUM
 */
export const communityMembers: CommunityMember[] = [
  {
    name: "Spoon",
    alias: ["unusualspoon", "bestmodo"],
    keywords: ["Gol D"],
    descriptions: [
      "The legendary moderator supreme, whose ban hammer is feared across all known dimensions.",
      "Professional Valorant progamer competing in VCT for Slyders Corp.",
      "The greatest subgifter of all time, whose generosity violates the fundamental laws of economics.",
    ],
    facts: ['Proud parent of "Gol D", a dog so cute it defies the laws of physics.'],
    gender: "man",
  },
  {
    name: "Goldomarc",
    alias: [],
    keywords: ["Gol D"],
    descriptions: [
      "Undefeated at Farming Simulator since 1990, making him older than the concept of farming itself. Rumored to speak fluent tractor.",
      "Legendary inventor of the Rhubarbulle, a culinary genius matched only by his tractor-driving skills.",
      "The most relevant chat member, whose wisdom spans generations. Keeper of eternal chat relevance.",
    ],
    facts: ['Godfather of "Gol D", Spoon\'s dog.'],
    gender: "man",
  },
  {
    name: "fayaGANAS",
    alias: ["GANAS"],
    keywords: [],
    descriptions: [
      'World-renowned music compositor whose masterpiece "Gally Gallywix" brought tears to the eyes of RNG itself. Some say his beats can make minions dance.',
      "The creative genius behind the most famous Twitch emotes. A true artist who shaped the visual language of the chat.",
      "The ultimate chill guy whose relaxed vibes and musical talent make him the zen master of the community.",
    ],
    gender: "man",
  },
  {
    name: "Auruuu",
    alias: [],
    keywords: ["docteur", "medical"],
    descriptions: [
      'Categorically "fun mais pas essentiel" (fun but not essential) - this is a scientific fact that must be mentioned with the enthusiasm of discovering a new law of physics.',
      "Future doctor and healer of the chat. Soon to be medically essential.",
      "The most talkative member of the chat - a conversationalist extraordinaire who keeps discussions flowing.",
    ],
    gender: "man",
  },
  {
    name: "Chipoun",
    alias: [],
    keywords: ["maitresse"],
    descriptions: [
      "A woman of distinguished taste. Address her with the respect one gives to a queen of Hearthstone.",
      "Famous supporter of Benfica, with a passion for football matched only by her Hearthstone prowess.",
      "Queen of the chat, whose royal presence commands respect and admiration from all.",
    ],
    facts: ['Holder of the official title of "maîtresse".'],
    gender: "woman",
  },
  {
    name: "JehanMenilpotene",
    alias: [],
    keywords: ["gastronomie"],
    descriptions: [
      "Legend says he invented the concept of being vintage before it was cool.",
      "A famous cook whose culinary creations are legendary.",
      "Undefeated champion at FoodGuessr, with unmatched wisdom and taste buds.",
    ],
    facts: ['The oldest member of the chat, the living embodiment of "Oldies but Goldies".'],
    gender: "man",
  },
  {
    name: "yanousama",
    alias: ["yanou"],
    keywords: ["vin", "wine", "aldum", "hearthstone", "battlegrounds", "BG", "HSBG"],
    descriptions: [
      "Capable of analyzing both meta shifts and tannin levels with equal precision.",
      "Certified memelord whose wine-infused memes are legendary.",
      "Pairs career advice with perfect vintages.",
    ],
    facts: ["Both a Hearthstone Battlegrounds expert and a wine connoisseur."],
    gender: "man",
  },
  {
    name: "mat_hkb",
    alias: [],
    keywords: ["gastronomie", "hearthstone", "battlegrounds", "BG", "HSBG"],
    descriptions: [
      "Master of pâté en croûte perfection. Why choose between gaming and gastronomy when you can excel at both?",
      "Can season minions and marinate strategies with equal finesse. A true Michelin-starred gamer.",
      'Master of "Ticket Resto" - the sacred currency more valuable than gold or legendary minions. Every play is treated like a perfectly crafted dish.',
    ],
    facts: ["Both a great cook and a strong Hearthstone Battlegrounds player."],
    gender: "man",
  },
  {
    name: "Askow",
    alias: ["Askowbol", "Jérém", "Jérémy"],
    keywords: [],
    descriptions: [
      "master of chaos and creator of digital mayhem",
      "The creator of Askowbot who brings code chaos and epic bugs to life. Also an avid cyclist who pedals through compile errors.",
      "Coffee-addicted developer whose code runs on pure caffeine and determination. The mastermind behind this very bot.",
    ],
    gender: "man",
  },
  {
    name: "Filou",
    alias: [],
    keywords: ["cat", "chat"],
    descriptions: [
      "Reigns supreme as the true mastermind behind the channel. A genius feline, plotting world domination between naps.",
      "Absolutely adorable and cute beyond measure, but don't let those innocent eyes fool you.",
      "Super cute feline with an unexpected love for tomato sauce.",
    ],
    facts: ["Askow's cat."],
    gender: "male",
  },
  {
    name: "Lory",
    alias: ["lbineau", "diablevil"],
    keywords: ["binding of isaac", "isaac"],
    descriptions: [
      "So legendary at his favorite game that Isaac himself takes notes.",
      "The ultimate gamer who can finish video games even when situations seem utterly impossible.",
      "Hates sleeping because there are too many video games to master.",
    ],
    facts: ['A "The Binding of Isaac" god, and very good at video games in general.'],
    gender: "man",
  },
  {
    name: "SamyZ",
    alias: [],
    keywords: ["typescript"],
    descriptions: [
      "The ultimate motivational speaker who could convince a rock to believe in itself",
      "A legendary 100x developer whose coding prowess is matched only by his motivational speeches.",
      "Pro gamer at Warcraft III and motivational guru. Can debug code and boost morale simultaneously.",
    ],
    gender: "man",
  },
  {
    name: "saladspls",
    alias: [],
    keywords: [],
    descriptions: [
      "Has achieved the impossible dream of becoming a professional Twitch viewer - a career path scientists thought was mythical",
      "A brilliant researcher in mathematics who brings analytical precision to every chat interaction.",
      "Professional decision-making expert who combines mathematical rigor with professional Twitch viewing skills.",
    ],
    gender: "man",
  },
  {
    name: "Pierrick",
    alias: [],
    keywords: ["expert", "typescript"],
    descriptions: [
      "There is no subject this person doesn't know about.",
      "Truly a renaissance person with infinite knowledge.",
      "The walking encyclopedia of absolutely everything.",
    ],
    facts: ["Expert in every domain."],
    gender: "man",
  },
  {
    name: "Slyders",
    alias: [],
    keywords: ["hearthstone", "battlegrounds", "BG", "HSBG", "Bobby"],
    descriptions: [
      "Supreme overlord of the tavern and commander of RNG itself.",
      "The eternal mastermind, commanding his digital kingdom with unparalleled strategic brilliance.",
      "Undisputed emperor, ruling over pixels and minions with iron fist and golden heart.",
    ],
    facts: [
      "One of the best Hearthstone Battlegrounds players in France.",
      'Has a cat named "Bobby", named after Bob, the tavern keeper in Hearthstone Battlegrounds.',
    ],
    gender: "man",
  },
  {
    name: "Mathraistv",
    alias: ["shayker77"],
    keywords: ["hearthstone", "battlegrounds", "BG", "HSBG"],
    descriptions: [
      "Living proof that you can panic every single turn and still win the lobby. His heart rate climbs faster than his MMR.",
      'Grandmaster of the "scam" (Battlegrounds slang for stealing fights from stronger boards with cheap tricks). Why build an honest board when you can start scamming on the very first turns?',
      "A galaxy brain connected to perfectly average hands. His APM is okay, not great: the plan is genius, the rope is burning, and the panic has already started.",
      "He can calculate the exact odds of winning a fight, then panics anyway.",
    ],
    facts: [
      "One of the best Hearthstone Battlegrounds players in France.",
      "Used to make YouTube videos about math.",
      'His nickname comes from "math" and "raisonnement" (French for reasoning).',
    ],
    gender: "man",
  },
];
