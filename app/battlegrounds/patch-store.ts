import { readFileSync, writeFileSync } from "fs";
import { join } from "path";

const PATCH_FILE = join(process.cwd(), "db/patch.json");

export type PatchSource = "auto" | "manual";

export interface PatchData {
  urlFr: string;
  urlEn: string;
  version?: string | undefined; // Patch the summary was made for, undefined when set by hand
  content?: string | undefined;
  source?: PatchSource | undefined;
  updatedAt: string;
}

let cached: PatchData | null = null;

function load(): PatchData | null {
  if (cached) return cached;
  try {
    const raw = readFileSync(PATCH_FILE, "utf-8");
    cached = JSON.parse(raw) as PatchData;
    return cached;
  } catch {
    return null;
  }
}

export function getPatchContent(): string | null {
  return load()?.content ?? null;
}

export function getPatchData(): PatchData | null {
  return load();
}

function save(data: PatchData): PatchData {
  writeFileSync(PATCH_FILE, JSON.stringify(data, null, 2), "utf-8");
  cached = data;
  return data;
}

export function setPatchUrls(urlFr: string, urlEn: string): PatchData {
  const existing = load();
  return save({ urlFr, urlEn, version: undefined, content: existing?.content, updatedAt: new Date().toISOString() });
}

export function setPatchContent(content: string): PatchData {
  const existing = load();
  if (!existing) throw new Error("No patch URL set. Use setPatchUrls() first.");
  return save({ urlFr: existing.urlFr, urlEn: existing.urlEn, version: existing.version, content, updatedAt: new Date().toISOString() });
}

/**
 * Saves a full patch summary at once, so the version is only stored when the content is ready
 */
export function setPatch(urlFr: string, urlEn: string, version: string, content: string, source: PatchSource): PatchData {
  return save({ urlFr, urlEn, version, content, source, updatedAt: new Date().toISOString() });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await import("dotenv/config");

  const args = process.argv.slice(2);
  const action = args[0];

  if (action === "set" && args[1] && args[2]) {
    const data = setPatchUrls(args[1], args[2]);
    console.log("Patch URLs saved:", { urlFr: data.urlFr, urlEn: data.urlEn });
  } else if (action === "get") {
    const data = getPatchData();
    console.log(data ?? "No patch URL set.");
  } else if (action === "crawl") {
    const patchData = getPatchData();
    if (!patchData?.urlFr || !patchData?.urlEn) {
      console.log("No patch URLs set. Use: node app/battlegrounds/patch-store.ts set <url>");
      process.exit(1);
    }
    import("./patch-crawler.ts").then(async ({ crawlAndSummarize }) => {
      console.log(`Crawling FR: ${patchData.urlFr}\nCrawling EN: ${patchData.urlEn}`);
      const content = await crawlAndSummarize(patchData.urlFr, patchData.urlEn);
      setPatchContent(content);
      console.log("Patch content saved:\n", content);
    });
  } else {
    console.log(
      "Usage:\n  node app/battlegrounds/patch-store.ts set <url_fr> <url_en>\n  node app/battlegrounds/patch-store.ts get\n  node app/battlegrounds/patch-store.ts crawl",
    );
  }
}
