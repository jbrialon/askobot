import Fuse from "fuse.js";
import { MemoryCache } from "../classes/memory-cache.js";
import { LEADERBOARD_TYPES } from "./types.ts";
import type { LeaderboardPage, LeaderboardPlayer, LeaderboardType } from "./types.ts";

const VALID_REGIONS = ["EU", "US", "AP"];
const PLAYERS_PER_PAGE = 25;
const TOP_PAGES = 8;
const CURRENT_BG_SEASON = 20;
const cache = new MemoryCache();

const TOP_PLAYERS_REFRESH = 5 * 60 * 1000;
const MIN_WORD_LENGTH = 3;
const MIN_FUZZY_LENGTH = 5;
const MAX_FUZZY_LENGTH_GAP = 2;
const FUZZY_THRESHOLD = 0.2;
const MAX_MENTIONED_PLAYERS = 3;

interface NamedPlayer {
  name: string;
  player: LeaderboardPlayer;
}

let topPlayersByName = new Map<string, LeaderboardPlayer>();
let topPlayersFuse = new Fuse<NamedPlayer>([], { keys: ["name"], threshold: FUZZY_THRESHOLD });
let topPlayersFetchedAt = 0;

const buildPageUrl = (region: string, leaderboardType: LeaderboardType, page: number): string => {
  return `https://hearthstone.blizzard.com/en-us/api/community/leaderboardsData?region=${region}&leaderboardId=${leaderboardType}&seasonId=${CURRENT_BG_SEASON}&page=${page}`;
};

/**
 * Fetches one leaderboard page
 * @throws {Error} If the HTTP request fails
 */
const fetchPage = async (url: string): Promise<LeaderboardPage> => {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return (await response.json()) as LeaderboardPage;
  } catch (error) {
    console.error(`Error fetching data: ${error}`);
    throw error;
  }
};

const findPlayerByAccountId = (players: LeaderboardPlayer[], accountId: string): LeaderboardPlayer | null => {
  return players.find((player) => player.accountid.toLowerCase() === accountId.toLowerCase()) ?? null;
};

/**
 * Fetches leaderboard data for a specific player by rank number or account ID
 * @param args - [playerRankOrAccountId, region]
 * @param leaderboardType - Solo or duo leaderboard
 * @description
 * - First parameter can be a rank number (1-based) or an account ID
 * - Second parameter is the region (EU, US, AP). Defaults to EU if not provided
 * - Results are cached for 30 seconds
 */
export const fetchLeaderboardData = async (
  args: string[],
  leaderboardType: LeaderboardType = LEADERBOARD_TYPES.BATTLEGROUNDS,
): Promise<LeaderboardPlayer | null> => {
  const playerQuery = args[0] ?? "";
  const regionParam = args[1];

  const cacheKey = [playerQuery, regionParam, leaderboardType];
  const cachedPlayer = cache.get(cacheKey) as LeaderboardPlayer | undefined;
  if (cachedPlayer) {
    console.log("Cache hit");
    return cachedPlayer;
  }

  // NA is the same server as US
  const upperRegion = regionParam?.toUpperCase() === "NA" ? "US" : (regionParam?.toUpperCase() ?? "");
  const region = VALID_REGIONS.includes(upperRegion) ? upperRegion : "EU";

  const playerRankNumber = Number(playerQuery);

  if (!isNaN(playerRankNumber)) {
    try {
      const playerIndex = playerRankNumber - 1; // Ranks start at 1, arrays at 0
      const playerPage = Math.ceil(playerRankNumber / PLAYERS_PER_PAGE);

      const pageData = await fetchPage(buildPageUrl(region, leaderboardType, playerPage));
      const player = pageData.leaderboard?.rows?.[playerIndex % PLAYERS_PER_PAGE] ?? null;

      if (player) {
        cache.set(cacheKey, player);
        return player;
      }
    } catch (error) {
      console.error("Error finding player by rank number:", error);
      return null;
    }
  }

  // Search the top 200 players page by page first, most lookups stop here
  try {
    let pageIndex = 1;
    let pagesRemaining = true;
    while (pageIndex <= TOP_PAGES && pagesRemaining) {
      const pageData = await fetchPage(buildPageUrl(region, leaderboardType, pageIndex));

      const player = findPlayerByAccountId(pageData.leaderboard?.rows ?? [], playerQuery);
      if (player) {
        cache.set(cacheKey, player);
        return player;
      }

      const totalPages = pageData.leaderboard?.pagination?.totalPages ?? 1;
      if (totalPages <= pageIndex) {
        pagesRemaining = false;
      }
      pageIndex++;
    }
  } catch (error) {
    console.error("Error finding player by account ID:", error);
  }

  // Slow fallback: fetch every page at once and search the whole leaderboard
  console.log("Fallback method, fetching all pages");

  try {
    const firstPageData = await fetchPage(buildPageUrl(region, leaderboardType, 1));
    const totalPages = firstPageData.leaderboard?.pagination?.totalPages ?? 1;

    const pagePromises: Promise<LeaderboardPage>[] = [];
    for (let page = 2; page <= totalPages; page++) {
      pagePromises.push(fetchPage(buildPageUrl(region, leaderboardType, page)));
    }
    const otherPages = await Promise.all(pagePromises);

    let allPlayers: LeaderboardPlayer[] = firstPageData.leaderboard?.rows ?? [];
    for (const pageData of otherPages) {
      allPlayers = allPlayers.concat(pageData.leaderboard?.rows ?? []);
    }

    const player = isNaN(playerRankNumber) ? findPlayerByAccountId(allPlayers, playerQuery) : (allPlayers[playerRankNumber - 1] ?? null);
    if (player) {
      cache.set(cacheKey, player);
    }
    return player;
  } catch (error) {
    console.error("Error fetching leaderboard data:", error);
    return null;
  }
};

