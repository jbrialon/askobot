import knowledgeCore from "./knowledgeCore.ts";
import personalityCore from "./personalityCore.ts";
import responseCore from "./responseCore.ts";
import { genericContext } from "../tapes/contextTape.ts";
import { searchCards, searchCardsByTribe, getCompanion, getHeroPower } from "../../battlegrounds/cards.ts";
import type { Card } from "../../battlegrounds/types.ts";
import { cleanText, getFrenchOrdinal } from "../../utils/utils.ts";
import { getPatchContent } from "../../battlegrounds/patch-store.ts";
import { findMentionedPlayers } from "../../battlegrounds/leaderboard.ts";

import type { ChannelData } from "../../twitch/channel-data.ts";
import type { ContextVars, BuildContextParams, IntentClassification } from "../types.ts";
import type { Channel } from "../../channels/types.ts";
import { isCategoryEnabled } from "../../twitch/commands/types.ts";

/**
 * ContextCore - AskOS Contextual Analysis Module
 *
 * Handles context building and prompt variable management.
 * This core is essential for AskOS personality synthesis.
 * (Surprisingly, this is harder than it sounds)
 *
 * [Warning: Do not remove this core during active conversation]
 * Part of the AskOS Core Systems v0.2alpha
 */

export class ContextCore {
  /**
   * Builds the final context string by replacing template variables
   * with actual values from the provided contextVars
   */
  buildContext(contextVars: ContextVars): string {
    const context = genericContext.replace(/\$\{(\w+)\}/g, (match, key) => {
      if (key in contextVars) {
        return String(contextVars[key as keyof ContextVars]);
      }
      return match;
    });

    return context;
  }

  /**
   * Builds platform-specific information Markdown section
   * Returns Twitch channel info or empty string for Discord
   */
  private buildPlatformInfo(platform: "twitch" | "discord", channelData: ChannelData): string {
    if (platform === "twitch") {
      return `## Twitch Channel Info\n- Title: ${channelData.title}\n- Game: ${channelData.gameName}\n- Description: ${channelData.description}`;
    }
    return "";
  }

  private buildAvailableCommands(platform: "twitch" | "discord", battlegroundsEnabled: boolean, leaderboardEnabled: boolean): string {
    if (platform === "twitch") {
      if (!battlegroundsEnabled) {
        return `## Available Commands\n- !askobot (!askowbot) — Ask you any question`;
      }

      const leaderboardCommands = leaderboardEnabled
        ? `
- !bgrank (!bg) — Check a player's Hearthstone Battlegrounds rank
- !bgrankduo (!bgduo) — Check a player's Hearthstone Battlegrounds Duo rank`
        : "";

      return `## Available Commands
- !askobot (!askowbot) — Ask you any question${leaderboardCommands}
- !card — Get information about a Hearthstone card
- !hero — Get information about a Hearthstone Battlegrounds hero
- !trinket — Get information about a Hearthstone trinket
- !spell — Get information about a Hearthstone spell
- !anomaly — Get information about a Hearthstone anomaly
- !timewarp (!warp, !chrono, !chronodistordu) — Get information about a Hearthstone timewarped card
- !patch (!patchnotes, !maj) — Get the link to the latest Battlegrounds patch notes`;
    }

    const patchCommand = battlegroundsEnabled ? "\n- /patch: Get the link to the latest Battlegrounds patch notes" : "";
    return `## Available Commands\n- /askobot: Ask you any question directly in Discord${patchCommand}`;
  }

  /**
   * Builds custom rules based on context type
   */
  private buildCustomRules(params: BuildContextParams, battlegroundsEnabled: boolean, intent?: IntentClassification): string {
    const rules: string[] = [];

    if (params.type === "event") {
      rules.push(
        "- When reacting to events, ONLY provide your reaction message in your characteristic style. Do NOT add greetings, follow-up questions, or explanations. Just react naturally and stop.",
      );
    }

    if (params.type === "chat" && !battlegroundsEnabled) {
      rules.push(
        "- Hearthstone Battlegrounds is turned off on this channel. If the user asks about its cards, heroes, strategy, player ranks or patch notes, do NOT answer from memory or from the conversation history: say in character that your Battlegrounds module is turned off here. Never bring this up otherwise.",
      );
    }

    if (battlegroundsEnabled && intent?.needsGameData) {
      rules.push(
        "- When Game Data is provided below, ONLY use the stats, effects, and details from that data. Never invent or guess stats, attack/health values, or effects that aren't in the provided data.",
      );
    }

    return rules.length > 0 ? `\n${rules.join("\n")}` : "";
  }

