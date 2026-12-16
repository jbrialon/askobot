import Fuse from "fuse.js";
import { existsSync, readFileSync, statSync } from "fs";

import { CARDS_FILE } from "./card-import.ts";
import { CARD_TYPES } from "./types.ts";
import type { Card, CardSearchResult, CardType, CardsFile, LatestPatch } from "./types.ts";

interface CardStore {
  modifiedTime: number;
  cards: Card[];
  cardsById: Map<number, Card>;
  latestPatch: LatestPatch | null;
}

let cardStore: CardStore = {
  modifiedTime: 0,
  cards: [],
  cardsById: new Map(),
  latestPatch: null,
};

/**
 * Returns the cards from db/cards.json, kept in memory
 * @description
 * - The file is only read again when its modification time changes (after an import)
 * - Returns an empty store when the file doesn't exist yet
 */
const loadCardData = (): CardStore => {
  if (!existsSync(CARDS_FILE)) {
    return cardStore;
  }

  const modifiedTime = statSync(CARDS_FILE).mtimeMs;
  if (modifiedTime === cardStore.modifiedTime) {
    return cardStore;
  }

  const fileContent = JSON.parse(readFileSync(CARDS_FILE, "utf-8")) as CardsFile;
  const cardsById = new Map<number, Card>();
  for (const card of fileContent.cards) {
    cardsById.set(card.id, card);
  }

  cardStore = {
    modifiedTime,
    cards: fileContent.cards,
    cardsById,
    latestPatch: fileContent.latestPatch ?? null,
  };

  return cardStore;
};

/**
 * Returns the latest patch with the patch notes link in the wanted language
 * @param locale - hsbg.cards locale (fr, en, de...), falls back to the English link
 */
export const getLatestPatch = (locale = "fr") => {
  const latestPatch = loadCardData().latestPatch;
  if (!latestPatch) return null;

  const localeLink = latestPatch.links?.find((link) => link.locale === locale);

  return {
    version: latestPatch.version,
    season: latestPatch.season,
    publishedAt: latestPatch.publishedAt,
    url: localeLink?.url ?? latestPatch.url,
  };
};

export const getCardById = (cardId: number): Card | null => {
  return loadCardData().cardsById.get(cardId) ?? null;
};

export const getCompanion = (heroCard: Card): Card | null => {
  return heroCard.companionId ? getCardById(heroCard.companionId) : null;
};

/**
 * A hero's childIds mixes its hero power with its skins, so the hero power is picked by its cardType
 */
export const getHeroPower = (heroCard: Card): Card | null => {
  for (const childId of heroCard.childIds ?? []) {
    const childCard = getCardById(childId);
    if (childCard?.cardType === CARD_TYPES.HERO_POWER) {
      return childCard;
    }
  }
  return null;
};

/**
 * Keeps only the cards of one type (undefined = every card)
 * @description Timewarped cards are minions or spells too, so they only show up with CARD_TYPES.TIMEWARP
 */
const filterByType = (cards: Card[], type: CardType | undefined): Card[] => {
  switch (type) {
    case undefined:
      return cards;
    case CARD_TYPES.TIMEWARP:
      return cards.filter((card) => card.isTimewarped);
    default:
      return cards.filter((card) => card.cardType === type && !card.isTimewarped);
  }
};

/**
 * Searches for a card by name using fuzzy matching
 * @param cardName - The name of the card to search for (supports French and English)
 * @param type - The card type to filter by (use CARD_TYPES constants), undefined searches every card
 * @description
 * - Uses Fuse.js for fuzzy string matching with a threshold of 0.3
 * - Searches in both French and English card names
 * - Filters cards by type before searching for better accuracy
 */
export const fetchCardData = async (cardName: string, type: CardType | undefined, threshold = 0.3): Promise<Card | null> => {
  const dataset = filterByType(loadCardData().cards, type);

  const fuse = new Fuse(dataset, {
    keys: ["name.fr", "name.en"],
    threshold,
    includeScore: true,
  });

  const results = fuse.search(cardName);
  return results[0]?.item ?? null;
};

/**
 * Lists the tavern minions of one or more tribes
 * @param tribeNames - Comma-separated tribes from IntentCore (e.g. "NAGA,DRAGON"), NONE means tribeless
 * @param tier - Optional tavern tier
 * @description Only tavern minions are listed, buddies and tokens are left out
 */
export const searchCardsByTribe = async (tribeNames: string, tier?: string): Promise<Card[]> => {
  const wantedTribes = tribeNames
    .split(",")
    .map((tribe) => tribe.trim().toLowerCase())
    .filter((tribe) => tribe !== "");

  if (wantedTribes.length === 0) return [];

  return loadCardData().cards.filter((card) => {
    if (card.cardType !== CARD_TYPES.MINION || !card.categories?.includes("tavern")) return false;

    const cardTribes = card.minionTypes.map((tribe) => tribe.toLowerCase());
    const matchesTribe = wantedTribes.some((tribe) => (tribe === "none" ? cardTribes.length === 0 : cardTribes.includes(tribe)));
    if (!matchesTribe) return false;

    if (tier) {
      return card.tier === Number(tier);
    }

    return true;
  });
};

export const searchCards = async (cardName: string, threshold = 0.3, limit = 3): Promise<CardSearchResult[]> => {
  const fuse = new Fuse(loadCardData().cards, {
    keys: ["name.fr", "name.en"],
    threshold,
    includeScore: true,
  });

  const results = fuse.search(cardName);

  return results.slice(0, limit).map((result) => ({ card: result.item, score: result.score ?? 0 }));
};
