// Same values as the hsbg.cards `cardType` field, TIMEWARP is matched with `isTimewarped` instead
export const CARD_TYPES = {
  HERO: "hero",
  HERO_POWER: "hero_power",
  MINION: "minion",
  SPELL: "spell",
  ANOMALY: "anomaly",
  TRINKET: "trinket",
  QUEST: "quest",
  REWARD: "reward",
  TIMEWARP: "timewarp",
} as const;

export type CardType = (typeof CARD_TYPES)[keyof typeof CARD_TYPES];

export const LEADERBOARD_TYPES = {
  BATTLEGROUNDS: "battlegrounds",
  BATTLEGROUNDS_DUO: "battlegroundsduo",
} as const;

export type LeaderboardType = (typeof LEADERBOARD_TYPES)[keyof typeof LEADERBOARD_TYPES];

// A card as stored in db/cards.json: the hsbg.cards shape, with the name in both languages
export interface Card {
  id: number;
  name: { fr: string; en: string };
  cardType: Exclude<CardType, "timewarp">;
  text: string;
  textGold?: string;
  tier?: number;
  attack: number;
  health: number;
  armor?: number;
  trinketTier?: string;
  minionTypes: string[];
  categories?: string[];
  isTimewarped: boolean;
  companionId?: number;
  childIds: number[];
}

export interface CardSearchResult {
  card: Card;
  score: number;
}

export interface PatchLink {
  locale: string;
  gameLocale: string | null;
  url: string;
}

export interface LatestPatch {
  version: string;
  previousPatch: string;
  season: string;
  publishedAt: string;
  url: string;
  links: PatchLink[];
}

// The whole db/cards.json file
export interface CardsFile {
  patchDisplay: string;
  fetchedAt: string;
  latestPatch: LatestPatch | null;
  cards: Card[];
}

// One row of the Blizzard leaderboard API
export interface LeaderboardPlayer {
  rank: number;
  accountid: string;
  rating: number;
}

export interface LeaderboardPage {
  leaderboard?: {
    rows?: LeaderboardPlayer[];
    pagination?: { totalPages: number };
  };
}
