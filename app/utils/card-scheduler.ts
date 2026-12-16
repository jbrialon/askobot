import { existsSync, readFileSync } from "fs";
import { EmbedBuilder } from "discord.js";

import discordBot from "../discord/discord-bot.ts";
import { importCards, CARDS_FILE } from "./card-import.ts";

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

const runImport = async (attempt = 1) => {
  const previousPatch = readCurrentPatch();

  try {
    const result = await importCards();
    console.log(`[CardScheduler] ${result.cardCount} cards imported (patch ${result.patchDisplay})`);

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
  await runImport();

  setTimeout(() => {
    runImport();
    setInterval(() => runImport(), ONE_DAY);
  }, millisecondsUntilNextRun());
};
