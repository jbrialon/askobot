import { existsSync, mkdirSync, renameSync, writeFileSync } from "fs";
import { dirname, join } from "path";

const CARDS_URL = "https://hsbg.cards/api/cards";
const LATEST_PATCH_URL = "https://hsbg.cards/api/v1/patches/latest";
export const CARDS_FILE = join(process.cwd(), "db/cards.json");

interface HsbgCard {
  id: number;
  name: string;
  [field: string]: unknown;
}

interface HsbgResponse {
  cards: HsbgCard[];
  patchDisplay: string;
  fetchedAt: string;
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

export interface ImportResult {
  patchDisplay: string;
  fetchedAt: string;
  cardCount: number;
  latestPatch: LatestPatch | null;
}

const fetchLocale = async (locale: string): Promise<HsbgResponse> => {
  const response = await fetch(`${CARDS_URL}?locale=${locale}`);
  if (!response.ok) {
    throw new Error(`hsbg.cards answered ${response.status} for locale "${locale}"`);
  }

  const data = (await response.json()) as HsbgResponse;
  if (!Array.isArray(data.cards) || data.cards.length === 0) {
    throw new Error(`hsbg.cards returned no cards for locale "${locale}"`);
  }

  return data;
};

/**
 * Returns the latest patch info (version, season, links to the patch notes per language)
 * @description Never throws: the patch link is a bonus, it must not block the card import
 */
const fetchLatestPatch = async (): Promise<LatestPatch | null> => {
  try {
    const response = await fetch(LATEST_PATCH_URL);
    if (!response.ok) {
      throw new Error(`hsbg.cards answered ${response.status}`);
    }

    const json = (await response.json()) as { data: LatestPatch };
    return json.data;
  } catch (error) {
    console.error("[CardImport] Latest patch fetch failed:", error);
    return null;
  }
};

/**
 * Downloads the French and English card lists from hsbg.cards and saves them to db/cards.json
 * @description
 * - Cards keep the hsbg.cards shape, except `name` which becomes `{ fr, en }`
 * - The file is written to a temporary file then renamed, so readers never see a half-written file
 * - Throws on any failure and leaves the previous file untouched
 */
export const importCards = async (): Promise<ImportResult> => {
  const [frenchData, englishData, latestPatch] = await Promise.all([fetchLocale("fr"), fetchLocale("en"), fetchLatestPatch()]);

  const englishNames = new Map<number, string>();
  for (const card of englishData.cards) {
    englishNames.set(card.id, card.name);
  }

  const cards = frenchData.cards.map((card) => {
    const mergedCard: Record<string, unknown> = Object.assign({}, card);
    mergedCard["name"] = {
      fr: card.name,
      en: englishNames.get(card.id) ?? card.name,
    };
    return mergedCard;
  });

  const outputDirectory = dirname(CARDS_FILE);
  if (!existsSync(outputDirectory)) {
    mkdirSync(outputDirectory, { recursive: true });
  }

  const fileContent = {
    patchDisplay: frenchData.patchDisplay,
    fetchedAt: frenchData.fetchedAt,
    latestPatch,
    cards,
  };

  const temporaryFile = `${CARDS_FILE}.tmp`;
  writeFileSync(temporaryFile, JSON.stringify(fileContent), "utf-8");
  renameSync(temporaryFile, CARDS_FILE);

  return {
    patchDisplay: frenchData.patchDisplay,
    fetchedAt: frenchData.fetchedAt,
    cardCount: cards.length,
    latestPatch,
  };
};
