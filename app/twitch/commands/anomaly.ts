import type { ChatMessage } from "@twurple/chat";
import type { CommandHandler, CommandResponse } from "./types.ts";
import { fetchCardData } from "../../battlegrounds/cards.ts";
import { CARD_TYPES } from "../../battlegrounds/types.ts";
import { cleanText } from "../../utils/utils.js";

export const anomalyCommand: CommandHandler = {
  name: "anomaly",
  aliases: ["anomalies", "anomalie"],
  description: "Décrit une anomalie Battlegrounds",
  usage: "<anomalie>",
  cooldown: 0,
  excludedChannels: ["lbineau"],
  execute: async (_channel: string, _user: string, params: string[], _msg: ChatMessage): Promise<CommandResponse> => {
    try {
      const anomalyName = params.join(" ");
      const anomalyData = await fetchCardData(anomalyName, CARD_TYPES.ANOMALY);

      if (!anomalyData) {
        return {
          message: "Aucune anomalie trouvée portant ce nom 🤔",
          emotion: "",
          animation: "",
          emoji: "🤖",
        };
      }

      return {
        message: `${anomalyData.name.fr}: ${cleanText(anomalyData.text)}`,
        emotion: "",
        animation: "",
        emoji: "🤖",
        memoryNote: `[!anomaly] ${anomalyData.name.fr}`,
      };
    } catch (error) {
      console.error("Error fetching anomaly data:", error);
      throw error;
    }
  },
};
