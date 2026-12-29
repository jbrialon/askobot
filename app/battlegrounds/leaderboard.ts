import Fuse from "fuse.js";
import { MemoryCache } from "../classes/memory-cache.js";
import { LEADERBOARD_TYPES } from "./types.ts";
import type { LeaderboardPage, LeaderboardPlayer, LeaderboardType } from "./types.ts";

const VALID_REGIONS = ["EU", "US", "AP"];
const PLAYERS_PER_PAGE = 25;
const TOP_PAGES = 8;
const PAGES_PER_BATCH = 60;
const FULL_LEADERBOARD_DURATION = 5 * 60 * 1000;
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

interface FullLeaderboard {
  requestedAt: number;
  players: Promise<LeaderboardPlayer[]>;
}

const fullLeaderboards = new Map<string, FullLeaderboard>();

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

const findPlayerByRank = async (region: string, leaderboardType: LeaderboardType, rank: number): Promise<LeaderboardPlayer | null> => {
  if (rank < 1) return null;

  const pageData = await fetchPage(buildPageUrl(region, leaderboardType, Math.ceil(rank / PLAYERS_PER_PAGE)));
  const playerIndex = (rank - 1) % PLAYERS_PER_PAGE; // Ranks start at 1, arrays at 0
  return pageData.leaderboard?.rows?.[playerIndex] ?? null;
};

const fetchPages = async (
  region: string,
  leaderboardType: LeaderboardType,
  firstPage: number,
  lastPage: number,
): Promise<LeaderboardPage[]> => {
  const pageRequests: Promise<LeaderboardPage>[] = [];
  for (let page = firstPage; page <= lastPage; page++) {
    pageRequests.push(fetchPage(buildPageUrl(region, leaderboardType, page)));
  }
  return Promise.all(pageRequests);
};

const getPlayers = (pages: LeaderboardPage[]): LeaderboardPlayer[] => pages.flatMap((pageData) => pageData.leaderboard?.rows ?? []);

const loadFullLeaderboard = async (region: string, leaderboardType: LeaderboardType): Promise<LeaderboardPlayer[]> => {
  const firstPageData = await fetchPage(buildPageUrl(region, leaderboardType, 1));
  const totalPages = firstPageData.leaderboard?.pagination?.totalPages ?? 1;

  let players = getPlayers([firstPageData]);
  for (let firstPage = 2; firstPage <= totalPages; firstPage += PAGES_PER_BATCH) {
    const lastPage = Math.min(firstPage + PAGES_PER_BATCH - 1, totalPages);
    const pages = await fetchPages(region, leaderboardType, firstPage, lastPage);
    players = players.concat(getPlayers(pages));
  }
  return players;
};

// The promise is kept, so searches made during the load wait for the same one
const getFullLeaderboard = (region: string, leaderboardType: LeaderboardType): Promise<LeaderboardPlayer[]> => {
  const key = `${region}-${leaderboardType}`;
  const savedLeaderboard = fullLeaderboards.get(key);
  if (savedLeaderboard && Date.now() - savedLeaderboard.requestedAt < FULL_LEADERBOARD_DURATION) {
    return savedLeaderboard.players;
  }

  const players = loadFullLeaderboard(region, leaderboardType).catch((error) => {
    // Forgotten on failure, so the next search tries again
    fullLeaderboards.delete(key);
    throw error;
  });
  fullLeaderboards.set(key, { requestedAt: Date.now(), players });
  return players;
};

// The top 200 is always fresh, the rest comes from the shared list
const searchPlayerByName = async (
  region: string,
  leaderboardType: LeaderboardType,
  accountId: string,
): Promise<LeaderboardPlayer | null> => {
  const topPages = await fetchPages(region, leaderboardType, 1, TOP_PAGES);
  const topPlayer = findPlayerByAccountId(getPlayers(topPages), accountId);
  if (topPlayer) return topPlayer;

  return findPlayerByAccountId(await getFullLeaderboard(region, leaderboardType), accountId);
};

/**
 * Fetches leaderboard data for a specific player by rank number or account ID
 * @param args - [playerRankOrAccountId, region]
 * @param leaderboardType - Solo or duo leaderboard
 * @description
 * - First parameter can be a rank number (1-based) or an account ID
 * - After the top 200, an account ID is searched in the full leaderboard, kept for 5 minutes
 * - Second parameter is the region (EU, US, AP). Defaults to EU if not provided
 * - Results are cached for 30 seconds
 */
export const fetchLeaderboardData = async (
  args: string[],
  leaderboardType: LeaderboardType = LEADERBOARD_TYPES.BATTLEGROUNDS,
): Promise<LeaderboardPlayer | null> => {
  const playerQuery = args[0] ?? "";
  const regionParam = args[1];
  if (!playerQuery) return null;

  const cacheKey = [playerQuery, regionParam, leaderboardType];
  const cachedPlayer = cache.get(cacheKey) as LeaderboardPlayer | undefined;
  if (cachedPlayer) {
    console.log("Cache hit");
    return cachedPlayer;
  }

  // NA is the same server as US
  const upperRegion = regionParam?.toUpperCase() === "NA" ? "US" : (regionParam?.toUpperCase() ?? "");
  const region = VALID_REGIONS.includes(upperRegion) ? upperRegion : "EU";

  try {
    const isRank = /^\d+$/.test(playerQuery);
    const player = isRank
      ? await findPlayerByRank(region, leaderboardType, Number(playerQuery))
      : await searchPlayerByName(region, leaderboardType, playerQuery);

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
