import { existsSync, readFileSync } from "fs";
import { EmbedBuilder } from "discord.js";

import discordBot from "../discord/discord-bot.ts";
import { importCards, CARDS_FILE } from "./card-import.ts";
import { crawlAndSummarize, findPatchNotesUrls } from "./patch-crawler.ts";
import { getPatchData, setPatch } from "./patch-store.ts";

const IMPORT_HOUR = 4;
const ONE_DAY = 24 * 60 * 60 * 1000;
const RETRY_DELAY = 10 * 60 * 1000;
const MAX_ATTEMPTS = 3;

const readCurrentPatch = (): string | null => {
  if (!existsSync(CARDS_FILE)) return null;

  try {
    const fileContent = JSON.parse(readFileSync(CARDS_FILE, "utf-8"));
    return fileContent.patchDisplay ?? null;
  } catch {
    return null;
  }
};

const PATCH_SUMMARY_LABELS = {
  "up-to-date": "Already up to date",
  updated: "Updated from the Blizzard patch notes",
  "not-published": "Blizzard notes not found yet, retrying every night (or use /setpatch)",
  failed: "Failed, retrying every night (or use /setpatch)",
  "no-version": "No patch version from hsbg.cards",
};

type PatchSummaryStatus = keyof typeof PATCH_SUMMARY_LABELS;

/**
 * Refreshes the AI patch summary (db/patch.json) when hsbg.cards announces a version it wasn't made for
 * @description The version is only saved once the summary worked, so a failure is retried the next night
 */
const updatePatchSummary = async (version: string | undefined): Promise<PatchSummaryStatus> => {
  if (!version) return "no-version";
  if (getPatchData()?.version === version) return "up-to-date";

  try {
    const urls = await findPatchNotesUrls(version);
    if (!urls) {
      console.log(`[CardScheduler] Blizzard patch notes for ${version} not found yet`);
      return "not-published";
    }

    const content = await crawlAndSummarize(urls.urlFr, urls.urlEn);
    setPatch(urls.urlFr, urls.urlEn, version, content);
    console.log(`[CardScheduler] Patch summary updated for ${version} (${urls.urlFr})`);
    return "updated";
  } catch (error) {
    console.error(`[CardScheduler] Patch summary failed for ${version}:`, error);
    return "failed";
  }
};

const runImport = async (attempt = 1) => {
  const previousPatch = readCurrentPatch();

  try {
    const result = await importCards();
    console.log(`[CardScheduler] ${result.cardCount} cards imported (patch ${result.patchDisplay})`);

    const summaryStatus = await updatePatchSummary(result.latestPatch?.version);

    // The summary caught up on a later night (Blizzard published after the cards changed)
    if (result.patchDisplay === previousPatch && summaryStatus === "updated") {
      const embed = new EmbedBuilder()
        .setTitle(`AI patch summary updated for ${result.latestPatch?.version}`)
        .setDescription(getPatchData()?.urlFr ?? "")
        .setColor(0x57f287)
        .setTimestamp();

      await discordBot.log(embed);
    }

    // Only bother Discord when there is something new
    if (result.patchDisplay !== previousPatch) {
      const embed = new EmbedBuilder()
        .setTitle(`Patch ${result.patchDisplay} imported`)
        .setDescription("Battlegrounds cards updated from hsbg.cards")
        .addFields(
          { name: "Cards", value: String(result.cardCount), inline: true },
          { name: "Previous patch", value: previousPatch ?? "none", inline: true },
        )
        .setColor(0x57f287)
        .setTimestamp();

      const frenchLink = result.latestPatch?.links.find((link) => link.locale === "fr");
      if (frenchLink) {
        embed.setURL(frenchLink.url).addFields({ name: "Patch notes", value: frenchLink.url, inline: false });
      }
      embed.addFields({ name: "AI patch summary", value: PATCH_SUMMARY_LABELS[summaryStatus], inline: false });

      await discordBot.log(embed);
    }
  } catch (error) {
    console.error(`[CardScheduler] Card import failed (attempt ${attempt}/${MAX_ATTEMPTS}):`, error);

    // Try again a bit later, and only bother Discord once every attempt has failed
    if (attempt < MAX_ATTEMPTS) {
      setTimeout(() => runImport(attempt + 1), RETRY_DELAY);
      return;
    }

    const embed = new EmbedBuilder()
      .setTitle("Card import failed")
      .setDescription(`${MAX_ATTEMPTS} attempts failed, the previous cards.json is still in use (if there is one)`)
      .addFields({ name: "Error", value: String(error), inline: false })
      .setColor(0xed4245)
      .setTimestamp();

    await discordBot.log(embed);
  }
};

const millisecondsUntilNextRun = (): number => {
  const now = new Date();
  const nextRun = new Date(now);
  nextRun.setHours(IMPORT_HOUR, 0, 0, 0);

  // 4am already passed today, so aim for tomorrow
  if (nextRun <= now) {
    nextRun.setDate(nextRun.getDate() + 1);
  }

  return nextRun.getTime() - now.getTime();
};

/**
 * Imports cards once now, then every night at IMPORT_HOUR
 */
export const scheduleCardImport = async () => {
  if (process.env["APP_ENV"] === "development" && existsSync(CARDS_FILE)) return;

  await runImport();

  setTimeout(() => {
    runImport();
    setInterval(() => runImport(), ONE_DAY);
  }, millisecondsUntilNextRun());
};