// Tentative to make Twitch names match battletags
const normalizePlayerName = (name: string): string => name.toLowerCase().replace(/(tv)?\d*$/, "");

/**
 * Keeps the EU solo top 200 in memory, refreshed at most every 5 minutes
 * On failure, the previous list is kept and the refresh is retried 5 minutes later
 */
const refreshTopPlayers = async (): Promise<void> => {
  if (Date.now() - topPlayersFetchedAt < TOP_PLAYERS_REFRESH) return;
  topPlayersFetchedAt = Date.now();

  try {
    const pageRequests: Promise<LeaderboardPage>[] = [];
    for (let page = 1; page <= TOP_PAGES; page++) {
      pageRequests.push(fetchPage(buildPageUrl("EU", LEADERBOARD_TYPES.BATTLEGROUNDS, page)));
    }
    const pages = await Promise.all(pageRequests);

    const namedPlayers: NamedPlayer[] = [];
    for (const pageData of pages) {
      for (const player of pageData.leaderboard?.rows ?? []) {
        namedPlayers.push({ name: normalizePlayerName(player.accountid), player });
      }
    }

    topPlayersByName = new Map(namedPlayers.map((namedPlayer) => [namedPlayer.name, namedPlayer.player]));
    topPlayersFuse = new Fuse(namedPlayers, { keys: ["name"], threshold: FUZZY_THRESHOLD });
  } catch (error) {
    console.error("[Leaderboard] Top players refresh failed:", error);
  }
};

const findPlayerByWord = (word: string): LeaderboardPlayer | null => {
  const exactPlayer = topPlayersByName.get(word);
  if (exactPlayer) return exactPlayer;

  if (word.length < MIN_FUZZY_LENGTH) return null;

  const bestMatch = topPlayersFuse.search(word)[0];
  if (!bestMatch) return null;

  const lengthGap = Math.abs(bestMatch.item.name.length - word.length);
  return lengthGap <= MAX_FUZZY_LENGTH_GAP ? bestMatch.item.player : null;
};

/**
 * Finds the EU solo top 200 players mentioned in a chat message
 * @example findMentionedPlayers("Slyders est-il meilleur que mathraix ?") // [Slyders, Mathrais]
 */
export const findMentionedPlayers = async (message: string): Promise<LeaderboardPlayer[]> => {
  await refreshTopPlayers();

  const words = message
    .split(/[^\p{L}\p{N}_]+/u)
    .map(normalizePlayerName)
    .filter((word) => word.length >= MIN_WORD_LENGTH);

  const mentionedPlayers = new Set<LeaderboardPlayer>();
  for (const word of words) {
    const player = findPlayerByWord(word);
    if (player) mentionedPlayers.add(player);
  }

  return Array.from(mentionedPlayers).slice(0, MAX_MENTIONED_PLAYERS);
};