  /**
   * Builds context type-specific Markdown based on chat or event type
   */
  private buildContextType(params: BuildContextParams, intent?: IntentClassification): string {
    if (params.type === "event") {
      return `- Event type: ${params.eventType}\n- Event data: ${params.eventData}`;
    }

    const intentLine = intent ? `\n- Message intent: ${intent.intent}` : "";
    return `- User: ${params.user}\n- Message: ${params.message}${intentLine}`;
  }

  /**
   * Builds all context variables by collecting data from various cores
   * and generating context-specific information
   */
  private formatCardType(card: Card): string {
    const tierInfo = card.tier ? ` — Tier ${card.tier}` : "";
    const tribeInfo = card.minionTypes?.length ? ` (${card.minionTypes.join("/")})` : "";
    const timewarpInfo = card.isTimewarped ? "Timewarp " : "";

    if (card.cardType === "minion") return `${timewarpInfo}Minion${tierInfo}${tribeInfo}`;
    if (card.cardType === "spell") return `${timewarpInfo}Spell${tierInfo}`;
    if (card.cardType === "trinket") return `Trinket (${card.trinketTier})`;
    if (card.cardType === "hero_power") return "Hero Power";

    return card.cardType.charAt(0).toUpperCase() + card.cardType.slice(1);
  }

  private formatCard(card: Card, score: number): string {
    let info = `### ${card.name.fr} (${card.name.en}) — match: ${Math.round((1 - score) * 100)}%\n- Type: ${this.formatCardType(card)}`;

    if (card.cardType === "hero") {
      const heroPower = getHeroPower(card);
      if (heroPower) info += `\n- Hero Power (hp/pouvoir): ${heroPower.name.fr} — ${cleanText(heroPower.text)}`;
      if (card.armor) info += `\n- Armor: ${card.armor}`;
    } else {
      info += `\n- Effect: ${cleanText(card.text)}`;
    }

    if (card.cardType === "minion") info += `\n- Stats: ${card.attack}/${card.health} (attack/health)`;
    if (card.textGold && card.textGold !== card.text) info += `\n- Golden: ${cleanText(card.textGold)}`;

    const companion = card.cardType === "hero" ? getCompanion(card) : null;
    if (companion) {
      info += `\n- Companion: ${companion.name.fr} — ${cleanText(companion.text)}`;
      info += `\n- Companion Stats: ${companion.attack}/${companion.health} (attack/health)`;
    }

    return info;
  }

  private async buildTribeData(tribe: string, tier?: string): Promise<string> {
    try {
      const results = await searchCardsByTribe(tribe, tier);
      if (!results || results.length === 0) {
        const tierInfo = tier ? ` tier ${tier}` : "";
        return `## Game Data\nNo${tierInfo} ${tribe} minions found in the database. Stay in character and tell the user nothing was found.`;
      }

      const tierInfo = tier ? ` tier ${tier}` : "";
      const header = `## Game Data (${results.length}${tierInfo} ${tribe} minions found)`;
      const cards = results.map((card) => this.formatCard(card, 0)).join("\n");

      console.log(`${header}\n${cards}`);
      return `${header}\n${cards}`;
    } catch (error) {
      console.error("[ContextCore] Tribe search failed:", error);
      return "";
    }
  }

  private async buildGameData(query: string): Promise<string> {
    try {
      const results = await searchCards(query, 0.2, 3);
      if (!results || results.length === 0) {
        return `## Game Data\nNo match found for "${query}" in the database. Do NOT invent stats or effects. Stay in character and tell the user the card wasn't found in your database.`;
      }

      const header = `## Game Data (best matches for "${query}" — use the most relevant one, ignore poor matches)`;
      const cards = results.map((result) => this.formatCard(result.card, result.score)).join("\n");

      console.log(`${header}\n${cards}`);
      return `${header}\n${cards}`;
    } catch (error) {
      console.error("[ContextCore] Card lookup failed:", error);
      return "";
    }
  }

