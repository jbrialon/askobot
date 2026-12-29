import type { ChatMessage } from "@twurple/chat";
import type { CommandHandler, CommandResponse } from "./types.ts";
import { fetchLeaderboardData } from "../../battlegrounds/leaderboard.ts";
import { LEADERBOARD_TYPES } from "../../battlegrounds/types.ts";
import { getFrenchOrdinal } from "../../utils/utils.ts";
import channelStore from "../../channels/channel-store.ts";
import askobot from "../../services/askobot.ts";

const REGIONS = ["eu", "us", "na", "ap"];
const RANK_WITH_REGION = /^(\d+)(eu|us|na|ap)$/i;

/**
 * Turns what people type into [player, region] for fetchLeaderboardData
 * @example parseArguments(["eu"], "Slyders") // ["Slyders", "eu"]
 * @example parseArguments(["3eu"], "Slyders") // ["3", "eu"]
 */
const parseArguments = (params: string[], defaultBattletag: string): string[] => {
  const words: string[] = [];
  for (const param of params) {
    const rankWithRegion = param.match(RANK_WITH_REGION);
    if (rankWithRegion?.[1] && rankWithRegion[2]) {
      words.push(rankWithRegion[1], rankWithRegion[2]);
    } else {
      words.push(param);
    }
  }

  const region = words.find((word) => REGIONS.includes(word.toLowerCase()));
  const playerQuery = words.find((word) => !REGIONS.includes(word.toLowerCase())) ?? defaultBattletag;

  return region ? [playerQuery, region] : [playerQuery];
};

export const bgRankCommand: CommandHandler = {
  name: "bgrank",
  aliases: ["bgrankduo", "bg", "bgduo"],
  description: "Classement Battlegrounds d'un joueur, en solo ou en duo (battletag du streamer par défaut)",
  usage: "[battletag ou rang] [eu|us|ap]",
  cooldown: 0.5,
  category: "leaderboard",
  execute: async (channel: string, user: string, params: string[], msg: ChatMessage): Promise<CommandResponse> => {
    const typedCommand = msg.text.slice(1).split(" ")[0]?.toLowerCase() ?? "";
    const isDuo = ["bgrankduo", "bgduo"].includes(typedCommand);

    try {
      // Use the channel's battletag if no parameter provided
      const channelConfig = channelStore.findByLogin(channel);
      const searchArguments = parseArguments(params ?? [], channelConfig?.battletag ?? "");
      const playerQuery = searchArguments[0] ?? "";

      if (!playerQuery) {
        return { message: `Il me faut un joueur ou un rang : !${typedCommand} <battletag ou rang>` };
      }

      const player = await fetchLeaderboardData(
        searchArguments,
        isDuo ? LEADERBOARD_TYPES.BATTLEGROUNDS_DUO : LEADERBOARD_TYPES.BATTLEGROUNDS,
      );

      if (player) {
        const rankEmojis = {
          1: "🥇",
          2: "🥈",
          3: "🥉",
          4: "🍫",
        } as const;
        const emoji = rankEmojis[player.rank as keyof typeof rankEmojis] || "⚔";
        const messageToSend = `${player.accountid} : ${getFrenchOrdinal(
          player.rank,
        )} (${player.rating}) ${isDuo ? "(duo)" : ""} [📛⏳ 30s]`;

        return {
          message: messageToSend,
          emotion: "",
          animation: "",
          emoji: emoji,
          memoryNote: `[!bgrank] ${player.accountid} : ${getFrenchOrdinal(player.rank)}, ${player.rating} MMR${isDuo ? " (duo)" : ""}`,
        };
      } else {
        // if Player is not found, we generate a creative message
        const notFoundResponse: CommandResponse = await askobot.generateResponse(
          channel,
          msg.userInfo.displayName || user,
          `invente un message comme quoi le joueur ${playerQuery} n'a pas été trouvé dans le classement`,
          "twitch",
          { saveToMemory: false },
        );

        notFoundResponse.memoryNote = `[!bgrank] ${playerQuery} introuvable dans le classement${isDuo ? " duo" : ""}`;

        return notFoundResponse;
      }
    } catch (error) {
      console.error("Error fetching leaderboard data:", error);
      throw error;
    }
  },
};
