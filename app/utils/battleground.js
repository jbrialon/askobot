import fetch from "node-fetch";
import Fuse from "fuse.js";
import { existsSync, readFileSync, statSync } from "fs";

import { MemoryCache } from "../classes/memory-cache.js";
import { CARDS_FILE } from "./card-import.ts";

const VALID_REGIONS = ["EU", "US", "AP"];
const PLAYERS_PER_PAGE = 25;
const TOP_PAGES = 8;
const CURRENT_BG_SEASON = 20;
const CURRENT_ARENA_SEASON = 4;
const cache = new MemoryCache();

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
};

export const LEADERBOARD_TYPES = {
  BATTLEGROUNDS: "battlegrounds",
  BATTLEGROUNDS_DUO: "battlegroundsduo",
  ARENA: "undergroundarena",
};

let cardStore = {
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
const loadCardData = () => {
  if (!existsSync(CARDS_FILE)) {
    return cardStore;
  }

  const modifiedTime = statSync(CARDS_FILE).mtimeMs;
  if (modifiedTime === cardStore.modifiedTime) {
    return cardStore;
  }

  const fileContent = JSON.parse(readFileSync(CARDS_FILE, "utf-8"));
  const cardsById = new Map();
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
 * @param {string} [locale="fr"] - hsbg.cards locale (fr, en, de...), falls back to the English link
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

export const getCardById = (cardId) => {
  return loadCardData().cardsById.get(cardId) ?? null;
};

export const getCompanion = (heroCard) => {
  return heroCard.companionId ? getCardById(heroCard.companionId) : null;
};

/**
 * A hero's childIds mixes its hero power with its skins, so the hero power is picked by its cardType
 */
export const getHeroPower = (heroCard) => {
  for (const childId of heroCard.childIds ?? []) {
    const childCard = getCardById(childId);
    if (childCard?.cardType === CARD_TYPES.HERO_POWER) {
      return childCard;
    }
  }
  return null;
};

/**
 * Finds a player in the leaderboard by their account ID
 * @param {Array<Object>} allPlayers - Array of all player objects from the leaderboard
 * @param {string} accountId - The account ID to search for
 */
const findRankByAccountId = (allPlayers, accountId) => {
  // Find the player object that matches the accountId
  const player = allPlayers.find((player) => player.accountid.toLowerCase() === accountId.toLowerCase());

  // If a player is found, return the player object, otherwise return null
  return player ? player : null;
};

/**
 * Fetches data from a URL and returns the JSON response
 * @param {string} url - The URL to fetch data from
 * @throws {Error} If the HTTP request fails
 */
const fetchData = async (url) => {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const data = await response.json();
    return data;
  } catch (error) {
    console.error(`Error fetching data: ${error}`);
    throw error;
  }
};

/**
 * Fetches leaderboard data for a specific player by rank number or account ID
 * @param {Array<string>} args - Array containing [playerRankOrAccountId, region]
 * @param {string} [leaderboardType=LEADERBOARD_TYPES.BATTLEGROUNDS] - Type of leaderboard to query
 * @description
 * - First parameter can be a rank number (1-based) or an account ID
 * - Second parameter is the region (EU, US, AP). Defaults to EU if not provided
 * - Results are cached to improve performance
 */
export const fetchLeaderboardData = async (args, leaderboardType = LEADERBOARD_TYPES.BATTLEGROUNDS) => {
  const paramOne = args[0];
  let paramTwo = args[1];

  const cacheKey = [paramOne, paramTwo, leaderboardType];
  const cachedLeaderboardData = cache.get(cacheKey);
  if (cachedLeaderboardData) {
    console.log("Cache hit");
    return cachedLeaderboardData;
  }

  // Normalize paramTwo by capitalizing it, and handle the case when paramTwo doesn't exist
  paramTwo = paramTwo ? paramTwo.toUpperCase() : "";

  // Special case: if paramTwo is 'NA', treat it as 'US'
  if (paramTwo === "NA") {
    paramTwo = "US";
  }

  // Check if paramTwo is a valid region, otherwise default to 'EU'
  const region = VALID_REGIONS.includes(paramTwo) ? paramTwo : "EU";

  // Get the correct season ID based on leaderboard type
  const seasonId = leaderboardType === LEADERBOARD_TYPES.ARENA ? CURRENT_ARENA_SEASON : CURRENT_BG_SEASON;

  // Attempt to parse paramOne as a number
  const playerRankNumber = Number(paramOne);

  if (!isNaN(playerRankNumber)) {
    try {
      // paramOne is a number (index), return the player at that index
      const playerIndex = playerRankNumber - 1; // Adjust for 1-based indexing
      const playerPage = Math.ceil(playerRankNumber / PLAYERS_PER_PAGE);

      const playerPageUrl = `https://hearthstone.blizzard.com/en-us/api/community/leaderboardsData?region=${region}&leaderboardId=${leaderboardType}&seasonId=${seasonId}&page=${playerPage}`;
      const playerPageData = await fetchData(playerPageUrl);
      const playerIndexInPage = playerIndex % PLAYERS_PER_PAGE;
      const player = playerPageData?.leaderboard?.rows?.[playerIndexInPage] || null; // Return null if index is out of range

      if (player) {
        cache.set(cacheKey, player);
        return player;
      }
    } catch (error) {
      console.error("Error finding player by rank number:", error);
      return null;
    }
  }
  // paramOne is an account ID (string), find the rank by account ID
  try {
    let pageIndex = 1;
    let pagesRemaining = true;
    // we only fetch the first 8 pages as it's in the top 200 players, the rest we will go through the slow method
    while (pageIndex <= TOP_PAGES && pagesRemaining) {
      const pageUrl = `https://hearthstone.blizzard.com/en-us/api/community/leaderboardsData?region=${region}&leaderboardId=${leaderboardType}&seasonId=${seasonId}&page=${pageIndex}`;
      const pageData = await fetchData(pageUrl);

      const players = pageData?.leaderboard?.rows || [];
      const leaderboardData = findRankByAccountId(players, paramOne);
      if (leaderboardData) {
        cache.set(cacheKey, leaderboardData);
        return leaderboardData;
      }
      // we have not found the player, so we need to fetch the next pages, checking if there are some
      const totalPages = pageData?.leaderboard?.pagination?.totalPages || 1;
      if (totalPages <= pageIndex) {
        pagesRemaining = false;
      }
      pageIndex++;
    }
  } catch (error) {
    console.error("Error finding player by account ID:", error);
  }

  // manual method, we should never reach this for a call by rank number
  console.log("Fallback method, fetching all pages");
  let allPlayers = [];
  let MAX_PAGES = 1; // Default value before the first API call

  try {
    // Fetch the first page to determine the total number of pages
    const firstPageUrl = `https://hearthstone.blizzard.com/en-us/api/community/leaderboardsData?region=${region}&leaderboardId=${leaderboardType}&seasonId=${seasonId}&page=1`;
    const firstPageData = await fetchData(firstPageUrl);

    // Update MAX_PAGES based on the totalPages in the API response
    if (firstPageData && firstPageData.leaderboard && firstPageData.leaderboard.pagination) {
      MAX_PAGES = firstPageData.leaderboard.pagination.totalPages;
    }

    // Add the first page of players to the list
    if (firstPageData.leaderboard && firstPageData.leaderboard.rows) {
      allPlayers = allPlayers.concat(firstPageData.leaderboard.rows);
    }

    // Generate promises for remaining pages, if any
    const promises = [];
    for (let page = 2; page <= MAX_PAGES; page++) {
      const url = `https://hearthstone.blizzard.com/en-us/api/community/leaderboardsData?region=${region}&leaderboardId=${leaderboardType}&seasonId=${seasonId}&page=${page}`;
      promises.push(fetchData(url));
    }

    // Execute all remaining promises simultaneously and process results
    const results = await Promise.all(promises);
    results.forEach((result) => {
      if (result && result.leaderboard && result.leaderboard.rows) {
        allPlayers = allPlayers.concat(result.leaderboard.rows);
      }
    });

    if (!isNaN(playerRankNumber)) {
      // paramOne is a number (index), return the player at that index
      const index = playerRankNumber - 1; // Adjust for 1-based indexing
      const player = allPlayers[index] || null; // Return player or null if index is out of range
      if (player) {
        cache.set(cacheKey, player);
      }
      return player;
    } else if (typeof paramOne === "string") {
      // paramOne is an account ID (string), find the rank by account ID
      const leaderboardData = findRankByAccountId(allPlayers, paramOne);
      if (leaderboardData) {
        cache.set(cacheKey, leaderboardData);
      }
      return leaderboardData;
    } else {
      console.error("Invalid paramOne type. Must be a string (account ID) or a number (index).");
      return null;
    }
  } catch (error) {
    console.error("Error fetching leaderboard data:", error);
  }
};

/**
 * Keeps only the cards of one type (undefined = every card)
 * @description Timewarped cards are minions or spells too, so they only show up with CARD_TYPES.TIMEWARP
 */
const filterByType = (cards, type) => {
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
 * @param {string} cardName - The name of the card to search for (supports French and English)
 * @param {string} type - The card type to filter by (use CARD_TYPES constants)
 * @description
 * - Uses Fuse.js for fuzzy string matching with a threshold of 0.3
 * - Searches in both French and English card names
 * - Filters cards by type before searching for better accuracy
 */
export const fetchCardData = async (cardName, type, threshold = 0.3) => {
  const dataset = filterByType(loadCardData().cards, type);

  const fuse = new Fuse(dataset, {
    keys: ["name.fr", "name.en"],
    threshold,
    includeScore: true,
  });

  const results = fuse.search(cardName);
  if (results.length === 0) {
    return null;
  }

  return results[0].item;
};

/**
 * Lists the tavern minions of one or more tribes
 * @param {string} tribeNames - Comma-separated tribes from IntentCore (e.g. "NAGA,DRAGON"), NONE means tribeless
 * @param {string} [tier] - Optional tavern tier
 * @description Only tavern minions are listed, buddies and tokens are left out
 */
export const searchCardsByTribe = async (tribeNames, tier) => {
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

export const searchCards = async (cardName, threshold = 0.3, limit = 3) => {
  const fuse = new Fuse(loadCardData().cards, {
    keys: ["name.fr", "name.en"],
    threshold,
    includeScore: true,
  });

  const results = fuse.search(cardName);
  if (results.length === 0) return [];

  return results.slice(0, limit).map((result) => ({ card: result.item, score: result.score }));
};