  private async buildLeaderboardData(message: string): Promise<string> {
    try {
      const players = await findMentionedPlayers(message);
      if (players.length === 0) return "";

      const lines = players.map((player) => `- ${player.accountid}: ${getFrenchOrdinal(player.rank)}, ${player.rating} MMR`);

      // Math is done here because LLMs are bad at it
      const playersByRating = players.toSorted((first, second) => second.rating - first.rating);
      for (let index = 1; index < playersByRating.length; index++) {
        const above = playersByRating[index - 1];
        const below = playersByRating[index];
        if (above && below) {
          lines.push(`- ${above.accountid} is ${above.rating - below.rating} MMR ahead of ${below.accountid}`);
        }
      }

      const header =
        "## Leaderboard Data (Battlegrounds EU solo top 200, live)\nOnly mention these ranks if the user is asking about these players. Never invent ranks or ratings.";
      console.log(`${header}\n${lines.join("\n")}`);
      return `${header}\n${lines.join("\n")}`;
    } catch (error) {
      console.error("[ContextCore] Leaderboard lookup failed:", error);
      return "";
    }
  }

  private buildPatchNotes(): string {
    const content = getPatchContent();
    if (!content) return "";
    return `## Latest Patch Notes\n${content}`;
  }

  async buildContextVars(
    params: BuildContextParams,
    channelConfig: Channel,
    channelData: ChannelData,
    intent?: IntentClassification,
  ): Promise<ContextVars> {
    const username = params.user || "";
    // Platform
    const platform = params.platform || "twitch";
    const platformInfo = this.buildPlatformInfo(platform, channelData);

    // World Knowledge
    const streamer = knowledgeCore.buildStreamer(channelConfig.twitchLogin);
    const community =
      params.type === "chat" ? knowledgeCore.buildCommunity(channelConfig.twitchLogin, params.user || "", params.message || "") : "";

    // Constraints
    const maxChar = channelConfig.maxChar;

    // Personality - dynamically filtered based on maxChar
    const personality = personalityCore.buildPersonality(maxChar);

    const battlegroundsEnabled = isCategoryEnabled(channelConfig.disabledCategories, "battlegrounds");
    const leaderboardEnabled = isCategoryEnabled(channelConfig.disabledCategories, "leaderboard");

    // Available Commands - gated by intent classification (chat only)
    const availableCommands =
      params.type === "chat" && intent?.needsCommands
        ? this.buildAvailableCommands(platform, battlegroundsEnabled, leaderboardEnabled)
        : "";

    // Game Data - gated by intent classification, branch on search strategy
    let gameData = "";
    if (battlegroundsEnabled && intent?.needsGameData) {
      if (intent.gameTribe) {
        gameData = await this.buildTribeData(intent.gameTribe, intent.gameTier || undefined);
      } else if (intent.gameQuery) {
        gameData = await this.buildGameData(intent.gameQuery);
      }
    }

    // Leaderboard Data - gated by intent classification, players from the top 200 mentioned by name (chat only)
    const leaderboardData =
      battlegroundsEnabled && params.type === "chat" && intent?.needsLeaderboard
        ? await this.buildLeaderboardData(params.message || "")
        : "";

    // Patch Notes - gated by intent classification
    const patchNotes = battlegroundsEnabled && intent?.needsPatchNotes ? this.buildPatchNotes() : "";

    // Output Format - from ResponseCore
    const outputFormat = responseCore.buildOutputFormat(maxChar, params.withVoice);

    const contextType = this.buildContextType(params, intent);

    // Build custom rules based on context type and intent
    const customRules = this.buildCustomRules(params, battlegroundsEnabled, intent);

    return {
      username,
      time: new Date().toLocaleString(),
      contextType,
      platform,
      platformInfo,
      availableCommands,
      streamer,
      community,
      gameData,
      leaderboardData,
      patchNotes,
      personality,
      customRules,
      maxChar,
      outputFormat,
    };
  }
}

// Singleton instance
const contextCore = new ContextCore();
export default contextCore;
