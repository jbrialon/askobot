import type { ChatMessage } from "@twurple/chat";
import type { CommandHandler, CommandResponse } from "./types.ts";
import { fetchLeaderboardData } from "../../battlegrounds/leaderboard.ts";
import { LEADERBOARD_TYPES } from "../../battlegrounds/types.ts";
import { getFrenchOrdinal } from "../../utils/utils.js";
import config from "../../../config.js";
import askobot from "../../services/askobot.ts";

export const bgRankCommand: CommandHandler = {
  name: "bgrank",
  aliases: ["bgrankduo", "bg", "bgduo"],
  description: "Classement Battlegrounds d'un joueur, en solo ou en duo (battletag du streamer par défaut)",
  usage: "[battletag]",
  cooldown: 0.5,
  excludedChannels: ["lbineau"],
  execute: async (channel: string, user: string, params: string[], msg: ChatMessage): Promise<CommandResponse> => {
    const typedCommand = msg.text.slice(1).split(" ")[0]?.toLowerCase() ?? "";
    const isDuo = ["bgrankduo", "bgduo"].includes(typedCommand);

    try {
      if (!params || params.length === 0) {
        // Use the channel's battletag from config if no parameter provided
        const channelConfig = config.channels.find((c) => c.twitchChannel === channel);
        params[0] = channelConfig ? channelConfig.battletag : "";
      }

      const player = await fetchLeaderboardData(params, isDuo ? LEADERBOARD_TYPES.BATTLEGROUNDS_DUO : LEADERBOARD_TYPES.BATTLEGROUNDS);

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
          `invente un message comme quoi le joueur ${params[0]} n'a pas été trouvé dans le classement`,
          "twitch",
          { saveToMemory: false },
        );

        notFoundResponse.memoryNote = `[!bgrank] ${params[0]} introuvable dans le classement${isDuo ? " duo" : ""}`;

        return notFoundResponse;
      }
    } catch (error) {
      console.error("Error fetching leaderboard data:", error);
      throw error;
    }
  },
};
